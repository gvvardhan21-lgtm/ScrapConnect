import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, BadgeIndianRupee, CalendarDays, Leaf, LoaderCircle, Plus, Recycle, RefreshCw, Truck, WalletCards } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import StatCard from '../../components/ui/StatCard.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import DealerRecommendations from './DealerRecommendations.jsx'
import ScrapPriceEstimator from './ScrapPriceEstimator.jsx'

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const dateTime = value => value ? new Date(value).toLocaleString() : 'Not scheduled'
const date = value => value ? new Date(value).toLocaleDateString() : 'Date unavailable'

async function getAllListings() {
  const first = await apiClient.get('/scraps', { params: { page: 1, limit: 50 } })
  const pages = first.data.data.pagination?.pages || 1
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => apiClient.get('/scraps', { params: { page: index + 2, limit: 50 } })))
  return [first, ...rest].flatMap(response => response.data.data.listings || [])
}

export default function CustomerOverview() {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setOverview(null)
    try {
      const [listings, pickupResponse, transactionResponse, rewardResponse] = await Promise.all([
        getAllListings(), apiClient.get('/pickups/mine'), apiClient.get('/pickups/transactions'), apiClient.get('/smart/rewards/me'),
      ])
      const quoteGroups = await Promise.all(listings.map(async listing => {
        const { data } = await apiClient.get(`/quotations/listings/${listing._id}`)
        return data.data.quotations || []
      }))
      const now = Date.now()
      const activeOffers = quoteGroups.flat().filter(quote => quote.status === 'active' && new Date(quote.validUntil).getTime() > now)
      const pickups = pickupResponse.data.data.pickups || []
      const transactions = transactionResponse.data.data.transactions || []
      const futurePickups = pickups.filter(pickup => ['requested', 'confirmed', 'assigned', 'pickup scheduled'].includes(pickup.status) && new Date(pickup.scheduledFor).getTime() >= now).sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor))
      setOverview({
        listings,
        activeListings: listings.filter(listing => listing.status === 'active').length,
        activeOffers,
        completedTransactions: transactions,
        rewards: rewardResponse.data.data,
        nextPickup: futurePickups[0] || null,
        collectedKg: transactions.reduce((total, transaction) => total + (Number(transaction.actualWeightKg) || 0), 0),
      })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load your recycling overview.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, retry])

  const recentListings = overview?.listings.slice(0, 3) || []
  const upcoming = overview?.nextPickup

  return <div>
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><p className="text-sm text-muted">{new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Good day, {(user?.name || 'there').split(' ')[0]} <span aria-hidden="true">👋</span></h1><p className="mt-2 text-sm text-muted">Here’s the current activity in your recycling workspace.</p></div><Button to="/customer/new-listing"><Plus size={17}/> Create a listing</Button></div>
    {loading ? <div role="status" className="mt-7 flex items-center gap-2 rounded-2xl border border-border bg-white p-6 text-sm text-muted"><LoaderCircle size={18} className="animate-spin"/>Loading your account activity…</div> : error ? <section role="alert" className="mt-7 rounded-2xl border border-rose-100 bg-rose-50 p-5 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/>Retry</button></section> : overview && <>
      <section aria-label="Your recycling summary" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Active listings" value={number.format(overview.activeListings)} note={`${number.format(overview.listings.length)} total listings`} icon={Recycle}/><StatCard label="Offers to review" value={number.format(overview.activeOffers.length)} note="Active dealer quotations" icon={BadgeIndianRupee} tone="blue"/><StatCard label="Recorded transactions" value={number.format(overview.completedTransactions.length)} note="Completed collection records" icon={Truck} tone="orange"/><StatCard label="Reward points" value={number.format(overview.rewards.totalPoints || 0)} note="Awarded after verified completion" icon={WalletCards} tone="lime"/></section>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-ink">Your recent listings</h2><p className="mt-1 text-xs text-muted">Current listings and their status</p></div><Link to="/customer/listings" className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:text-deep-forest">View all <ArrowRight size={14}/></Link></div>
          {recentListings.length ? <div className="mt-5 divide-y divide-border">{recentListings.map(listing => <article key={listing._id} className="flex items-center gap-3 py-4 first:pt-1"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cream text-forest"><Recycle size={19}/></span><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold text-ink">{listing.title}</h3><p className="mt-1 text-xs text-muted">{listing.category} · {number.format(listing.weightKg)} kg · Listed {date(listing.createdAt)}</p></div><StatusBadge tone={listing.status === 'active' ? 'green' : listing.status === 'completed' ? 'blue' : 'gray'}>{listing.status}</StatusBadge></article>)}</div> : <p className="mt-5 rounded-xl bg-paper p-4 text-sm text-muted">You have not created a listing yet.</p>}
        </section>
        <section className="rounded-2xl bg-forest p-6 text-white"><div className="flex items-start justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-champagne">Collection record</p><h2 className="mt-3 text-xl font-bold">Verified scrap collected</h2></div><span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-champagne"><Leaf size={22}/></span></div><p className="mt-5 text-2xl font-bold">{number.format(overview.collectedKg)} kg</p><p className="mt-2 text-xs leading-5 text-white/70">Based on recorded transactions for your account. This does not confirm downstream recycling or material recovery.</p><Link to="/customer/rewards" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-champagne hover:text-white">View rewards and history <ArrowRight size={15}/></Link></section>
      </div>
      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-ink">Coming up</h2><p className="mt-1 text-xs text-muted">Your next scheduled collection</p></div><CalendarDays size={19} className="text-muted"/></div>{upcoming ? <div className="mt-5 flex flex-col gap-4 rounded-xl bg-paper p-4 sm:flex-row sm:items-center"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-forest shadow-sm"><Truck size={21}/></div><div className="flex-1"><p className="text-sm font-semibold text-ink">{upcoming.listing?.title || 'Scrap pickup'}</p><p className="mt-1 text-xs text-muted">{upcoming.dealer?.businessName || upcoming.dealer?.name || 'Dealer'} · {dateTime(upcoming.scheduledFor)}</p></div><StatusBadge tone="blue">{upcoming.status}</StatusBadge></div> : <p className="mt-5 rounded-xl bg-paper p-4 text-sm text-muted">No future pickup is scheduled.</p>}<Button to="/customer/pickups" variant="secondary" className="mt-4 !px-4 !py-2.5">View pickup details <ArrowRight size={15}/></Button></section>
    </>}
    <DealerRecommendations />
    <ScrapPriceEstimator />
    <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-cream font-bold text-forest">{(user?.name || 'SC').split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</div><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wider text-muted">Profile summary</p><p className="mt-1 truncate text-sm font-semibold text-ink">{user?.name || 'Customer'}</p><p className="mt-1 truncate text-xs text-muted">{user?.email}</p></div><Button to="/customer/profile" variant="secondary" className="!px-4 !py-2.5">View profile <ArrowRight size={15}/></Button></div></section>
  </div>
}
