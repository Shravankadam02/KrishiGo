import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiArrowLeft } from 'react-icons/hi'
import { MdLocationOn, MdCalendarToday, MdCheck, MdClose, MdGavel, MdPhone } from 'react-icons/md'
import OwnerLayout from '../../components/layout/OwnerLayout'
import api from '../../services/api'
import { formatPrice, formatDate } from '../../utils/helpers'

const tabs = [
  { key: 'pending',   label: 'Pending',   mr: 'प्रलंबित' },
  { key: 'confirmed', label: 'Confirmed', mr: 'निश्चित' },
  { key: 'completed', label: 'Completed', mr: 'पूर्ण' },
  { key: 'all',       label: 'All',       mr: 'सर्व' },
]

export default function OwnerRequests() {
  const navigate = useNavigate()
  const lang = localStorage.getItem('language') || 'en'

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('pending')
  const [actionLoading, setActionLoading] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [disputeTarget, setDisputeTarget] = useState(null)
  const [disputeForm, setDisputeForm] = useState({ type: 'pricing', description: '' })

  const fetchBookings = useCallback(async () => {
    setLoading(true)
    try {
      const params = activeTab !== 'all' ? { status: activeTab } : {}
      const { data } = await api.get('/api/bookings/owner/mine', { params })
      setBookings(data.bookings || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [activeTab])

  useEffect(() => {
    let active = true
    const params = activeTab !== 'all' ? { status: activeTab } : {}
    api.get('/api/bookings/owner/mine', { params })
      .then(({ data }) => {
        if (active) setBookings(data.bookings || [])
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [activeTab])

  const handleAccept = async (bookingId) => {
    setActionLoading(bookingId + '_accept')
    setFeedback(null)
    try {
      await api.put(`/api/bookings/${bookingId}/accept`)
      setFeedback({ type: 'success', text: 'Booking confirmed!' })
      fetchBookings()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to accept' })
    } finally {
      setActionLoading(null)
    }
  }

  const handleRejectSubmit = async (e) => {
    e.preventDefault()
    if (!rejectTarget) return
    setActionLoading(rejectTarget + '_reject')
    setFeedback(null)
    try {
      await api.put(`/api/bookings/${rejectTarget}/reject`, { reason: rejectReason.trim() })
      setRejectTarget(null)
      setRejectReason('')
      setFeedback({ type: 'success', text: 'Booking rejected' })
      fetchBookings()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to reject' })
    } finally {
      setActionLoading(null)
    }
  }

  const handleComplete = async (bookingId) => {
    setActionLoading(bookingId + '_complete')
    setFeedback(null)
    try {
      const { data } = await api.put(`/api/bookings/${bookingId}/complete`)
      setFeedback({ type: 'success', text: data.message || 'Marked complete' })
      fetchBookings()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to mark complete' })
    } finally {
      setActionLoading(null)
    }
  }

  const handleConfirmPayment = async (bookingId) => {
    setActionLoading(bookingId + '_payment')
    setFeedback(null)
    try {
      await api.put(`/api/bookings/${bookingId}/payment`)
      setFeedback({ type: 'success', text: 'Cash payment confirmed!' })
      fetchBookings()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to confirm payment' })
    } finally {
      setActionLoading(null)
    }
  }

  const handleDisputeSubmit = async (e) => {
    e.preventDefault()
    if (!disputeTarget || !disputeForm.description.trim()) return
    setActionLoading(disputeTarget + '_dispute')
    setFeedback(null)
    try {
      await api.post(`/api/bookings/${disputeTarget}/dispute`, disputeForm)
      setDisputeTarget(null)
      setDisputeForm({ type: 'pricing', description: '' })
      setFeedback({ type: 'success', text: 'Dispute filed for admin review' })
      fetchBookings()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to file dispute' })
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <OwnerLayout>
      {/* Header */}
      <div className='bg-white px-4 pt-12 pb-4 shadow-sm sticky top-0 z-20'>
        <div className='flex items-center gap-3 mb-4'>
          <button
            onClick={() => navigate('/owner/home')}
            className='w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center'
          >
            <HiArrowLeft size={18} className='text-neutral-600' />
          </button>
          <div>
            <h1 className='font-black text-neutral-900 text-base'>
              {lang === 'en' ? 'Booking Requests' : 'बुकिंग विनंत्या'}
            </h1>
            <p className='text-xs text-neutral-400'>
              {bookings.length} {lang === 'en' ? 'bookings' : 'बुकिंग'}
            </p>
          </div>
        </div>

        <div className='flex gap-2 overflow-x-auto pb-1 -mx-4 px-4'>
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-shrink-0 px-4 py-1.5 rounded-xl text-xs font-bold transition-all
                ${activeTab === tab.key
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#F7F5F0] text-neutral-500'}`}
            >
              {lang === 'en' ? tab.label : tab.mr}
            </button>
          ))}
        </div>
      </div>

      <div className='px-4 py-4'>
        {feedback && (
          <div
            className={`mb-3 px-4 py-3 rounded-2xl text-xs font-semibold border ${
              feedback.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading && (
          <div className='flex flex-col gap-3'>
            {[1, 2, 3].map(i => (
              <div key={i} className='bg-white rounded-3xl h-36 animate-pulse' />
            ))}
          </div>
        )}

        {!loading && bookings.length === 0 && (
          <div className='text-center py-16'>
            <MdCalendarToday size={48} className='text-neutral-200 mx-auto mb-4' />
            <p className='text-neutral-400 font-semibold text-sm'>
              {lang === 'en' ? 'No bookings found' : 'बुकिंग सापडली नाही'}
            </p>
          </div>
        )}

        {!loading && bookings.length > 0 && (
          <div className='flex flex-col gap-3'>
            {bookings.map((booking, i) => (
              <motion.div
                key={booking._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className='bg-white rounded-3xl p-4 shadow-sm'
              >
                {/* Farmer + equipment info */}
                <div className='flex gap-3 mb-3'>
                  <div className='w-12 h-12 rounded-2xl bg-[#2D6A4F] flex items-center justify-center flex-shrink-0'>
                    <span className='text-white font-black text-lg'>
                      {booking.farmer?.name?.[0]}
                    </span>
                  </div>
                  <div className='flex-1'>
                    <p className='font-black text-neutral-900 text-sm'>
                      {booking.farmer?.name}
                    </p>
                    <p className='text-xs text-neutral-400 capitalize mt-0.5'>
                      {booking.equipment?.type?.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <div className='text-right'>
                    <p className='font-black text-[#2D6A4F] text-sm'>
                      {formatPrice(booking.totalPrice)}
                    </p>
                    <p className='text-[10px] text-neutral-400'>
                      {booking.landSize?.toFixed(1)} acres
                    </p>
                  </div>
                </div>

                {/* Details */}
                <div className='flex flex-wrap gap-4 mb-3'>
                  <div className='flex items-center gap-1 text-neutral-400 text-xs'>
                    <MdCalendarToday size={12} />
                    <span>{formatDate(booking.serviceDate)}</span>
                  </div>
                  <div className='flex items-center gap-1 text-neutral-400 text-xs'>
                    <MdLocationOn size={12} />
                    <span>{booking.farmer?.village}</span>
                  </div>
                  {booking.farmer?.phone && (
                    <a
                      href={`tel:${booking.farmer.phone}`}
                      className='flex items-center gap-1 text-[#2D6A4F] font-semibold text-xs'
                    >
                      <MdPhone size={12} />
                      <span>{booking.farmer.phone}</span>
                    </a>
                  )}
                </div>

                {/* Trust score */}
                <div className='flex items-center gap-2 mb-3 p-2 bg-[#F7F5F0] rounded-xl'>
                  <div className='flex-1'>
                    <p className='text-[11px] text-neutral-400'>
                      {lang === 'en' ? 'Farmer Trust Score' : 'शेतकरी विश्वास स्कोर'}
                    </p>
                    <div className='flex items-center gap-2 mt-1'>
                      <div className='flex-1 h-1.5 bg-neutral-200 rounded-full'>
                        <div
                          className='h-full bg-[#2D6A4F] rounded-full'
                          style={{ width: `${booking.farmer?.trustScore || 50}%` }}
                        />
                      </div>
                      <span className='text-xs font-bold text-neutral-600'>
                        {booking.farmer?.trustScore || 50}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Advance Status */}
                {booking.advance?.required && (
                  <div
                    className={`mb-3 px-3 py-2 rounded-xl border text-xs font-semibold ${
                      booking.advance.collected
                        ? 'bg-green-50 border-green-200 text-green-700'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    {booking.advance.collected
                      ? (lang === 'en'
                          ? `Advance Paid (${formatPrice(booking.advance.amount)}) ✓ — Ready for service`
                          : `आगाऊ रक्कम मिळाली (${formatPrice(booking.advance.amount)}) ✓`)
                      : booking.status === 'pending'
                        ? (lang === 'en'
                            ? `Advance of ${formatPrice(booking.advance.amount)} will be requested from farmer after you accept`
                            : `स्वीकारल्यानंतर शेतकऱ्याकडून ${formatPrice(booking.advance.amount)} आगाऊ रक्कम मागवली जाईल`)
                        : (lang === 'en'
                            ? `Awaiting ${formatPrice(booking.advance.amount)} advance payment from farmer before starting service`
                            : `सेवा सुरू करण्यापूर्वी शेतकऱ्याकडून ${formatPrice(booking.advance.amount)} आगाऊ रकमेची प्रतीक्षा`)}
                  </div>
                )}

                {/* Actions */}
                <div className='flex flex-wrap gap-2'>
                  {booking.status === 'pending' && (
                    <>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleAccept(booking._id)}
                        disabled={actionLoading === booking._id + '_accept'}
                        className='flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-[#2D6A4F] text-white rounded-2xl text-xs font-bold disabled:opacity-60'
                      >
                        {actionLoading === booking._id + '_accept' ? (
                          <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                        ) : (
                          <>
                            <MdCheck size={16} />
                            {lang === 'en' ? 'Accept' : 'स्वीकार'}
                          </>
                        )}
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setRejectTarget(booking._id)}
                        disabled={actionLoading === booking._id + '_reject'}
                        className='flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-red-50 text-red-500 rounded-2xl text-xs font-bold border border-red-100 disabled:opacity-60'
                      >
                        <MdClose size={16} />
                        {lang === 'en' ? 'Reject' : 'नकार'}
                      </motion.button>
                    </>
                  )}

                  {booking.status === 'confirmed' && (() => {
                    const waitingAdvance =
                      booking.advance?.required &&
                      !booking.advance?.collected &&
                      booking.paymentStatus !== 'collected'
                    return (
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleComplete(booking._id)}
                        disabled={waitingAdvance || actionLoading === booking._id + '_complete'}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-bold disabled:opacity-60 ${
                          waitingAdvance
                            ? 'bg-amber-100 text-amber-800 cursor-not-allowed'
                            : 'bg-[#2D6A4F] text-white'
                        }`}
                      >
                        {actionLoading === booking._id + '_complete' ? (
                          <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                        ) : waitingAdvance ? (
                          lang === 'en'
                            ? `Awaiting Advance (${formatPrice(booking.advance.amount)})`
                            : `आगाऊ प्रतीक्षेत (${formatPrice(booking.advance.amount)})`
                        ) : (
                          <>
                            <MdCheck size={16} />
                            {lang === 'en' ? 'Mark Complete' : 'पूर्ण म्हणून चिन्हांकित करा'}
                          </>
                        )}
                      </motion.button>
                    )
                  })()}

                  {booking.status === 'in_progress' && booking.paymentStatus !== 'collected' && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleConfirmPayment(booking._id)}
                      disabled={actionLoading === booking._id + '_payment'}
                      className='flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-[#E76F51] text-white rounded-2xl text-xs font-bold disabled:opacity-60'
                    >
                      {actionLoading === booking._id + '_payment' ? (
                        <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                      ) : (
                        lang === 'en' ? 'Confirm Cash Received' : 'रोख मिळाले निश्चित करा'
                      )}
                    </motion.button>
                  )}

                  {booking.status === 'completed' && (
                    <div className='flex-1 py-2.5 bg-green-50 text-green-600 rounded-2xl text-xs font-bold text-center'>
                      {lang === 'en' ? 'Completed' : 'पूर्ण झाले'}
                    </div>
                  )}

                  {['confirmed', 'in_progress', 'completed'].includes(booking.status) && (
                    <button
                      onClick={() => setDisputeTarget(booking._id)}
                      className='px-3 py-2.5 bg-neutral-100 text-neutral-600 rounded-2xl text-xs font-bold flex items-center gap-1'
                    >
                      <MdGavel size={14} />
                      Dispute
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {rejectTarget && (
        <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
          <form onSubmit={handleRejectSubmit} className='bg-white rounded-3xl p-6 max-w-sm w-full space-y-4'>
            <h3 className='font-black text-neutral-900 text-base'>Reject Booking</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder='Reason for rejection (optional)'
              className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
            />
            <div className='flex gap-2'>
              <button
                type='button'
                onClick={() => setRejectTarget(null)}
                className='flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold'
              >
                Cancel
              </button>
              <button
                type='submit'
                disabled={actionLoading === rejectTarget + '_reject'}
                className='flex-1 py-2.5 rounded-xl bg-red-500 text-white text-xs font-bold disabled:opacity-60'
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dispute Modal */}
      {disputeTarget && (
        <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
          <form onSubmit={handleDisputeSubmit} className='bg-white rounded-3xl p-6 max-w-sm w-full space-y-4'>
            <h3 className='font-black text-neutral-900 text-base'>File Dispute</h3>
            <select
              value={disputeForm.type}
              onChange={(e) => setDisputeForm((f) => ({ ...f, type: e.target.value }))}
              className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
            >
              <option value='pricing'>Pricing / Payment Issue</option>
              <option value='equipment_service'>Service / Field Issue</option>
              <option value='behavioral'>Behavioral Issue</option>
              <option value='force_majeure'>Weather / Force Majeure</option>
            </select>
            <textarea
              rows={3}
              required
              value={disputeForm.description}
              onChange={(e) => setDisputeForm((f) => ({ ...f, description: e.target.value }))}
              placeholder='Describe the issue...'
              className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
            />
            <div className='flex gap-2'>
              <button
                type='button'
                onClick={() => setDisputeTarget(null)}
                className='flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold'
              >
                Cancel
              </button>
              <button
                type='submit'
                className='flex-1 py-2.5 rounded-xl bg-[#E76F51] text-white text-xs font-bold'
              >
                Submit Dispute
              </button>
            </div>
          </form>
        </div>
      )}
    </OwnerLayout>
  )
}
