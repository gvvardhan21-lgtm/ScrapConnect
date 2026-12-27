import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeIndianRupee, CalendarDays, ChartNoAxesCombined, CircleHelp, ClipboardList, Gift, LoaderCircle, RefreshCw, Settings, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

const links = [
  ['Customers', '/admin/customers', Users], ['Dealers', '/admin/dealers', Users],
  ['Dealer verification', '/admin/dealer-verification', ShieldCheck], ['Scrap listings', '/admin/listings', ClipboardList],
  ['Pickups', '/admin/pickups', CalendarDays], ['Transactions', '/admin/transactions', BadgeIndianRupee],
  ['Complaints', '/admin/complaints', CircleHelp], ['Scrap categories', '/admin/categories', Settings], ['Environmental analytics', '/admin/analytics', ChartNoAxesCombined],
  ['Scrap prices', '/admin/scrap-prices', BadgeIndianRupee], ['Reward rules', '/admin/reward-rules', Gift],
]

const format = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(value ?? 0)

export default function AdminOverviewPage() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setSummary(null)
    try {
      const responses = await Promise.all([
        apiClient.get('/admin/customers', { params: { page: 1, limit: 1 } }),
        apiClient.get('/admin/dealers', { params: { page: 1, limit: 1 } }),
        apiClient.get('/admin/dealers', { params: { status: 'pending', page: 1, limit: 1 } }),
        apiClient.get('/admin/listings', { params: { page: 1, limit: 1 } }),
        apiClient.get('/admin/transactions', { params: { page: 1, limit: 1 } }),
        apiClient.get('/admin/complaints', { params: { status: 'open', page: 1, limit: 1 } }),
        apiClient.get('/admin/complaints', { params: { status: 'in_review', page: 1, limit: 1 } }),
        apiClient.get('/admin/analytics/overview'),
      ])
      const total = response => response.data.data.pagination.total
      setSummary({
        customers: total(responses[0]), dealers: total(responses[1]), pendingDealers: total(responses[2]),
        listings: total(responses[3]), transactions: total(responses[4]),
        activeComplaints: total(responses[5]) + total(responses[6]),
        collectedKg: responses[7].data.data.metrics.verifiedScrapCollectedKg,
      })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load the admin overview.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, reload])

  const cards = summary ? [
    ['Registered customers', format(summary.customers), Users, '/admin/customers'],
    ['Registered dealers', format(summary.dealers), Users, '/admin/dealers'],
    ['Pending verification', format(summary.pendingDealers), ShieldCheck, '/admin/dealer-verification'],
    ['Scrap listings', format(summary.listings), ClipboardList, '/admin/listings'],
    ['Completed recorded transactions', format(summary.transactions), BadgeIndianRupee, '/admin/transactions'],
    ['Open or in-review complaints', format(summary.activeComplaints), CircleHelp, '/admin/complaints'],
    ['Verified scrap collected', `${format(summary.collectedKg)} kg`, ChartNoAxesCombined, '/admin/analytics'],
  ] : []

  return <main className="mx-auto max-w-6xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Administration</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">Welcome, {user?.name || 'Admin'}</h1>
    <p className="mt-1 text-sm text-muted">Live platform operations from ScrapConnect records.</p>
    {loading ? <div role="status" className="mt-7 flex items-center gap-2 rounded-2xl border border-border bg-white p-6 text-sm text-muted"><LoaderCircle size={18} className="animate-spin"/>Loading current platform metrics…</div> : error ? <section role="alert" className="mt-7 rounded-2xl border border-rose-100 bg-rose-50 p-5 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setReload(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/>Retry</button></section> : summary && <>
      <section aria-label="Live admin metrics" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([label, value, Icon, to]) => <Link key={label} to={to} className="rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-forest/20 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-deep-forest"><span className="grid h-10 w-10 place-items-center rounded-xl bg-cream text-forest"><Icon size={19}/></span><p className="mt-4 text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-bold text-ink">{value}</p></Link>)}</section>
      <section className="mt-7"><h2 className="text-lg font-bold text-ink">Administration pages</h2><p className="mt-1 text-sm text-muted">Open a live management workspace.</p><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{links.map(([label, to, Icon]) => <Link key={to} to={to} className="flex items-center gap-3 rounded-xl border border-border bg-white p-3 text-sm font-semibold text-ink hover:border-forest/20 hover:text-forest"><Icon size={17}/>{label}</Link>)}</div></section>
      <p className="mt-5 text-xs text-muted">Transaction and collected-weight figures come from recorded transactions. See Environmental analytics for the reporting period and data notes.</p>
    </>}
  </main>
}
