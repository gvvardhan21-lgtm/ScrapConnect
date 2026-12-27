import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, ClipboardList, LoaderCircle, RefreshCw, ShieldCheck, WalletCards } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import apiClient, { getApiErrorMessage } from '../api/apiClient.js'

const openPickupStatuses = new Set(['requested', 'confirmed', 'assigned', 'pickup scheduled'])
const formatCount = value => value == null ? 'Unavailable' : new Intl.NumberFormat('en-IN').format(value)

export default function RoleDashboardPage({ role }) {
  const { user } = useAuth()
  const [summary, setSummary] = useState({ listings: null, quotations: null, pickups: null })
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState([])
  const [retry, setRetry] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setSummary({ listings: null, quotations: null, pickups: null })
    setErrors([])
    const results = await Promise.allSettled([
      apiClient.get('/quotations/marketplace', { params: { page: 1, limit: 1 } }),
      apiClient.get('/quotations/dealer/mine'),
      apiClient.get('/pickups/mine'),
    ])
    const next = { listings: null, quotations: null, pickups: null }
    const nextErrors = []
    const [listingResult, quotationResult, pickupResult] = results

    if (listingResult.status === 'fulfilled') {
      next.listings = listingResult.value.data?.data?.pagination?.total ?? listingResult.value.data?.data?.listings?.length ?? null
    } else nextErrors.push(getApiErrorMessage(listingResult.reason, 'Available listing count is unavailable.'))

    if (quotationResult.status === 'fulfilled') {
      next.quotations = quotationResult.value.data?.data?.quotations?.length ?? 0
    } else nextErrors.push(getApiErrorMessage(quotationResult.reason, 'Quotation count is unavailable.'))

    if (pickupResult.status === 'fulfilled') {
      const pickups = pickupResult.value.data?.data?.pickups || []
      next.pickups = pickups.filter(pickup => openPickupStatuses.has(pickup.status)).length
    } else nextErrors.push(getApiErrorMessage(pickupResult.reason, 'Open pickup count is unavailable.'))

    setSummary(next)
    setErrors(nextErrors)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load, retry])

  const cards = [
    { label: 'Available listings', value: summary.listings, href: '/dealer/listings', icon: ClipboardList },
    { label: 'Quotations submitted', value: summary.quotations, href: '/dealer/quotations', icon: WalletCards },
    { label: 'Open pickups', value: summary.pickups, href: '/dealer/pickups', icon: CalendarDays },
  ]

  return <main className="mx-auto max-w-6xl">
    <p className="text-xs font-bold uppercase tracking-[.15em] text-deep-forest">Dealer workspace</p>
    <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Welcome, {user?.name || user?.businessName || 'dealer'}</h1>
    <p className="mt-2 text-sm text-muted">Your marketplace activity from current account records.</p>
    {errors.length > 0 && <section role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p>Some dashboard totals could not be loaded. Unavailable values are left blank.</p><ul className="mt-2 list-inside list-disc text-xs">{errors.map((message, index) => <li key={`${message}-${index}`}>{message}</li>)}</ul><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold"><RefreshCw size={14}/>Retry</button></section>}
    <section aria-label="Dealer activity summary" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map(({ label, value, href, icon: Icon }) => <Link key={label} to={href} className="rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest"><div className="flex items-center justify-between"><p className="text-sm text-muted">{label}</p><span className="grid h-10 w-10 place-items-center rounded-xl bg-cream text-forest"><Icon size={19}/></span></div><p className="mt-4 text-2xl font-bold text-ink">{loading ? <LoaderCircle size={20} className="animate-spin"/> : formatCount(value)}</p><p className="mt-2 text-xs font-semibold text-forest">Open workspace →</p></Link>)}
    </section>
    <section className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-white p-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-cream text-forest"><ShieldCheck size={19}/></span><div><h2 className="text-sm font-semibold text-ink">Dealer verification</h2><p className="mt-1 text-xs capitalize text-muted">{user?.verificationStatus || 'Status unavailable'}</p></div></div><Link to="/dealer/profile" className="text-sm font-semibold text-forest hover:text-deep-forest">Manage dealer profile →</Link></section>
  </main>
}
