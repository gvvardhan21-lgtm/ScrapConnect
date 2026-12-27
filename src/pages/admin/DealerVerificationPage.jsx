import { useCallback, useEffect, useState } from 'react'
import { Check, LoaderCircle, X } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

export default function DealerVerificationPage() {
  const [dealers, setDealers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const { data } = await apiClient.get('/admin/dealers', { params: { status: 'pending', page: 1, limit: 50 } })
      setDealers(data.data.dealers || [])
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load pending dealer applications.'))
    } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  async function review(dealer, status) {
    const action = status === 'verified' ? 'approve' : 'reject'
    if (!window.confirm(`Are you sure you want to ${action} ${dealer.businessName || dealer.name}?`)) return
    let reason = ''
    if (status === 'rejected') {
      const entered = window.prompt('Enter a short rejection reason (up to 300 characters):')
      if (entered === null) return
      reason = entered.trim()
      if (!reason || reason.length > 300) { setError('A rejection reason between 1 and 300 characters is required.'); return }
    }
    setError(''); setNotice(''); setBusyId(dealer._id)
    try {
      const { data } = await apiClient.patch(`/admin/dealers/${dealer._id}/verification`, { status, ...(status === 'rejected' ? { reason } : {}) })
      setNotice(data.message || (status === 'verified' ? 'Dealer approved.' : 'Dealer rejected.'))
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, `Could not ${action} this dealer.`))
    } finally { setBusyId('') }
  }

  return <main className="mx-auto max-w-5xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Administration</p><h1 className="mt-2 text-2xl font-bold text-ink">Dealer verification</h1><p className="mt-1 text-sm text-muted">Review pending dealer applications. Approval is an explicit administrator action.</p>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}{notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
    {loading ? <p role="status" className="mt-6 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin"/>Loading pending applications…</p> : dealers.length === 0 ? <div className="mt-6 rounded-2xl border border-border bg-white p-8 text-center"><h2 className="font-semibold text-ink">No pending dealer applications</h2><p className="mt-2 text-sm text-muted">New dealer registrations requiring review will appear here.</p></div> : <div className="mt-5 grid gap-4">{dealers.map(dealer => <article key={dealer._id} className="rounded-2xl border border-border bg-white p-5 shadow-sm"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><h2 className="font-semibold text-ink">{dealer.businessName || dealer.name}</h2><p className="mt-1 text-sm text-muted">{dealer.name} · {dealer.email}{dealer.phone ? ` · ${dealer.phone}` : ''}</p><p className="mt-2 text-xs text-muted">{[dealer.dealerProfile?.locality, dealer.dealerProfile?.city].filter(Boolean).join(', ') || 'Location not provided'} · Registered {new Date(dealer.createdAt).toLocaleDateString()}</p><p className="mt-2 text-xs text-muted">Accepted categories: {dealer.dealerProfile?.acceptedCategories?.join(', ') || 'Not provided'}</p></div><span className="w-fit rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Pending review</span></div><div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busyId === dealer._id} onClick={() => review(dealer, 'verified')} className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Check size={15}/>Approve</button><button type="button" disabled={busyId === dealer._id} onClick={() => review(dealer, 'rejected')} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 disabled:opacity-50"><X size={15}/>Reject</button>{busyId === dealer._id && <span role="status" className="inline-flex items-center gap-1 text-xs text-muted"><LoaderCircle size={14} className="animate-spin"/>Saving review…</span>}</div></article>)}</div>}
  </main>
}
