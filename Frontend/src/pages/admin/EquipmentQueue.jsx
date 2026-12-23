import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiArrowLeft, HiSearch } from 'react-icons/hi'
import { MdCheck, MdClose, MdLocationOn, MdBlock, MdCheckCircle } from 'react-icons/md'
import { FaTractor } from 'react-icons/fa'
import AdminLayout from '../../components/layout/AdminLayout'
import api from '../../services/api'
import { formatPrice, formatDate } from '../../utils/helpers'

const statusTabs = [
  { key: 'all',       label: 'All' },
  { key: 'pending',   label: 'Pending' },
  { key: 'approved',  label: 'Active' },
  { key: 'rejected',  label: 'Rejected' },
  { key: 'suspended', label: 'Suspended' },
  { key: 'inactive',  label: 'Inactive' },
]

const statusBadge = {
  pending:   'bg-amber-100 text-amber-700',
  approved:  'bg-green-100 text-green-700',
  rejected:  'bg-red-100 text-red-700',
  suspended: 'bg-orange-100 text-orange-700',
  inactive:  'bg-gray-100 text-gray-600',
}

export default function EquipmentQueue() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectAction, setRejectAction] = useState('reject')
  const [rejectReason, setRejectReason] = useState('')
  const [feedback, setFeedback] = useState(null)

  const fetchEquipment = useCallback(async () => {
    setLoading(true)
    try {
      const params = { status: statusFilter }
      if (search.trim()) params.search = search.trim()
      const { data } = await api.get('/api/admin/equipment', { params })
      setItems(data.equipment || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search])

  useEffect(() => {
    let active = true
    const params = { status: statusFilter }
    if (search.trim()) params.search = search.trim()
    api.get('/api/admin/equipment', { params })
      .then(({ data }) => {
        if (active) setItems(data.equipment || [])
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [statusFilter, search])

  const handleAction = async (equipmentId, action, reason = '') => {
    setActionLoading(equipmentId + '_' + action)
    setFeedback(null)
    try {
      const { data } = await api.put(`/api/admin/equipment/${equipmentId}`, { action, reason })
      setRejectTarget(null)
      setRejectReason('')
      setFeedback({ type: 'success', text: data.message || 'Equipment updated' })
      fetchEquipment()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Action failed' })
    } finally {
      setActionLoading(null)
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
            <h1 className='font-black text-neutral-900 text-base'>Equipment</h1>
            <p className='text-xs text-neutral-400'>{items.length} registered listings</p>
          </div>
        </div>

        {/* Search */}
        <div className='flex items-center gap-2 bg-[#F7F5F0] rounded-2xl px-3 py-2.5 mb-3'>
          <HiSearch size={16} className='text-neutral-400' />
          <input
            type='text'
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder='Search by equipment type, village, taluka...'
            className='flex-1 bg-transparent text-sm focus:outline-none text-neutral-700 placeholder:text-neutral-400'
          />
        </div>

        {/* Status filter tabs */}
        <div className='flex gap-2 overflow-x-auto pb-1 -mx-4 px-4'>
          {statusTabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`flex-shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === tab.key
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#F7F5F0] text-neutral-500'
              }`}
            >
              {tab.label}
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
            {[1, 2].map(i => (
              <div key={i} className='bg-white rounded-3xl h-48 animate-pulse' />
            ))}
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className='text-center py-16'>
            <FaTractor size={48} className='text-neutral-200 mx-auto mb-4' />
            <p className='text-neutral-400 font-semibold'>No equipment found</p>
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className='flex flex-col gap-4'>
            {items.map((eq, i) => (
              <motion.div
                key={eq._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className='bg-white rounded-3xl p-4 shadow-sm'
              >
                {/* Photos */}
                {eq.photos?.length > 0 && (
                  <div className='flex gap-2 mb-4 overflow-x-auto'>
                    {eq.photos.map((photo, j) => (
                      <img
                        key={j}
                        src={photo}
                        alt=''
                        className='w-24 h-24 rounded-2xl object-cover flex-shrink-0'
                      />
                    ))}
                  </div>
                )}

                {/* Equipment info */}
                <div className='flex items-start justify-between mb-3 gap-2'>
                  <div>
                    <div className='flex items-center gap-2 flex-wrap'>
                      <p className='font-black text-neutral-900 capitalize'>
                        {eq.type.replace(/_/g, ' ')}
                      </p>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${statusBadge[eq.status] || 'bg-gray-100 text-gray-600'}`}>
                        {eq.status}
                      </span>
                    </div>
                    <div className='flex items-center gap-1 mt-1'>
                      <MdLocationOn size={12} className='text-neutral-400' />
                      <span className='text-xs text-neutral-400'>
                        {eq.village}, {eq.taluka} · {eq.serviceRadius}km radius
                      </span>
                    </div>
                    <p className='text-xs text-neutral-400 mt-0.5'>
                      Added {formatDate(eq.createdAt)} · {eq.totalBookings || 0} bookings
                    </p>
                  </div>
                  <p className='font-black text-[#2D6A4F] shrink-0'>
                    {formatPrice(eq.pricePerAcre)}/acre
                  </p>
                </div>

                {/* Specs */}
                {eq.specs && Object.keys(eq.specs).length > 0 && (
                  <div className='flex flex-wrap gap-2 mb-3'>
                    {Object.entries(eq.specs).map(([key, val]) => (
                      <span key={key}
                        className='px-2 py-1 bg-[#F7F5F0] rounded-xl text-[11px] font-semibold text-neutral-500 capitalize'>
                        {key}: {val}
                      </span>
                    ))}
                  </div>
                )}

                {eq.rejectionReason && (
                  <p className='text-xs text-red-500 font-semibold mb-3'>
                    Reason: {eq.rejectionReason}
                  </p>
                )}

                {/* Owner info */}
                <div className='flex items-center gap-2 p-2.5 bg-[#F7F5F0] rounded-xl mb-3'>
                  <div className='w-8 h-8 rounded-xl bg-[#2D6A4F] flex items-center justify-center'>
                    <span className='text-white font-black text-sm'>
                      {eq.owner?.name?.[0]}
                    </span>
                  </div>
                  <div>
                    <p className='text-xs font-bold text-neutral-800'>{eq.owner?.name}</p>
                    <p className='text-[11px] text-neutral-400'>+91 {eq.owner?.phone}</p>
                  </div>
                  <span className={`ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    eq.owner?.kyc?.status === 'approved'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    KYC {eq.owner?.kyc?.status}
                  </span>
                </div>

                {/* Actions */}
                <div className='flex gap-2'>
                  {eq.status === 'pending' && (
                    <>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleAction(eq._id, 'approve')}
                        disabled={actionLoading === eq._id + '_approve'}
                        className='flex-1 flex items-center justify-center gap-2 py-3 bg-[#2D6A4F] text-white rounded-2xl text-sm font-bold disabled:opacity-60'
                      >
                        <MdCheck size={18} />
                        Approve
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setRejectAction('reject')
                          setRejectTarget(eq._id)
                        }}
                        disabled={actionLoading === eq._id + '_reject'}
                        className='flex-1 flex items-center justify-center gap-2 py-3 bg-red-50 text-red-500 rounded-2xl text-sm font-bold border border-red-100 disabled:opacity-60'
                      >
                        <MdClose size={18} />
                        Reject
                      </motion.button>
                    </>
                  )}

                  {eq.status === 'approved' && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        setRejectAction('suspend')
                        setRejectTarget(eq._id)
                      }}
                      disabled={actionLoading === eq._id + '_suspend'}
                      className='flex-1 flex items-center justify-center gap-2 py-2.5 bg-red-50 text-red-500 rounded-2xl text-xs font-bold border border-red-100 disabled:opacity-60'
                    >
                      <MdBlock size={16} />
                      Suspend Equipment
                    </motion.button>
                  )}

                  {['rejected', 'suspended', 'inactive'].includes(eq.status) && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleAction(eq._id, 'activate')}
                      disabled={actionLoading === eq._id + '_activate'}
                      className='flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#2D6A4F] text-white rounded-2xl text-xs font-bold disabled:opacity-60'
                    >
                      <MdCheckCircle size={16} />
                      Approve / Activate
                    </motion.button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Reject / Suspend Modal */}
      {rejectTarget && (
        <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (rejectAction === 'reject' && !rejectReason.trim()) return
              handleAction(rejectTarget, rejectAction, rejectReason.trim())
            }}
            className='bg-white rounded-3xl p-6 max-w-sm w-full space-y-4'
          >
            <h3 className='font-black text-neutral-900 text-base'>
              {rejectAction === 'suspend' ? 'Suspend Equipment' : 'Reject Equipment'}
            </h3>
            <textarea
              rows={3}
              required={rejectAction === 'reject'}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder='Enter reason...'
              className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
            />
            <div className='flex gap-2'>
              <button
                type='button'
                onClick={() => {
                  setRejectTarget(null)
                  setRejectReason('')
                }}
                className='flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold'
              >
                Cancel
              </button>
              <button
                type='submit'
                disabled={actionLoading === rejectTarget + '_' + rejectAction}
                className='flex-1 py-2.5 rounded-xl bg-red-500 text-white text-xs font-bold disabled:opacity-60'
              >
                {rejectAction === 'suspend' ? 'Confirm Suspend' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  )
}
