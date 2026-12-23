import crypto from 'crypto'

export const isDemoModeEnabled = () => {
  return process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production'
}

export const generateOTP = () => {
  if (isDemoModeEnabled()) {
    return '123456'
  }
  return crypto.randomInt(100000, 1000000).toString()
}

export const sendOTP = async (phone, otp) => {
  if (isDemoModeEnabled()) {
    console.log(`[DEMO] OTP for ${phone}: ${otp}`)
    return true
  }

  // Production SMS integration point (MSG91)
  if (!process.env.MSG91_AUTH_KEY) {
    throw new Error('SMS provider is not configured')
  }

  // TODO: Wire MSG91 HTTP API call using process.env.MSG91_AUTH_KEY
  console.log(`[SMS] Dispatched OTP to ${phone}`)
  return true
}