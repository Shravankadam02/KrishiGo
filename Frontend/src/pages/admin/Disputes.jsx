import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiArrowLeft } from 'react-icons/hi'
import { MdGavel } from 'react-icons/md'
import AdminLayout from '../../components/layout/AdminLayout'
import api from '../../services/api'
import { formatDate } from '../../utils/helpers'

const rulingOptions = [
  { key: 'farmer_right',   label: 'Farmer Right' },
  { key: 'farmer_partial', label: 'Farmer Partial' },
  { key: 'split',          label: 'Split' },
  { key: 'owner_right',    label: 'Owner Right' },
  { key: 'insufficient',   label: 'Insufficient Evidence' },
]

export default function AdminDisputes() {
  const navigate = useNavigate()
  const [disputes, setDisputes] = useState([])
  const [loading, setLoading] = useState(true)
  const [resolving, setResolving] = useState(null)
  const [resolveTarget, setResolveTarget] = useState(null)
  const [ruling, setRuling] = useState('farmer_right')
  const [adminNotes, setAdminNotes] = useState('')
  const [feedback, setFeedback] = useState(null)

  const fetchDisputes = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/api/admin/disputes', {
        params: { status: 'open' }
      })
      setDisputes(data.disputes || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/api/admin/disputes', { params: { status: 'open' } })
      .then(({ data }) => {
        if (active) setDisputes(data.disputes || [])
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const handleResolveSubmit = async (e) => {
    e.preventDefault()
    if (!resolveTarget) return

    setResolving(resolveTarget)
    setFeedback(null)
    try {
      await api.put(`/api/admin/disputes/${resolveTarget}/resolve`, {
        ruling,
        adminNotes: adminNotes.trim()
      })
      setResolveTarget(null)
      setAdminNotes('')
      setFeedback({ type: 'success', text: 'Dispute resolved successfully' })
      fetchDisputes()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Failed to resolve' })
    } finally {
      setResolving(null)
    }
  }

  return (
    <AdminLayout>
      <div className='bg-white px-4 pt-12 pb-4 shadow-sm sticky top-0 z-20'>
        <div className='flex items-center gap-3'>
          <button
            onClick={() => navigate('/admin/dashboard')}
            className='w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center'
          >
            <HiArrowLeft size={18} className='text-neutral-600' />
          </button>
          <div>
            <h1 className='font-black text-neutral-900 text-base'>Disputes</h1>
            <p className='text-xs text-neutral-400'>{disputes.length} open</p>
          </div>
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

        {loading ? (
          <div className='flex flex-col gap-3'>
            {[1, 2].map(i => (
              <div key={i} className='bg-white rounded-3xl h-48 animate-pulse' />
            ))}
          </div>
        ) : disputes.length === 0 ? (
          <div className='text-center py-16'>
            <MdGavel size={48} className='text-neutral-200 mx-auto mb-4' />
            <p className='text-neutral-400 font-semibold'>No open disputes</p>
          </div>
        ) : (
          <div className='flex flex-col gap-4'>
            {disputes.map((dispute, i) => (
              <motion.div
                key={dispute._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className='bg-white rounded-3xl p-4 shadow-sm'
              >
                <div className='flex items-start justify-between mb-3'>
                  <div>
                    <span className='px-2 py-0.5 bg-orange-100 text-orange-700 text-[10px] font-bold rounded-full'>
                      {dispute.type?.replace(/_/g, ' ')}
                    </span>
                    <p className='text-xs text-neutral-400 mt-1'>
                      Filed {formatDate(dispute.createdAt)}
                    </p>
                  </div>
                  <span className='px-2 py-0.5 bg-red-100 text-red-700 text-[10px] font-bold rounded-full'>
                    {dispute.status}
                  </span>
                </div>

                <p className='text-sm text-neutral-700 mb-3 leading-relaxed'>
                  {dispute.description}
                </p>

                <div className='flex gap-2 mb-3'>
                  <div className='flex-1 bg-[#F7F5F0] rounded-xl p-2.5'>
                    <p className='text-[10px] text-neutral-400'>Filed By</p>
                    <p className='text-xs font-bold text-neutral-800'>
                      {dispute.filedBy?.name} ({dispute.filedBy?.role})
                    </p>
                  </div>
                  <div className='flex-1 bg-[#F7F5F0] rounded-xl p-2.5'>
                    <p className='text-[10px] text-neutral-400'>Against</p>
                    <p className='text-xs font-bold text-neutral-800'>
                      {dispute.filedAgainst?.name} ({dispute.filedAgainst?.role})
                    </p>
                  </div>
                </div>

                {dispute.evidence?.length > 0 && (
                  <div className='flex gap-2 mb-3 overflow-x-auto'>
                    {dispute.evidence.map((url, j) => (
                      <a key={j} href={url} target='_blank' rel='noreferrer'>
                        <img src={url} alt='' className='w-16 h-16 rounded-xl object-cover flex-shrink-0' />
                      </a>
                    ))}
                  </div>
                )}

                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setResolveTarget(dispute._id)}
                  disabled={resolving === dispute._id}
                  className='w-full flex items-center justify-center gap-2 py-3 bg-[#2D6A4F] text-white rounded-2xl text-sm font-bold disabled:opacity-60'
                >
                  <MdGavel size={18} />
                  Make Ruling
                </motion.button>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {resolveTarget && (
        <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
          <form onSubmit={handleResolveSubmit} className='bg-white rounded-3xl p-6 max-w-sm w-full space-y-4'>
            <h3 className='font-black text-neutral-900 text-base'>Resolve Dispute</h3>
            <div>
              <label className='text-xs font-bold text-neutral-500 block mb-1'>Ruling</label>
              <select
                value={ruling}
                onChange={(e) => setRuling(e.target.value)}
                className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
              >
                {rulingOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder='Admin notes (optional)'
              className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
            />
            <div className='flex gap-2'>
              <button
                type='button'
                onClick={() => setResolveTarget(null)}
                className='flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold'
              >
                Cancel
              </button>
              <button
                type='submit'
                disabled={resolving === resolveTarget}
                className='flex-1 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-bold disabled:opacity-60'
              >
                {resolving === resolveTarget ? 'Resolving...' : 'Confirm Ruling'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  )
}
