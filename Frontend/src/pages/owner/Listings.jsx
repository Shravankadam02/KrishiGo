import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiArrowLeft, HiPlus } from 'react-icons/hi'
import { MdCheck, MdSchedule, MdClose, MdWarning, MdEdit, MdPowerSettingsNew } from 'react-icons/md'
import { FaTractor } from 'react-icons/fa'
import OwnerLayout from '../../components/layout/OwnerLayout'
import useAuthStore from '../../store/authStore'
import api from '../../services/api'
import { formatPrice } from '../../utils/helpers'

const statusConfig = {
  pending:  { label: 'Under Review', color: 'bg-yellow-100 text-yellow-700', Icon: MdSchedule },
  approved: { label: 'Live',         color: 'bg-green-100 text-green-700',   Icon: MdCheck },
  rejected: { label: 'Rejected',     color: 'bg-red-100 text-red-700',       Icon: MdClose },
  inactive: { label: 'Inactive',     color: 'bg-gray-100 text-gray-600',     Icon: MdClose },
}

export default function OwnerListings() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const lang = localStorage.getItem('language') || 'en'
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingEq, setEditingEq] = useState(null)
  const [editForm, setEditForm] = useState({ pricePerAcre: '', serviceRadius: '10', village: '', taluka: '' })
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const fetchListings = useCallback(async () => {
    try {
      const { data } = await api.get('/api/equipment/owner/mine')
      setListings(data.equipment || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/api/equipment/owner/mine')
      .then(({ data }) => {
        if (active) setListings(data.equipment || [])
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const openEdit = (eq) => {
    setEditingEq(eq)
    setEditForm({
      pricePerAcre: String(eq.pricePerAcre || ''),
      serviceRadius: String(eq.serviceRadius || 10),
      village: eq.village || '',
      taluka: eq.taluka || ''
    })
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editingEq) return
    setSaving(true)
    setFeedback(null)
    try {
      const { data } = await api.put(`/api/equipment/${editingEq._id}`, {
        pricePerAcre: Number(editForm.pricePerAcre),
        serviceRadius: Number(editForm.serviceRadius),
        village: editForm.village,
        taluka: editForm.taluka
      })
      setEditingEq(null)
      setFeedback({ type: 'success', text: data.message || 'Equipment updated' })
      fetchListings()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Update failed' })
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (eq) => {
    setFeedback(null)
    try {
      if (eq.status === 'inactive') {
        await api.put(`/api/equipment/${eq._id}`, { status: 'active' })
        setFeedback({ type: 'success', text: 'Equipment reactivated' })
      } else {
        await api.delete(`/api/equipment/${eq._id}`)
        setFeedback({ type: 'success', text: 'Equipment deactivated' })
      }
      fetchListings()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Status update failed' })
    }
  }

  return (
    <OwnerLayout>
      <div className='bg-white px-4 pt-12 pb-4 shadow-sm sticky top-0 z-20'>
        <div className='flex items-center gap-3'>
          <button
            onClick={() => navigate('/owner/home')}
            className='w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center'
          >
            <HiArrowLeft size={18} className='text-neutral-600' />
          </button>
          <div className='flex-1'>
            <h1 className='font-black text-neutral-900 text-base'>
              {lang === 'en' ? 'My Listings' : 'माझ्या यादी'}
            </h1>
            <p className='text-xs text-neutral-400'>
              {listings.length} {lang === 'en' ? 'equipment listed' : 'उपकरणे नोंदवली'}
            </p>
          </div>
          <button
            onClick={() => navigate('/owner/add-equipment')}
            className='w-9 h-9 rounded-xl bg-[#2D6A4F] flex items-center justify-center'
          >
            <HiPlus size={18} className='text-white' />
          </button>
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

        {/* KYC Alert if not approved */}
        {user?.kyc?.status !== 'approved' && (
          <div className='bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm'>
            <div className='flex items-center gap-3'>
              <div className='w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0'>
                <MdWarning size={18} />
              </div>
              <div>
                <p className='text-xs font-bold text-neutral-800'>
                  {lang === 'en' ? 'KYC Verification Required' : 'KYC पडताळणी आवश्यक'}
                </p>
                <p className='text-[11px] text-neutral-500'>
                  {user?.kyc?.status === 'pending'
                    ? (lang === 'en' ? 'KYC under review. Listings will activate once approved.' : 'KYC तपासणीत आहे. मंजुरीनंतर यादी सक्रिय होईल.')
                    : (lang === 'en' ? 'Complete KYC to list machinery and accept bookings.' : 'उपकरणे नोंदवण्यासाठी KYC पूर्ण करा.')}
                </p>
              </div>
            </div>
            <button
              onClick={() => navigate('/owner/kyc')}
              className='px-3 py-1.5 bg-[#2D6A4F] text-white text-xs font-bold rounded-xl shrink-0 hover:bg-[#1B4332] transition-colors'
            >
              {lang === 'en' ? 'View KYC' : 'KYC पहा'}
            </button>
          </div>
        )}

        {loading && (
          <div className='flex flex-col gap-3'>
            {[1, 2, 3].map(i => (
              <div key={i} className='bg-white rounded-3xl h-28 animate-pulse' />
            ))}
          </div>
        )}

        {!loading && listings.length === 0 && (
          <div className='text-center py-16'>
            <FaTractor size={48} className='text-neutral-200 mx-auto mb-4' />
            <p className='text-neutral-400 font-semibold text-sm mb-4'>
              {lang === 'en' ? 'No equipment listed yet' : 'अद्याप उपकरण नोंदवले नाही'}
            </p>
            <button
              onClick={() => navigate('/owner/add-equipment')}
              className='px-6 py-2.5 bg-[#2D6A4F] text-white text-sm font-bold rounded-2xl'
            >
              {lang === 'en' ? 'Add Equipment' : 'उपकरण जोडा'}
            </button>
          </div>
        )}

        {!loading && listings.length > 0 && (
          <div className='flex flex-col gap-3'>
            {listings.map((eq, i) => {
              const status = statusConfig[eq.status] || statusConfig.pending
              return (
                <motion.div
                  key={eq._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className='bg-white rounded-3xl p-4 shadow-sm'
                >
                  <div className='flex gap-3'>
                    <div className='w-20 h-20 rounded-2xl overflow-hidden flex-shrink-0'>
                      {eq.photos?.[0] ? (
                        <img src={eq.photos[0]} alt='' className='w-full h-full object-cover' />
                      ) : (
                        <div className='w-full h-full bg-[#2D6A4F]/10 flex items-center justify-center'>
                          <FaTractor size={28} className='text-[#2D6A4F]' />
                        </div>
                      )}
                    </div>
                    <div className='flex-1'>
                      <div className='flex items-start justify-between'>
                        <p className='font-black text-neutral-900 capitalize text-sm'>
                          {eq.type.replace(/_/g, ' ')}
                        </p>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${status.color}`}>
                          <status.Icon size={10} />
                          {status.label}
                        </span>
                      </div>
                      <p className='text-[#2D6A4F] font-black text-sm mt-1'>
                        {formatPrice(eq.pricePerAcre)}/acre
                      </p>
                      <p className='text-xs text-neutral-400 mt-0.5'>
                        {eq.village} · {eq.serviceRadius}km radius
                      </p>

                      {/* Status tracker */}
                      <div className='flex gap-2 mt-2'>
                        {eq.statusTracker?.steps.map((step, j) => (
                          <div key={j} className='flex items-center gap-1'>
                            <div className={`w-3 h-3 rounded-full ${
                              step.done ? 'bg-[#2D6A4F]' : 'bg-neutral-200'
                            }`} />
                            {j < eq.statusTracker.steps.length - 1 && (
                              <div className={`w-4 h-0.5 ${
                                step.done ? 'bg-[#2D6A4F]' : 'bg-neutral-200'
                              }`} />
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Rejection reason */}
                      {eq.status === 'rejected' && eq.rejectionReason && (
                        <p className='text-xs text-red-500 mt-1.5 font-semibold'>
                          {eq.rejectionReason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Stats */}
                  {eq.status === 'approved' && (
                    <div className='flex gap-3 mt-3 pt-3 border-t border-neutral-100'>
                      {[
                        { label: lang === 'en' ? 'Bookings' : 'बुकिंग', value: eq.totalBookings },
                        { label: lang === 'en' ? 'Rating' : 'रेटिंग', value: eq.rating || '—' },
                        { label: lang === 'en' ? 'Completion' : 'पूर्णता', value: `${eq.completionRate}%` },
                      ].map((stat, j) => (
                        <div key={j} className='flex-1 text-center'>
                          <p className='font-black text-neutral-900 text-sm'>{stat.value}</p>
                          <p className='text-[10px] text-neutral-400'>{stat.label}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  <div className='flex gap-2 mt-3 pt-3 border-t border-neutral-100'>
                    <button
                      onClick={() => openEdit(eq)}
                      className='flex-1 py-2 rounded-xl bg-[#F7F5F0] text-neutral-700 text-xs font-bold flex items-center justify-center gap-1'
                    >
                      <MdEdit size={14} />
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggleStatus(eq)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 ${
                        eq.status === 'inactive'
                          ? 'bg-green-50 text-green-700'
                          : 'bg-red-50 text-red-500'
                      }`}
                    >
                      <MdPowerSettingsNew size={14} />
                      {eq.status === 'inactive' ? 'Activate' : 'Deactivate'}
                    </button>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingEq && (
        <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
          <form onSubmit={handleSaveEdit} className='bg-white rounded-3xl p-6 max-w-sm w-full space-y-4'>
            <h3 className='font-black text-neutral-900 text-base'>Edit Listing</h3>
            <div>
              <label className='text-xs font-bold text-neutral-500 block mb-1'>Price per Acre (₹)</label>
              <input
                type='number'
                min='1'
                required
                value={editForm.pricePerAcre}
                onChange={e => setEditForm(f => ({ ...f, pricePerAcre: e.target.value }))}
                className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
              />
            </div>
            <div>
              <label className='text-xs font-bold text-neutral-500 block mb-1'>Service Radius (5–20 km)</label>
              <input
                type='number'
                min='5'
                max='20'
                required
                value={editForm.serviceRadius}
                onChange={e => setEditForm(f => ({ ...f, serviceRadius: e.target.value }))}
                className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
              />
            </div>
            <div>
              <label className='text-xs font-bold text-neutral-500 block mb-1'>Village</label>
              <input
                type='text'
                value={editForm.village}
                onChange={e => setEditForm(f => ({ ...f, village: e.target.value }))}
                className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
              />
            </div>
            <div className='flex gap-2'>
              <button
                type='button'
                onClick={() => setEditingEq(null)}
                className='flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold'
              >
                Cancel
              </button>
              <button
                type='submit'
                disabled={saving}
                className='flex-1 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-bold disabled:opacity-60'
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </OwnerLayout>
  )
}
