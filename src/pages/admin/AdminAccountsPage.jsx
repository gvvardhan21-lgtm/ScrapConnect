import { useEffect, useState } from 'react'
import { LoaderCircle, Search } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

const PAGE_SIZE = 10

function Status({ children, positive = false }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${positive ? 'bg-emerald-50 text-emerald-800' : 'bg-cream text-muted'}`}>{children}</span>
}

export default function AdminAccountsPage({ role }) {
  const isDealer = role === 'dealer'
  const [accounts, setAccounts] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const params = { page, limit: PAGE_SIZE }
        if (search.trim()) params.search = search.trim()
        if (isDealer && status) params.status = status
        const { data } = await apiClient.get(`/admin/${isDealer ? 'dealers' : 'customers'}`, { params })
        if (!current) return
        const result = data.data
        setAccounts(isDealer ? result.dealers || [] : result.customers || [])
        setPagination(result.pagination || { page, pages: 0, total: 0 })
      } catch (requestError) {
        if (current) setError(getApiErrorMessage(requestError, `Could not load ${isDealer ? 'dealers' : 'customers'}.`))
      } finally {
        if (current) setLoading(false)
      }
    }, 250)
    return () => { current = false; window.clearTimeout(timer) }
  }, [isDealer, page, search, status])

  function updateSearch(value) { setSearch(value); setPage(1) }
  function updateStatus(value) { setStatus(value); setPage(1) }

  return <main className="mx-auto max-w-6xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Administration</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">{isDealer ? 'Dealers' : 'Customers'}</h1>
    <p className="mt-1 text-sm text-muted">Registered {isDealer ? 'dealer' : 'customer'} accounts from ScrapConnect.</p>
    <section className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm sm:flex-row">
      <label className="relative flex-1"><span className="sr-only">Search accounts</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={search} onChange={e => updateSearch(e.target.value)} placeholder="Search name or email" maxLength={100} className="w-full rounded-xl border border-border py-3 pl-9 pr-3 text-sm outline-none focus:border-deep-forest"/></label>
      {isDealer && <label className="text-xs text-muted">Verification status<select value={status} onChange={e => updateStatus(e.target.value)} className="mt-1 block w-full rounded-xl border border-border bg-white p-3 text-sm text-ink sm:min-w-48"><option value="">All statuses</option><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></label>}
    </section>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="mt-6 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin"/>Loading accounts…</p> : accounts.length === 0 ? <div className="mt-6 rounded-2xl border border-border bg-white p-8 text-center"><h2 className="font-semibold text-ink">No {isDealer ? 'dealers' : 'customers'} found</h2><p className="mt-2 text-sm text-muted">Try a different search or status filter.</p></div> : <>
      <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="hidden overflow-x-auto md:block"><table className="w-full text-left"><thead className="bg-paper text-[10px] uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">Account</th>{isDealer && <><th className="px-4 py-3">Business and location</th><th className="px-4 py-3">Availability</th><th className="px-4 py-3">Verification</th></>}<th className="px-4 py-3">Account status</th><th className="px-4 py-3">Registered</th></tr></thead><tbody className="divide-y divide-border">{accounts.map(account => <tr key={account._id} className="align-top"><td className="px-4 py-4"><p className="text-sm font-semibold text-ink">{account.name}</p><p className="mt-1 text-xs text-muted">{account.email}</p>{account.phone && <p className="mt-1 text-xs text-muted">{account.phone}</p>}</td>{isDealer && <><td className="px-4 py-4"><p className="text-sm text-ink">{account.businessName || 'Business name not provided'}</p><p className="mt-1 text-xs text-muted">{[account.dealerProfile?.locality, account.dealerProfile?.city].filter(Boolean).join(', ') || 'Location not provided'}</p><p className="mt-1 max-w-64 text-xs text-muted">{account.dealerProfile?.acceptedCategories?.join(', ') || 'No accepted categories set'}</p></td><td className="px-4 py-4"><Status positive={Boolean(account.dealerProfile?.available)}>{account.dealerProfile?.available ? 'Available' : 'Unavailable'}</Status></td><td className="px-4 py-4"><Status positive={account.verificationStatus === 'verified'}>{account.verificationStatus || 'pending'}</Status>{account.verificationReviewedAt && <p className="mt-1 text-[11px] text-muted">Reviewed {new Date(account.verificationReviewedAt).toLocaleDateString()}</p>}</td></>}<td className="px-4 py-4"><Status positive={account.isActive}>{account.isActive ? 'Active' : 'Inactive'}</Status></td><td className="px-4 py-4 text-xs text-muted">{new Date(account.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>
        <div className="divide-y divide-border md:hidden">{accounts.map(account => <article key={account._id} className="space-y-2 p-4"><div><p className="text-sm font-semibold text-ink">{account.name}</p><p className="text-xs text-muted">{account.email}</p>{account.phone && <p className="text-xs text-muted">{account.phone}</p>}</div>{isDealer && <><p className="text-xs text-muted">{account.businessName || 'Business name not provided'} · {[account.dealerProfile?.locality, account.dealerProfile?.city].filter(Boolean).join(', ') || 'Location not provided'}</p><p className="text-xs text-muted">Categories: {account.dealerProfile?.acceptedCategories?.join(', ') || 'Not set'}</p><div className="flex flex-wrap gap-2"><Status positive={Boolean(account.dealerProfile?.available)}>{account.dealerProfile?.available ? 'Available' : 'Unavailable'}</Status><Status positive={account.verificationStatus === 'verified'}>{account.verificationStatus || 'pending'}</Status></div></>}<div className="flex items-center justify-between text-xs text-muted"><Status positive={account.isActive}>{account.isActive ? 'Active' : 'Inactive'}</Status><span>Registered {new Date(account.createdAt).toLocaleDateString()}</span></div></article>)}</div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted"><p>{pagination.total} account{pagination.total === 1 ? '' : 's'} · Page {pagination.page || page} of {Math.max(pagination.pages || 0, 1)}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={page >= (pagination.pages || 1) || loading} onClick={() => setPage(value => value + 1)} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40">Next</button></div></div>
    </>}
  </main>
}
