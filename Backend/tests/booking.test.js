import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateCommission,
  checkAdvanceRequired,
  calculateCancellationPenalty,
  toAcres
} from '../src/utils/booking.js'
import { fromAcres } from '../src/utils/units.js'
import { encrypt, decrypt } from '../src/utils/crypto.js'
import { generateOTP, isDemoModeEnabled } from '../src/utils/otp.js'

test('calculateCommission applies 10% below ₹5,000 and 15% at or above ₹5,000', () => {
  const low = calculateCommission(4000)
  assert.equal(low.rate, 0.10)
  assert.equal(low.commission, 400)
  assert.equal(low.ownerEarnings, 3600)

  const threshold = calculateCommission(5000)
  assert.equal(threshold.rate, 0.15)
  assert.equal(threshold.commission, 750)
  assert.equal(threshold.ownerEarnings, 4250)
})

test('checkAdvanceRequired enforces advance on risky or high-value bookings', () => {
  const cleanFarmer = { cancellationsThisMonth: 0, rating: 4.5, ratingCount: 5 }
  assert.deepEqual(checkAdvanceRequired(cleanFarmer, 3000, false), {
    required: false,
    amount: 0,
    reason: null
  })

  assert.deepEqual(checkAdvanceRequired(cleanFarmer, 6000, false), {
    required: true,
    amount: 500,
    reason: 'high_value'
  })

  const flakyFarmer = { cancellationsThisMonth: 2, rating: 4.5, ratingCount: 5 }
  assert.deepEqual(checkAdvanceRequired(flakyFarmer, 2000, false), {
    required: true,
    amount: 300,
    reason: 'cancellation_pattern'
  })

  const lowRatedFarmer = { cancellationsThisMonth: 0, rating: 3.1, ratingCount: 3 }
  assert.deepEqual(checkAdvanceRequired(lowRatedFarmer, 2000, false), {
    required: true,
    amount: 300,
    reason: 'low_rating'
  })

  assert.deepEqual(checkAdvanceRequired(cleanFarmer, 2000, true), {
    required: true,
    amount: 200,
    reason: 'peak_season'
  })
})

test('calculateCancellationPenalty computes farmer and owner penalties by hours remaining', () => {
  const serviceDate = new Date('2026-12-10T10:00:00Z')
  const booking = { totalPrice: 2000, serviceDate }

  // Farmer > 24h before
  assert.deepEqual(
    calculateCancellationPenalty(booking, 'farmer', new Date('2026-12-08T10:00:00Z')),
    { penalty: 0, ratingDrop: 0 }
  )
  // Farmer 18h before -> 25%
  assert.deepEqual(
    calculateCancellationPenalty(booking, 'farmer', new Date('2026-12-09T16:00:00Z')),
    { penalty: 500, ratingDrop: 0 }
  )
  // Farmer 8h before -> 50% + 0.2 rating drop
  assert.deepEqual(
    calculateCancellationPenalty(booking, 'farmer', new Date('2026-12-10T02:00:00Z')),
    { penalty: 1000, ratingDrop: 0.2 }
  )
  // Farmer 2h before -> 75% + 0.5 rating drop
  assert.deepEqual(
    calculateCancellationPenalty(booking, 'farmer', new Date('2026-12-10T08:00:00Z')),
    { penalty: 1500, ratingDrop: 0.5 }
  )

  // Owner 4h before -> ₹1000 + 0.5 rating drop
  assert.deepEqual(
    calculateCancellationPenalty(booking, 'owner', new Date('2026-12-10T06:00:00Z')),
    { penalty: 1000, ratingDrop: 0.5 }
  )
})

test('toAcres and fromAcres convert bigha and hectare accurately', () => {
  assert.equal(toAcres(5, 'acres'), 5)
  assert.ok(Math.abs(toAcres(2, 'hectare') - 4.942) < 1e-6)
  assert.ok(Math.abs(fromAcres(toAcres(3, 'bigha'), 'bigha') - 3) < 1e-6)
})

test('AES-256-GCM encrypt and decrypt round-trip and require valid key', () => {
  const prevKey = process.env.BANK_ENCRYPTION_KEY
  process.env.BANK_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

  const plain = '32490100045678'
  const cipher = encrypt(plain)
  assert.notEqual(cipher, plain)
  assert.equal(cipher.split(':').length, 3)
  assert.equal(decrypt(cipher), plain)

  delete process.env.BANK_ENCRYPTION_KEY
  assert.throws(() => encrypt(plain), /BANK_ENCRYPTION_KEY/)

  if (prevKey !== undefined) process.env.BANK_ENCRYPTION_KEY = prevKey
})

test('generateOTP uses demo OTP only in demo/non-production mode', () => {
  const prevDemo = process.env.DEMO_MODE
  const prevEnv = process.env.NODE_ENV

  process.env.NODE_ENV = 'production'
  process.env.DEMO_MODE = 'false'
  assert.equal(isDemoModeEnabled(), false)
  const prodOtp = generateOTP()
  assert.match(prodOtp, /^\d{6}$/)

  process.env.DEMO_MODE = 'true'
  assert.equal(isDemoModeEnabled(), true)
  assert.equal(generateOTP(), '123456')

  if (prevDemo !== undefined) process.env.DEMO_MODE = prevDemo
  else delete process.env.DEMO_MODE
  if (prevEnv !== undefined) process.env.NODE_ENV = prevEnv
  else delete process.env.NODE_ENV
})
