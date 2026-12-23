import mongoose from 'mongoose'
import User from '../models/User.js'
import dotenv from 'dotenv'

dotenv.config()

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI)

    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@krishigo.in').trim().toLowerCase()
    const adminPhone = (process.env.ADMIN_PHONE || '9999999999').trim()

    const existing = await User.findOne({
      $or: [{ email: adminEmail }, { phone: adminPhone }]
    })

    if (existing) {
      await User.findByIdAndUpdate(existing._id, {
        role: 'admin',
        email: adminEmail,
        name: 'KrishiGo Admin',
        isProfileComplete: true,
        isActive: true,
        trustScore: 100,
        'kyc.status': 'approved',
        'kyc.verifiedAt': new Date()
      })
      console.log(`Existing user updated to admin (${adminEmail})`)
      process.exit(0)
    }

    await User.create({
      phone: adminPhone,
      email: adminEmail,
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

    console.log(`Admin seeded successfully (${adminEmail})`)
    process.exit(0)
  } catch (error) {
    console.error('Seed error:', error.message)
    process.exit(1)
  }
}

seedAdmin()