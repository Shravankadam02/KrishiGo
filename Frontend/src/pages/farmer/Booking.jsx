import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiArrowLeft, HiShieldCheck, HiCheckCircle } from 'react-icons/hi'
import {
  MdCalendarToday,
  MdLocationOn,
  MdPayment,
  MdPayments,
  MdPhoneAndroid,
} from 'react-icons/md'
import { FaTractor } from 'react-icons/fa'
import FarmerLayout from '../../components/layout/FarmerLayout'
import api from '../../services/api'
import useAuthStore from '../../store/authStore'
import { formatPrice, toAcres } from '../../utils/helpers'

const landUnits = ['acres', 'bigha', 'hectare']

export default function FarmerBooking() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const lang = localStorage.getItem('language') || 'en'

  const [equipment, setEquipment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(null)

  const [form, setForm] = useState({
    serviceDate: '',
    landSize: '',
    landUnit: 'acres',
    paymentMethod: 'cash'
  })

  useEffect(() => {
    let active = true
    api.get(`/api/equipment/${id}`)
      .then(({ data }) => {
        if (active) setEquipment(data.equipment)
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id])

  // Calculate price preview
  const preview = useMemo(() => {
    if (!equipment || !form.landSize) {
      return { acres: 0, totalPrice: 0, commission: 0, ownerEarnings: 0 }
    }
    const acres = toAcres(Number(form.landSize), form.landUnit)
    const totalPrice = Math.round(acres * equipment.pricePerAcre)
    const rate = totalPrice >= 5000 ? 0.15 : 0.10
    const commission = Math.round(totalPrice * rate)
    const ownerEarnings = totalPrice - commission
    return { acres, totalPrice, commission, ownerEarnings }
  }, [form.landSize, form.landUnit, equipment])

  const openRazorpayCheckout = async (booking, paymentType) => {
    if (!window.Razorpay) {
      navigate(`/farmer/booking-detail/${booking._id}?paymentPending=1`)
      return
    }

    const { data: orderData } = await api.post('/api/payments/create-order', {
      bookingId: booking._id,
      paymentType
    })

    const options = {
      key: orderData.keyId,
      amount: orderData.order.amount,
      currency: orderData.order.currency || 'INR',
      name: 'KrishiGo',
      description:
        paymentType === 'advance'
          ? `Advance for ${equipment?.type?.replace(/_/g, ' ')}`
          : `Rental for ${equipment?.type?.replace(/_/g, ' ')}`,
      order_id: orderData.order.id,
      prefill: {
        name: user?.name || '',
        contact: user?.phone || ''
      },
      handler: async (response) => {
        try {
          await api.post('/api/payments/verify', {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            bookingId: booking._id,
            paymentType
          })
          setSuccess({ paidOnline: true, paymentType, bookingId: booking._id })
          setTimeout(() => navigate(`/farmer/booking-detail/${booking._id}`), 1800)
        } catch (verifyErr) {
          setError(verifyErr.response?.data?.message || 'Payment verification failed')
          navigate(`/farmer/booking-detail/${booking._id}?paymentPending=1`)
        }
      },
      modal: {
        ondismiss: () => {
          navigate(`/farmer/booking-detail/${booking._id}?paymentPending=1`)
        }
      },
      theme: { color: '#2D6A4F' }
    }

    const rzp = new window.Razorpay(options)
    rzp.on('payment.failed', (resp) => {
      setError(resp?.error?.description || 'Payment failed. You can retry from booking details.')
      navigate(`/farmer/booking-detail/${booking._id}?paymentPending=1`)
    })
    rzp.open()
  }

  const handleSubmit = async () => {
    setError('')
    if (!form.serviceDate) return setError('Please select a service date')
    if (!form.landSize || Number(form.landSize) <= 0) return setError('Please enter land size')

    setSubmitting(true)
    try {
      const { data } = await api.post('/api/bookings', {
        equipmentId: id,
        serviceDate: form.serviceDate,
        landSize: form.landSize,
        landUnit: form.landUnit,
        paymentMethod: form.paymentMethod
      })

      if (data.success && data.booking) {
        if (data.advanceRequired) {
          setSuccess({
            paidOnline: false,
            advanceRequired: true,
            advanceAmount: data.advanceAmount,
            bookingId: data.booking._id
          })
          setTimeout(() => navigate(`/farmer/booking-detail/${data.booking._id}`), 2400)
          return
        }

        if (form.paymentMethod === 'online') {
          await openRazorpayCheckout(data.booking, 'full')
          return
        }

        setSuccess({ paidOnline: false, bookingId: data.booking._id })
        setTimeout(() => navigate(`/farmer/booking-detail/${data.booking._id}`), 1800)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return (
    <FarmerLayout>
      <div className='flex flex-col gap-4 p-4 pt-12'>
        <div className='h-24 bg-neutral-200 rounded-3xl animate-pulse' />
        <div className='h-48 bg-neutral-200 rounded-3xl animate-pulse' />
      </div>
    </FarmerLayout>
  )

  if (success) return (
    <FarmerLayout>
      <div className='flex flex-col items-center justify-center min-h-screen gap-4 px-4'>
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className='w-20 h-20 rounded-full bg-[#2D6A4F] flex items-center justify-center text-white'
        >
          <span className='text-4xl'>✓</span>
        </motion.div>
        <h2 className='text-xl font-black text-neutral-900 text-center'>
          {success.paidOnline
            ? (lang === 'en' ? 'Booking & Payment Confirmed!' : 'बुकिंग आणि पेमेंट यशस्वी!')
            : (lang === 'en' ? 'Booking Request Sent!' : 'बुकिंग विनंती पाठवली!')}
        </h2>
        <p className='text-neutral-500 text-sm text-center max-w-xs'>
          {success.advanceRequired
            ? (lang === 'en'
                ? `Once the owner accepts your request, you'll be notified to pay ₹${success.advanceAmount} advance to confirm your booking.`
                : `मालकाने विनंती स्वीकारल्यानंतर, बुकिंग निश्चित करण्यासाठी तुम्हाला ₹${success.advanceAmount} आगाऊ रक्कम भरण्याची सूचना मिळेल.`)
            : (lang === 'en'
                ? 'Owner will confirm within 6 hours. Redirecting to booking details...'
                : 'मालक ६ तासांत पुष्टी करेल. बुकिंग तपशीलावर जात आहोत...')}
        </p>
      </div>
    </FarmerLayout>
  )

  return (
    <FarmerLayout>
      {/* Header */}
      <div className='bg-white px-4 pt-12 pb-4 shadow-sm'>
        <div className='flex items-center gap-3'>
          <button
            onClick={() => navigate(-1)}
            className='w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center'
          >
            <HiArrowLeft size={18} className='text-neutral-600' />
          </button>
          <div>
            <h1 className='font-black text-neutral-900 text-base'>
              {lang === 'en' ? 'Book Equipment' : 'उपकरण बुक करा'}
            </h1>
            <p className='text-xs text-neutral-400'>
              {lang === 'en' ? 'Fill details to confirm booking' : 'बुकिंग निश्चित करण्यासाठी तपशील भरा'}
            </p>
          </div>
        </div>
      </div>

      <div className='px-4 py-4 flex flex-col gap-4 max-w-2xl mx-auto'>

        {/* Equipment summary */}
        {equipment && (
          <div className='bg-white rounded-3xl p-4 shadow-sm flex gap-3 items-center'>
            <div className='w-16 h-16 rounded-2xl overflow-hidden flex-shrink-0'>
              {equipment.photos?.[0] ? (
                <img src={equipment.photos[0]} alt='' className='w-full h-full object-cover' />
              ) : (
                <div className='w-full h-full bg-[#2D6A4F]/10 flex items-center justify-center'>
                  <FaTractor size={24} className='text-[#2D6A4F]' />
                </div>
              )}
            </div>
            <div className='flex-1'>
              <p className='font-black text-neutral-900 capitalize'>
                {equipment.type.replace(/_/g, ' ')}
              </p>
              <p className='text-xs text-neutral-400'>{equipment.owner?.name}</p>
              <div className='flex items-center gap-1 mt-1'>
                <MdLocationOn size={12} className='text-neutral-400' />
                <span className='text-xs text-neutral-400'>{equipment.village}</span>
              </div>
            </div>
            <div className='text-right'>
              <p className='font-black text-[#2D6A4F]'>{formatPrice(equipment.pricePerAcre)}</p>
              <p className='text-[10px] text-neutral-400'>per acre</p>
            </div>
          </div>
        )}

        {/* Booking form */}
        <div className='bg-white rounded-3xl p-4 shadow-sm flex flex-col gap-4'>
          <h3 className='font-black text-neutral-900 text-sm'>
            {lang === 'en' ? 'Booking Details' : 'बुकिंग तपशील'}
          </h3>

          {/* Service date */}
          <div>
            <label className='text-xs font-semibold text-neutral-500 mb-2 block'>
              {lang === 'en' ? 'Service Date' : 'सेवा तारीख'}
            </label>
            <div className='relative'>
              <MdCalendarToday
                size={16}
                className='absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400'
              />
              <input
                type='date'
                value={form.serviceDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={e => setForm(f => ({ ...f, serviceDate: e.target.value }))}
                className='w-full pl-9 pr-4 py-3 rounded-2xl border-2 border-neutral-200 text-sm focus:outline-none focus:border-[#2D6A4F] bg-[#F7F5F0]'
              />
            </div>
          </div>

          {/* Land size */}
          <div>
            <label className='text-xs font-semibold text-neutral-500 mb-2 block'>
              {lang === 'en' ? 'Land Size' : 'जमीन आकार'}
            </label>
            <div className='flex gap-2'>
              <input
                type='number'
                min='0.1'
                step='0.1'
                value={form.landSize}
                onChange={e => setForm(f => ({ ...f, landSize: e.target.value }))}
                placeholder='e.g. 2.5'
                className='flex-1 px-4 py-3 rounded-2xl border-2 border-neutral-200 text-sm focus:outline-none focus:border-[#2D6A4F] bg-[#F7F5F0]'
              />
              <select
                value={form.landUnit}
                onChange={e => setForm(f => ({ ...f, landUnit: e.target.value }))}
                className='px-4 py-3 rounded-2xl border-2 border-neutral-200 text-sm focus:outline-none focus:border-[#2D6A4F] bg-[#F7F5F0]'
              >
                {landUnits.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment method — redesigned rich selector cards */}
          <div>
            <label className='text-xs font-semibold text-neutral-500 mb-2 block'>
              {lang === 'en' ? 'Choose Payment Method' : 'देयक पद्धत निवडा'}
            </label>
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
              <button
                type='button'
                onClick={() => setForm(f => ({ ...f, paymentMethod: 'cash' }))}
                className={`relative text-left p-4 rounded-2xl border-2 transition-all ${
                  form.paymentMethod === 'cash'
                    ? 'border-[#2D6A4F] bg-[#2D6A4F]/5 shadow-sm'
                    : 'border-neutral-200 bg-[#F7F5F0]/60 hover:border-neutral-300'
                }`}
              >
                <div className='flex items-start justify-between gap-2 mb-2'>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    form.paymentMethod === 'cash' ? 'bg-[#2D6A4F] text-white' : 'bg-white text-neutral-500'
                  }`}>
                    <MdPayments size={20} />
                  </div>
                  {form.paymentMethod === 'cash' && (
                    <HiCheckCircle size={20} className='text-[#2D6A4F]' />
                  )}
                </div>
                <p className='font-black text-sm text-neutral-900'>
                  {lang === 'en' ? 'Pay Cash on Field' : 'शेतात रोख द्या'}
                </p>
                <p className='text-xs text-neutral-500 mt-0.5 leading-relaxed'>
                  {lang === 'en'
                    ? 'Pay directly to owner after work is done'
                    : 'काम पूर्ण झाल्यावर मालकाला रोख रक्कम द्या'}
                </p>
              </button>

              <button
                type='button'
                onClick={() => setForm(f => ({ ...f, paymentMethod: 'online' }))}
                className={`relative text-left p-4 rounded-2xl border-2 transition-all ${
                  form.paymentMethod === 'online'
                    ? 'border-[#E76F51] bg-[#E76F51]/5 shadow-sm'
                    : 'border-neutral-200 bg-[#F7F5F0]/60 hover:border-neutral-300'
                }`}
              >
                <div className='flex items-start justify-between gap-2 mb-2'>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    form.paymentMethod === 'online' ? 'bg-[#E76F51] text-white' : 'bg-white text-neutral-500'
                  }`}>
                    <MdPhoneAndroid size={20} />
                  </div>
                  {form.paymentMethod === 'online' && (
                    <HiCheckCircle size={20} className='text-[#E76F51]' />
                  )}
                </div>
                <p className='font-black text-sm text-neutral-900'>
                  {lang === 'en' ? 'Pay Online Now' : 'आता ऑनलाइन द्या'}
                </p>
                <p className='text-xs text-neutral-500 mt-0.5 leading-relaxed'>
                  {lang === 'en'
                    ? 'Instant secure payment via Razorpay'
                    : 'Razorpay द्वारे सुरक्षित त्वरित पेमेंट'}
                </p>
                <div className='flex flex-wrap gap-1.5 mt-2.5'>
                  {['UPI', 'Cards', 'Netbanking'].map(tag => (
                    <span
                      key={tag}
                      className='px-2 py-0.5 rounded-md bg-white border border-neutral-200 text-[10px] font-bold text-neutral-600'
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Price breakdown */}
        {preview.totalPrice > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className='bg-white rounded-3xl p-4 shadow-sm'
          >
            <h3 className='font-black text-neutral-900 text-sm mb-3'>
              {lang === 'en' ? 'Price Breakdown' : 'किंमत तपशील'}
            </h3>
            <div className='flex flex-col gap-2'>
              <div className='flex justify-between text-sm'>
                <span className='text-neutral-500'>
                  {preview.acres.toFixed(2)} acres × {formatPrice(equipment.pricePerAcre)}
                </span>
                <span className='font-bold'>{formatPrice(preview.totalPrice)}</span>
              </div>
              <div className='flex justify-between text-sm'>
                <span className='text-neutral-400'>
                  {lang === 'en' ? 'Platform fee (included)' : 'प्लॅटफॉर्म शुल्क (समाविष्ट)'} ({preview.totalPrice >= 5000 ? '15%' : '10%'})
                </span>
                <span className='text-neutral-400'>{formatPrice(preview.commission)}</span>
              </div>
              <div className='border-t border-neutral-100 pt-2 flex justify-between items-center'>
                <span className='font-black text-neutral-900'>
                  {lang === 'en' ? 'Total Payable' : 'एकूण देय रक्कम'}
                </span>
                <span className='font-black text-[#2D6A4F] text-lg'>
                  {formatPrice(preview.totalPrice)}
                </span>
              </div>
              {preview.totalPrice > 5000 && (
                <div className='mt-2 rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 font-semibold'>
                  {lang === 'en'
                    ? 'High-value booking (> ₹5,000): ₹500 advance will be required after owner accepts your request.'
                    : 'उच्च-मूल्याची बुकिंग (> ₹5,000): मालकाच्या मंजुरीनंतर ₹500 आगाऊ रक्कम आवश्यक असेल.'}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Error */}
        {error && (
          <div className='bg-red-50 border border-red-200 rounded-2xl px-4 py-3'>
            <p className='text-red-600 text-sm font-semibold'>{error}</p>
          </div>
        )}

        {/* Submit button */}
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleSubmit}
          disabled={submitting}
          className={`w-full flex items-center justify-center gap-2 py-4 text-white font-black rounded-2xl text-base shadow-lg disabled:opacity-60 transition-colors ${
            form.paymentMethod === 'online' ? 'bg-[#E76F51] hover:bg-[#d65c3e]' : 'bg-[#2D6A4F] hover:bg-[#40916C]'
          }`}
        >
          {submitting ? (
            <span className='w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin' />
          ) : (
            <>
              <MdPayment size={20} />
              {form.paymentMethod === 'online'
                ? (preview.totalPrice > 0
                    ? `${lang === 'en' ? 'Book & Pay' : 'बुक करा आणि द्या'} ${formatPrice(preview.totalPrice)}`
                    : (lang === 'en' ? 'Book & Pay Online' : 'बुक करा आणि ऑनलाइन द्या'))
                : (lang === 'en' ? 'Confirm Cash Booking' : 'रोख बुकिंग निश्चित करा')}
            </>
          )}
        </motion.button>

        <div className='flex items-center justify-center gap-1.5 text-xs text-neutral-400'>
          <HiShieldCheck size={15} className='text-[#2D6A4F]' />
          <span>
            {lang === 'en'
              ? 'Owner has 6 hours to confirm · Secure Razorpay Checkout'
              : 'मालकाकडे पुष्टीसाठी ६ तास आहेत · सुरक्षित Razorpay पेमेंट'}
          </span>
        </div>

        <div className='h-4' />
      </div>
    </FarmerLayout>
  )
}
