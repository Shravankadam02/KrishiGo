import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiArrowLeft } from 'react-icons/hi'
import { MdAccountBalance, MdCheck, MdRefresh } from 'react-icons/md'
import AdminLayout from '../../components/layout/AdminLayout'
import api from '../../services/api'
import { formatDate, formatPrice } from '../../utils/helpers'

export default function AdminPayouts() {
  const navigate = useNavigate()
  const [payouts, setPayouts] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [processingId, setProcessingId] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const fetchPayouts = useCallback(async () => {
    setLoading(true)
    try {
      const params = statusFilter !== 'all' ? { status: statusFilter } : {}
      const { data } = await api.get('/api/admin/payouts', { params })
      setPayouts(data.payouts || [])
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to load payouts' })
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    let active = true
    const params = statusFilter !== 'all' ? { status: statusFilter } : {}
    api.get('/api/admin/payouts', { params })
      .then(({ data }) => {
        if (active) setPayouts(data.payouts || [])
      })
      .catch(err => {
        if (active) setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to load payouts' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [statusFilter])

  const handleGenerate = async () => {
    setGenerating(true)
    setFeedback(null)
    try {
      const { data } = await api.post('/api/admin/payouts/generate')
      setFeedback({ type: 'success', text: data.message || 'Payouts generated' })
      fetchPayouts()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to generate payouts' })
    } finally {
      setGenerating(false)
    }
  }

  const handleMarkPaid = async (id) => {
    setProcessingId(id)
    setFeedback(null)
    try {
      const { data } = await api.put(`/api/admin/payouts/${id}`)
      setFeedback({ type: 'success', text: data.message || 'Payout marked as paid' })
      fetchPayouts()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to update payout' })
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <AdminLayout>
      <div className='bg-white px-4 pt-12 pb-4 shadow-sm sticky top-0 z-20'>
        <div className='flex items-center gap-3 mb-3'>
          <button
            onClick={() => navigate('/admin/dashboard')}
            className='w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center'
          >
            <HiArrowLeft size={18} className='text-neutral-600' />
          </button>
          <div className='flex-1'>
            <h1 className='font-black text-neutral-900 text-base'>Owner Payouts</h1>
            <p className='text-xs text-neutral-400'>{payouts.length} statements</p>
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className='px-3 py-2 bg-[#2D6A4F] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 disabled:opacity-60'
          >
            <MdRefresh size={15} className={generating ? 'animate-spin' : ''} />
            Generate Weekly
          </button>
        </div>

        <div className='flex gap-2'>
          {['all', 'pending', 'paid'].map(tab => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold capitalize transition-all ${
                statusFilter === tab
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#F7F5F0] text-neutral-500'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className='px-4 py-4 flex flex-col gap-3'>
        {feedback && (
          <div
            className={`px-4 py-3 rounded-2xl text-xs font-semibold border ${
              feedback.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <div className='flex flex-col gap-3'>
            {[1, 2, 3].map(i => (
              <div key={i} className='bg-white rounded-3xl h-36 animate-pulse' />
            ))}
          </div>
        ) : payouts.length === 0 ? (
          <div className='text-center py-16 bg-white rounded-3xl'>
            <MdAccountBalance size={48} className='text-neutral-200 mx-auto mb-3' />
            <p className='text-neutral-400 font-semibold text-sm'>No payouts found</p>
          </div>
        ) : (
          payouts.map((payout, i) => (
            <motion.div
              key={payout._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className='bg-white rounded-3xl p-4 shadow-sm'
            >
              <div className='flex items-start justify-between mb-3'>
                <div>
                  <p className='font-black text-neutral-900 text-sm'>
                    {payout.owner?.name || 'Owner'}
                  </p>
                  <p className='text-xs text-neutral-400'>
                    +91 {payout.owner?.phone} · {payout.bookings?.length || 0} bookings
                  </p>
                  {payout.weekStart && (
                    <p className='text-[11px] text-neutral-400 mt-0.5'>
                      {formatDate(payout.weekStart)} – {formatDate(payout.weekEnd)}
                    </p>
                  )}
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                    payout.status === 'paid'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {payout.status}
                </span>
              </div>

              {payout.owner?.bankAccount?.accountNumber && (
                <div className='bg-[#F7F5F0] rounded-2xl p-3 mb-3 text-xs'>
                  <p className='font-bold text-neutral-800'>
                    {payout.owner.bankAccount.accountName}
                  </p>
                  <p className='text-neutral-500 font-mono mt-0.5'>
                    A/C: {payout.owner.bankAccount.accountNumber} · IFSC: {payout.owner.bankAccount.ifscCode}
                  </p>
                </div>
              )}

              <div className='grid grid-cols-3 gap-2 text-center bg-[#F7F5F0] rounded-2xl p-2.5 mb-3'>
                <div>
                  <p className='text-[10px] text-neutral-400'>Gross</p>
                  <p className='font-bold text-xs text-neutral-800'>{formatPrice(payout.grossAmount)}</p>
                </div>
                <div>
                  <p className='text-[10px] text-neutral-400'>Commission</p>
                  <p className='font-bold text-xs text-neutral-800'>{formatPrice(payout.commission)}</p>
                </div>
                <div>
                  <p className='text-[10px] text-neutral-400'>Net Payout</p>
                  <p className='font-black text-xs text-[#2D6A4F]'>{formatPrice(payout.netAmount)}</p>
                </div>
              </div>

              {payout.status === 'pending' && (
                <button
                  onClick={() => handleMarkPaid(payout._id)}
                  disabled={processingId === payout._id}
                  className='w-full py-2.5 bg-[#2D6A4F] text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60'
                >
                  <MdCheck size={16} />
                  {processingId === payout._id ? 'Processing...' : 'Mark as Paid'}
                </button>
              )}
            </motion.div>
          ))
        )}
      </div>
    </AdminLayout>
  )
}
