import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, CircleHelp, Clock3, LoaderCircle, MapPin, RefreshCw, Search, Star, X } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0)
const statusTone = { Pending: 'amber', Accepted: 'green', Rejected: 'gray', Closed: 'gray', Withdrawn: 'gray', Expired: 'gray' }
const displayStatus = quote => quote.status === 'active' && new Date(quote.validUntil).getTime() <= Date.now() ? 'Expired' : ({ active: 'Pending', accepted: 'Accepted', rejected: 'Rejected', closed: 'Closed', withdrawn: 'Withdrawn' }[quote.status] || 'Pending')
const dealerName = dealer => dealer?.businessName || dealer?.name || 'Dealer'
const initials = name => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'D'
const date = value => value ? new Date(value).toLocaleDateString() : 'Not provided'

function QuotationSkeleton() {
  return <div role="status" aria-label="Loading quotations" className="mt-6 grid gap-4 lg:grid-cols-2">{[1, 2].map(item => <div key={item} className="animate-pulse rounded-2xl border border-border bg-white p-5"><div className="h-12 w-2/3 rounded bg-cream"/><div className="mt-5 h-20 rounded-xl bg-cream"/><div className="mt-5 h-10 rounded bg-cream"/></div>)}</div>
}

function DetailDialog({ quote, onClose }) {
  if (!quote) return null
  const dealer = quote.dealer || {}
  return <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}><section role="dialog" aria-modal="true" aria-labelledby="quote-detail-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"><div className="flex justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-cream text-sm font-bold text-forest">{initials(dealerName(dealer))}</span><div><h2 id="quote-detail-title" className="font-bold text-ink">{dealerName(dealer)}</h2><p className="mt-1 flex items-center gap-1 text-xs text-muted"><Star size={13} className="text-muted"/>Dealer ratings are not available</p></div></div><button type="button" onClick={onClose} aria-label="Close details" className="h-fit rounded-lg p-2 text-muted hover:bg-cream"><X size={18}/></button></div><div className="mt-5 rounded-xl bg-paper p-4"><p className="text-xs font-semibold text-muted">Dealer message</p><p className="mt-2 text-sm leading-6 text-ink">{quote.message || 'No message provided.'}</p></div><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted">Offered amount</dt><dd className="mt-1 font-semibold text-forest">{money(quote.estimatedTotalPrice)}</dd></div><div><dt className="text-xs text-muted">Price per kg</dt><dd className="mt-1 font-medium text-ink">{money(quote.pricePerKg)} / kg</dd></div><div><dt className="text-xs text-muted">Offer valid until</dt><dd className="mt-1 font-medium text-ink">{date(quote.validUntil)}</dd></div><div><dt className="text-xs text-muted">Submitted</dt><dd className="mt-1 font-medium text-ink">{date(quote.createdAt)}</dd></div><div><dt className="text-xs text-muted">Pickup availability</dt><dd className="mt-1 font-medium text-ink">Not included in this quotation</dd></div><div><dt className="text-xs text-muted">Offer status</dt><dd className="mt-1"><StatusBadge tone={statusTone[displayStatus(quote)]}>{displayStatus(quote)}</StatusBadge></dd></div></dl><Button className="mt-6 w-full" variant="secondary" onClick={onClose}>Close details</Button></section></div>
}

function OfferCard({ quote, onView, onAccept, onReject, acceptedExists, busy }) {
  const status = displayStatus(quote)
  const canRespond = status === 'Pending' && !acceptedExists
  const dealer = quote.dealer || {}
  return <article className={`rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md ${status === 'Accepted' ? 'border-emerald-200 ring-1 ring-emerald-100' : 'border-border'}`}>
    <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-cream text-sm font-bold text-forest">{initials(dealerName(dealer))}</span><div className="min-w-0"><h3 className="truncate font-semibold text-ink">{dealerName(dealer)}</h3><p className="mt-1 flex items-center gap-1 text-xs text-muted"><Star size={13} className="text-muted"/>Rating unavailable</p></div></div><StatusBadge tone={statusTone[status]}>{status}</StatusBadge></div>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-paper p-4"><div><p className="text-[11px] font-medium text-muted">Offered amount</p><p className="mt-1 text-2xl font-bold tracking-tight text-forest">{money(quote.estimatedTotalPrice)}</p></div><p className="text-xs text-muted">{money(quote.pricePerKg)} / kg</p></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="flex items-start gap-2 text-xs text-muted"><Clock3 size={15} className="mt-0.5 shrink-0 text-deep-forest"/><span><strong className="font-semibold text-ink">Offer validity</strong><br/>Until {date(quote.validUntil)}</span></div><div className="flex items-start gap-2 text-xs text-muted"><CalendarDays size={15} className="mt-0.5 shrink-0 text-deep-forest"/><span><strong className="font-semibold text-ink">Pickup availability</strong><br/>Not specified</span></div></div>
    <p className="mt-4 line-clamp-2 text-xs leading-5 text-muted">“{quote.message || 'No message provided.'}”</p><p className="mt-2 text-[10px] text-muted">Submitted {date(quote.createdAt)}</p>
    <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4"><Button variant="secondary" className="!px-3 !py-2.5 text-xs" onClick={() => onView(quote)}>View details</Button>{canRespond && <><Button disabled={busy} className="!px-3 !py-2.5 text-xs" onClick={() => onAccept(quote)}><Check size={14}/> Accept offer</Button><button type="button" disabled={busy} onClick={() => onReject(quote)} className="rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">Reject</button></>}{status === 'Accepted' && <Button to="/customer/pickups" className="!px-3 !py-2.5 text-xs"><CalendarDays size={14}/> Schedule pickup</Button>}</div>
  </article>
}

export default function DealerQuotationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedListingId = searchParams.get('listingId')
  const [listings, setListings] = useState([])
  const [quotes, setQuotes] = useState([])
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('recommended')
  const [status, setStatus] = useState('All statuses')
  const [details, setDetails] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [reload, setReload] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setListings([])
    setQuotes([])
    try {
      const first = await apiClient.get('/scraps', { params: { page: 1, limit: 50 } })
      const pageCount = first.data.data.pagination?.pages || 1
      const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => apiClient.get('/scraps', { params: { page: index + 2, limit: 50 } })))
      const ownedListings = [first, ...rest].flatMap(response => response.data.data.listings || [])
      const results = await Promise.all(ownedListings.map(async listing => {
        const response = await apiClient.get(`/quotations/listings/${listing._id}`)
        return { listing: response.data.data.listing || listing, quotations: response.data.data.quotations || [] }
      }))
      setListings(results.map(result => result.listing))
      setQuotes(results.flatMap(({ listing, quotations }) => quotations.map(quote => ({ ...quote, listing, listingId: listing._id }))))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load quotations for your listings.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, reload])
  useEffect(() => { if (!toast) return undefined; const timer = window.setTimeout(() => setToast(''), 3200); return () => window.clearTimeout(timer) }, [toast])

  const selectedListing = listings.find(listing => String(listing._id) === requestedListingId)
  const visibleQuotes = useMemo(() => {
    let filtered = quotes.filter(quote => !requestedListingId || quote.listingId === requestedListingId)
    filtered = filtered.filter(quote => dealerName(quote.dealer).toLowerCase().includes(search.trim().toLowerCase()))
    if (status !== 'All statuses') filtered = filtered.filter(quote => displayStatus(quote) === status)
    if (sort === 'highest') filtered = [...filtered].sort((a, b) => b.estimatedTotalPrice - a.estimatedTotalPrice)
    if (sort === 'lowest') filtered = [...filtered].sort((a, b) => a.estimatedTotalPrice - b.estimatedTotalPrice)
    return filtered
  }, [quotes, requestedListingId, search, status, sort])

  const displayedGroups = requestedListingId
    ? selectedListing ? [[selectedListing, visibleQuotes]] : []
    : listings.map(listing => [listing, visibleQuotes.filter(quote => quote.listingId === String(listing._id))]).filter(([, items]) => items.length)
  const originalQuoteCount = requestedListingId ? quotes.filter(quote => quote.listingId === requestedListingId).length : quotes.length
  const acceptedExists = quote => quotes.some(item => item.listingId === quote.listingId && displayStatus(item) === 'Accepted')

  async function decide(quote, decision) {
    setBusyId(quote._id)
    setError('')
    setToast('')
    try {
      await apiClient.patch(`/quotations/${quote._id}/${decision}`)
      setConfirm(null)
      setToast(decision === 'accept' ? `${dealerName(quote.dealer)}’s offer accepted. You can now schedule pickup.` : `${dealerName(quote.dealer)}’s offer was rejected.`)
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, `Could not ${decision} this quotation.`))
    } finally {
      setBusyId('')
    }
  }

  return <div>
    {toast && <div role="status" className="fixed right-4 top-20 z-40 flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-200 bg-white p-4 shadow-xl"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check size={16}/></span><p className="flex-1 text-sm font-medium text-ink">{toast}</p><button type="button" aria-label="Dismiss notification" onClick={() => setToast('')} className="text-muted"><X size={16}/></button></div>}
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.15em] text-deep-forest">Customer workspace</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Dealer quotations</h1><p className="mt-2 text-sm text-muted">Compare offers from dealers who responded to your listings.</p></div><span className="w-fit rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-forest">{originalQuoteCount} {originalQuoteCount === 1 ? 'quotation' : 'quotations'}</span></div>
    {requestedListingId && selectedListing && <section className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-border bg-white p-5 shadow-sm sm:flex-row sm:items-center"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-deep-forest">Selected listing</p><h2 className="mt-1 text-lg font-bold text-ink">{selectedListing.title}</h2><p className="mt-1 text-xs text-muted">{selectedListing._id} · {selectedListing.category} · {selectedListing.weightKg} kg</p></div><select aria-label="Choose listing" value={selectedListing._id} onChange={event => setSearchParams(event.target.value ? { listingId: event.target.value } : {})} className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-deep-forest"><option value="">All listings</option>{listings.map(listing => <option key={listing._id} value={listing._id}>{listing.title}</option>)}</select></section>}
    {!requestedListingId && <div className="mt-6 rounded-2xl border border-border bg-cream p-4 text-sm text-ink"><div className="flex items-start gap-2"><CircleHelp size={17} className="mt-0.5 shrink-0 text-forest"/><p>Showing quotations grouped by your listings. Select an offer count from My listings to focus on one listing.</p></div></div>}
    {error && <section role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setReload(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/>Retry</button></section>}
    {!loading && !error && listings.length > 1 && <section className="mt-6 rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5"><div className="grid gap-3 md:grid-cols-[1fr_200px_190px]"><label className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search dealers…" aria-label="Search dealers" className="w-full rounded-xl border border-border py-2.5 pl-9 pr-3 text-sm outline-none focus:border-deep-forest"/></label><label className="flex items-center gap-2 rounded-xl border border-border px-3"><select aria-label="Sort quotations" value={sort} onChange={event => setSort(event.target.value)} className="w-full bg-transparent py-2.5 text-sm text-ink"><option value="recommended">Newest first</option><option value="highest">Highest price</option><option value="lowest">Lowest price</option></select></label><label className="flex items-center gap-2 rounded-xl border border-border px-3"><select aria-label="Filter quotation status" value={status} onChange={event => setStatus(event.target.value)} className="w-full bg-transparent py-2.5 text-sm text-ink"><option>All statuses</option><option>Pending</option><option>Accepted</option><option>Rejected</option><option>Closed</option><option>Withdrawn</option><option>Expired</option></select></label></div></section>}
    {loading ? <QuotationSkeleton/> : requestedListingId && !selectedListing ? <div className="mt-6 rounded-2xl border border-border bg-white"><EmptyState title="Listing not found" description="This listing is not available in your account."/></div> : displayedGroups.length === 0 ? <div className="mt-6 rounded-2xl border border-border bg-white">{originalQuoteCount === 0 ? <EmptyState title="No quotations received yet" description="When dealers respond to your scrap listings, their offers will appear here."/> : <EmptyState title="No quotations match" description="Try a different dealer name or status filter."/>}</div> : <div className="mt-7 space-y-8">{displayedGroups.map(([listing, listingQuotes]) => <section key={listing._id}><div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-lg font-bold text-ink">{listing.title}</h2><p className="mt-1 text-xs text-muted">{listing._id} · {listing.category} · {listing.weightKg} kg</p></div><p className="text-xs font-medium text-muted">{listingQuotes.length} {listingQuotes.length === 1 ? 'offer' : 'offers'}</p></div><div className="grid gap-4 lg:grid-cols-2">{listingQuotes.map(quote => <OfferCard key={quote._id} quote={quote} acceptedExists={acceptedExists(quote)} busy={busyId === quote._id} onView={setDetails} onAccept={setConfirm} onReject={item => decide(item, 'reject')}/>)}</div></section>)}</div>}
    <p className="mt-6 flex items-center gap-2 text-xs text-muted"><MapPin size={14}/> Dealer ratings and pickup availability are not currently recorded by the quotation API.</p>
    <DetailDialog quote={details} onClose={() => setDetails(null)}/>
    {confirm && <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4"><section role="alertdialog" aria-modal="true" aria-labelledby="accept-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"><span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Check size={20}/></span><h2 id="accept-title" className="mt-4 text-lg font-bold text-ink">Accept {dealerName(confirm.dealer)}’s offer?</h2><p className="mt-2 text-sm leading-6 text-muted">This will accept the {money(confirm.estimatedTotalPrice)} offer and close other active offers for this listing.</p><div className="mt-6 flex justify-end gap-2"><Button variant="secondary" disabled={Boolean(busyId)} onClick={() => setConfirm(null)}>Cancel</Button><Button disabled={Boolean(busyId)} onClick={() => decide(confirm, 'accept')}>{busyId ? <LoaderCircle size={16} className="animate-spin"/> : 'Accept offer'}</Button></div></section></div>}
  </div>
}
