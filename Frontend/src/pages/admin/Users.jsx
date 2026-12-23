import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiArrowLeft, HiSearch } from 'react-icons/hi'
import { MdVerified, MdBlock, MdCheckCircle } from 'react-icons/md'
import AdminLayout from '../../components/layout/AdminLayout'
import api from '../../services/api'

const roleTabs = [
  { key: 'all',    label: 'All' },
  { key: 'farmer', label: 'Farmers' },
  { key: 'owner',  label: 'Owners' },
]

export default function AdminUsers() {
  const navigate = useNavigate()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('all')
  const [actionLoading, setActionLoading] = useState(null)
  const [suspendTarget, setSuspendTarget] = useState(null)
  const [suspendDays, setSuspendDays] = useState('7')
  const [suspendReason, setSuspendReason] = useState('')
  const [feedback, setFeedback] = useState(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (role !== 'all') params.role = role
      if (search) params.search = search
      const { data } = await api.get('/api/admin/users', { params })
      setUsers(data.users || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [role, search])

  useEffect(() => {
    let active = true
    const params = {}
    if (role !== 'all') params.role = role
    if (search) params.search = search
    api.get('/api/admin/users', { params })
      .then(({ data }) => {
        if (active) setUsers(data.users || [])
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [role, search])

  const handleSuspendSubmit = async (e) => {
    e.preventDefault()
    if (!suspendTarget || !suspendDays || !suspendReason.trim()) return

    setActionLoading(suspendTarget)
    setFeedback(null)
    try {
      await api.put(`/api/admin/users/${suspendTarget}/suspend`, {
        days: Number(suspendDays),
        reason: suspendReason.trim()
      })
      setSuspendTarget(null)
      setSuspendReason('')
      setFeedback({ type: 'success', text: `User suspended for ${suspendDays} days` })
      fetchUsers()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Action failed' })
    } finally {
      setActionLoading(null)
    }
  }

  const handleActivate = async (userId) => {
    setActionLoading(userId)
    setFeedback(null)
    try {
      await api.put(`/api/admin/users/${userId}/activate`)
      setFeedback({ type: 'success', text: 'User activated successfully' })
      fetchUsers()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || 'Activation failed' })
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
          <h1 className='font-black text-neutral-900 text-base flex-1'>Users</h1>
          <p className='text-xs text-neutral-400'>{users.length} total</p>
        </div>

        {/* Search */}
        <div className='flex items-center gap-2 bg-[#F7F5F0] rounded-2xl px-3 py-2.5 mb-3'>
          <HiSearch size={16} className='text-neutral-400' />
          <input
            type='text'
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && fetchUsers()}
            placeholder='Search by name, phone, village...'
            className='flex-1 bg-transparent text-sm focus:outline-none text-neutral-700 placeholder:text-neutral-400'
          />
        </div>

        {/* Role tabs */}
        <div className='flex gap-2'>
          {roleTabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setRole(tab.key)}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                role === tab.key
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

        {loading ? (
          <div className='flex flex-col gap-3'>
            {[1, 2, 3, 4].map(i => (
              <div key={i} className='bg-white rounded-3xl h-20 animate-pulse' />
            ))}
          </div>
        ) : (
          <div className='flex flex-col gap-3'>
            {users.map((u, i) => {
              const isSuspended = u.suspendedUntil && new Date(u.suspendedUntil) > new Date()
              return (
                <motion.div
                  key={u._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className='bg-white rounded-3xl p-4 shadow-sm'
                >
                  <div className='flex items-center gap-3'>
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                      u.role === 'farmer' ? 'bg-blue-100' : 'bg-[#2D6A4F]/10'
                    }`}>
                      <span className={`font-black text-lg ${
                        u.role === 'farmer' ? 'text-blue-600' : 'text-[#2D6A4F]'
                      }`}>
                        {u.name?.[0]}
                      </span>
                    </div>
                    <div className='flex-1'>
                      <div className='flex items-center gap-2'>
                        <p className='font-black text-neutral-900 text-sm'>{u.name}</p>
                        {u.kyc?.status === 'approved' && (
                          <MdVerified size={14} className='text-[#2D6A4F]' />
                        )}
                      </div>
                      <p className='text-xs text-neutral-400'>+91 {u.phone}</p>
                      <p className='text-xs text-neutral-400'>
                        {u.village} · Trust: {u.trustScore}
                      </p>
                    </div>
                    <div className='flex flex-col items-end gap-1'>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.role === 'farmer'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-[#2D6A4F]/10 text-[#2D6A4F]'
                      }`}>
                        {u.role}
                      </span>
                      {u.role !== 'admin' && (
                        isSuspended || !u.isActive ? (
                          <button
                            onClick={() => handleActivate(u._id)}
                            disabled={actionLoading === u._id}
                            className='flex items-center gap-1 text-[10px] text-green-600 font-bold'
                          >
                            <MdCheckCircle size={12} />
                            Activate
                          </button>
                        ) : (
                          <button
                            onClick={() => setSuspendTarget(u._id)}
                            disabled={actionLoading === u._id}
                            className='flex items-center gap-1 text-[10px] text-red-400 font-bold'
                          >
                            <MdBlock size={12} />
                            Suspend
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>

      {suspendTarget && (
        <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
          <form onSubmit={handleSuspendSubmit} className='bg-white rounded-3xl p-6 max-w-sm w-full space-y-4'>
            <h3 className='font-black text-neutral-900 text-base'>Suspend User</h3>
            <div>
              <label className='text-xs font-bold text-neutral-500 block mb-1'>Duration (days)</label>
              <input
                type='number'
                min='1'
                max='365'
                required
                value={suspendDays}
                onChange={(e) => setSuspendDays(e.target.value)}
                className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
              />
            </div>
            <textarea
              rows={3}
              required
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder='Reason for suspension...'
              className='w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]'
            />
            <div className='flex gap-2'>
              <button
                type='button'
                onClick={() => {
                  setSuspendTarget(null)
                  setSuspendReason('')
                }}
                className='flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold'
              >
                Cancel
              </button>
              <button
                type='submit'
                disabled={actionLoading === suspendTarget}
                className='flex-1 py-2.5 rounded-xl bg-red-500 text-white text-xs font-bold disabled:opacity-60'
              >
                Confirm Suspend
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  )
}
