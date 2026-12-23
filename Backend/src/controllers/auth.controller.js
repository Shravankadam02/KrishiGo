import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import Otp from '../models/Otp.js'
import { generateOTP, sendOTP, isDemoModeEnabled } from '../utils/otp.js'
import { generateToken } from '../utils/jwt.js'

const setAuthCookie = (res, token) => {
    res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    })
}

// POST /api/auth/send-otp
export const sendOtp = async (req, res) => {
    try {
        const { phone } = req.body

        if (!phone || !/^[6-9]\d{9}$/.test(phone)) {
            return res.status(400).json({ success: false, message: 'Invalid phone number' })
        }

        // Delete any existing OTP for this phone
        await Otp.deleteMany({ phone })

        const otp = generateOTP()

        await Otp.create({ phone, otp })

        await sendOTP(phone, otp)

        const isDemo = isDemoModeEnabled()

        res.json({ 
            success: true, 
            message: 'OTP sent successfully',
            demoMode: isDemo
        })
    } catch (error) {
        res.status(500).json({ success: false, message: error.message })
    }
}

// POST /api/auth/verify-otp
export const verifyOtp = async (req, res) => {
    try {
        const { phone, otp } = req.body

        if (!phone || !otp) {
            return res.status(400).json({ success: false, message: 'Phone and OTP required' })
        }

        const otpRecord = await Otp.findOne({ phone, verified: false })

        if (!otpRecord) {
            return res.status(400).json({ success: false, message: 'OTP not found or already used' })
        }

        // Check expiry
        if (otpRecord.expiresAt < new Date()) {
            await Otp.deleteOne({ _id: otpRecord._id })
            return res.status(400).json({ success: false, message: 'OTP expired' })
        }

        // Check attempts
        if (otpRecord.attempts >= 5) {
            return res.status(400).json({ success: false, message: 'Too many attempts. Request a new OTP' })
        }

        // Verify OTP value (in DEMO_MODE, generateOTP() stores '123456' in Otp)
        if (otpRecord.otp !== String(otp).trim()) {
            await Otp.updateOne({ _id: otpRecord._id }, { $inc: { attempts: 1 } })
            return res.status(400).json({ success: false, message: 'Incorrect OTP' })
        }

        // OTP verified — clean up record
        await Otp.deleteOne({ _id: otpRecord._id })

        // Check if user exists
        let user = await User.findOne({ phone })
        const isNewUser = !user

        if (isNewUser) {
            // Create minimal user — profile completion happens next
            user = await User.create({
                phone,
                name: req.body.name?.trim() || 'User',
                role: 'farmer',
                isProfileComplete: false
            })
        }

        if (!user.isActive) {
            return res.status(403).json({ success: false, message: 'Account is inactive' })
        }

        if (user.suspendedUntil && user.suspendedUntil > new Date()) {
            return res.status(403).json({
                success: false,
                message: `Account suspended until ${user.suspendedUntil.toISOString()}`
            })
        }

        const token = generateToken(user._id)
        setAuthCookie(res, token)

        res.json({
            success: true,
            isNewUser,
            user: {
                _id: user._id,
                phone: user.phone,
                name: user.name,
                role: user.role,
                isProfileComplete: user.isProfileComplete
            },
            token
        })
    } catch (error) {
        res.status(500).json({ success: false, message: error.message })
    }
}

// POST /api/auth/complete-profile
export const completeProfile = async (req, res) => {
    try {
        const { name, role, village, taluka, district, language, landSize } = req.body

        if (!name || (req.user.isProfileComplete ? false : !role)) {
            return res.status(400).json({ success: false, message: 'Name and role are required' })
        }

        const finalRole = req.user.isProfileComplete ? req.user.role : role

        if (!['farmer', 'owner'].includes(finalRole)) {
            return res.status(400).json({ success: false, message: 'Role must be farmer or owner' })
        }

        const trimAndLimit = (str, len) => str ? str.trim().substring(0, len) : ''

        const updateData = {
            name: trimAndLimit(name, 50),
            role: finalRole,
            village: trimAndLimit(village, 50),
            taluka: trimAndLimit(taluka, 50),
            district: trimAndLimit(district, 50) || 'Nashik',
            language: language || 'mr',
            isProfileComplete: true
        }

        if (!req.user.isProfileComplete && finalRole === 'owner') {
            updateData['kyc.status'] = 'not_submitted'
        }

        if (finalRole === 'farmer' && landSize) {
            updateData.landSize = landSize
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            updateData,
            { new: true }
        )

        res.json({ success: true, user })
    } catch (error) {
        res.status(500).json({ success: false, message: error.message })
    }
}

// GET /api/auth/me
export const getMe = async (req, res) => {
    try {
        res.json({ success: true, user: req.user })
    } catch (error) {
        res.status(500).json({ success: false, message: error.message })
    }
}

// POST /api/auth/logout
export const logout = async (req, res) => {
    res.clearCookie('token')
    res.json({ success: true, message: 'Logged out successfully' })
}

// POST /api/auth/admin-login
export const adminLogin = async (req, res) => {
    try {
        const { email, phone, identifier, password } = req.body
        const rawIdentifier = (email || identifier || phone || '').trim()

        if (!rawIdentifier || !password) {
            return res.status(400).json({ success: false, message: 'Email/phone and password required' })
        }

        const isDemo = isDemoModeEnabled()
        const isEmailInput = rawIdentifier.includes('@')
        const normalizedEmail = isEmailInput ? rawIdentifier.toLowerCase() : null

        const configuredAdminEmail = (process.env.ADMIN_EMAIL || (isDemo ? 'admin@krishigo.in' : '')).trim().toLowerCase()
        const configuredAdminPhone = (process.env.ADMIN_PHONE || (isDemo ? '9999999999' : '')).trim()

        let user = await User.findOne(
            isEmailInput ? { email: normalizedEmail } : { phone: rawIdentifier }
        ).select('+passwordHash')

        const matchesConfiguredAdmin =
            (isEmailInput && configuredAdminEmail && normalizedEmail === configuredAdminEmail) ||
            (!isEmailInput && configuredAdminPhone && rawIdentifier === configuredAdminPhone)

        if (!user && !matchesConfiguredAdmin) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' })
        }

        if (user && user.role !== 'admin' && !matchesConfiguredAdmin) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' })
        }

        let isMatch = false
        if (user?.passwordHash) {
            isMatch = await bcrypt.compare(password, user.passwordHash)
        } else if (process.env.ADMIN_PASSWORD_HASH) {
            isMatch = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH)
        } else if (isDemo && (password === 'admin123' || password === '123456')) {
            isMatch = true
        } else {
            return res.status(500).json({ success: false, message: 'Admin login not configured' })
        }

        // Also allow demo password when DEMO_MODE=true even if ADMIN_PASSWORD_HASH is set for convenience in public demos
        if (!isMatch && isDemo && (password === 'admin123' || password === '123456')) {
            isMatch = true
        }

        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' })
        }

        if (!user && matchesConfiguredAdmin) {
            user = await User.create({
                phone: configuredAdminPhone || '9999999999',
                email: configuredAdminEmail || undefined,
                name: 'KrishiGo Admin',
                role: 'admin',
                isProfileComplete: true,
                isActive: true,
                trustScore: 100,
                kyc: {
                    status: 'approved',
                    verifiedAt: new Date()
                }
            })
        } else if (user && matchesConfiguredAdmin) {
            let dirty = false
            if (user.role !== 'admin') {
                user.role = 'admin'
                user.isProfileComplete = true
                dirty = true
            }
            if (!user.email && configuredAdminEmail) {
                user.email = configuredAdminEmail
                dirty = true
            }
            if (dirty) await user.save()
        }

        const token = generateToken(user._id)
        setAuthCookie(res, token)

        res.json({
            success: true,
            user: {
                _id: user._id,
                phone: user.phone,
                email: user.email,
                name: user.name,
                role: user.role,
                isProfileComplete: user.isProfileComplete
            },
            token
        })
    } catch (error) {
        res.status(500).json({ success: false, message: error.message })
    }
}