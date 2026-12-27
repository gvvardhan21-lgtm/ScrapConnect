import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, LoaderCircle, MapPin, Package, Pencil, Plus, Recycle, Search, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

function prettyDate(value) {
  return value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value)) : '—'
}

function statusTone(status) {
  return ['active', 'pickup scheduled', 'pickup confirmed', 'dealer assigned', 'collection verified'].includes(status) ? 'green' : ['paused', 'offer accepted'].includes(status) ? 'amber' : ['pickup completed', 'completion details unavailable'].includes(status) ? 'blue' : 'gray'
}

const pickupLabels = { requested: 'Pickup requested', confirmed: 'Pickup confirmed', assigned: 'Dealer assigned', 'pickup scheduled': 'Pickup scheduled', collected: 'Collection verified', completed: 'Pickup completed', cancelled: 'Cancelled' }

function ListingCard({ listing, quotationCount, progress, onDelete, onStatusChange, deleting }) {
  const accepted = progress?.quotation
  const transaction = progress?.transaction
  const pickup = progress?.pickup
  const locked = Boolean(accepted) || ['accepted', 'completed'].includes(listing.status)
  const displayStatus = transaction ? 'Pickup completed' : pickup ? (pickupLabels[pickup.status] || pickup.status) : accepted || listing.status === 'accepted' ? 'Offer accepted' : listing.status === 'completed' ? 'Completion details unavailable' : listing.status
  const dealerName = accepted?.dealer?.businessName || accepted?.dealer?.name || transaction?.dealer?.businessName || transaction?.dealer?.name
  const agreedPricePerKg = accepted?.pricePerKg ?? transaction?.pricePerKg
  return <article className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
    {listing.images?.[0] ? <img src={listing.images[0].url} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover"/> : <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-cream text-forest"><Recycle size={24}/></span>}
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold text-ink">{listing.title}</h2><StatusBadge tone={statusTone(displayStatus.toLowerCase())}>{displayStatus}</StatusBadge></div>
      <p className="mt-1 text-xs text-muted">{listing.category} · {listing.weightKg} kg</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted"><span className="inline-flex items-center gap-1"><MapPin size={13}/>{listing.locality}, {listing.city}</span><span className="inline-flex items-center gap-1"><CalendarDays size={13}/>{prettyDate(listing.createdAt)}</span></div>
      {(accepted || transaction || pickup) && <div className="mt-3 rounded-xl border border-border bg-paper px-3 py-2.5 text-xs">{dealerName && <p className="font-semibold text-ink">{dealerName}</p>}{agreedPricePerKg != null && <p className="mt-1 text-muted">Agreed offer: ₹{Number(agreedPricePerKg).toLocaleString('en-IN')} / kg</p>}{pickup && <p className="mt-1 text-forest">Pickup status: {pickupLabels[pickup.status] || pickup.status}</p>}{transaction && <><p className="mt-1 text-muted">Collected weight: {Number(transaction.actualWeightKg).toLocaleString('en-IN')} kg</p><p className="mt-1 font-semibold text-forest">Final transaction amount: ₹{Number(transaction.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></>}</div>}
    </div>
    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
      {!locked && <select aria-label={`Change status for ${listing.title}`} value={listing.status} onChange={(event) => onStatusChange(listing, event.target.value)} className="rounded-lg border border-border bg-white px-2.5 py-2 text-xs text-muted outline-none focus:border-deep-forest"><option value="active">Active</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option></select>}
      {!locked && <Link to={`/customer/quotations?listingId=${listing._id}`} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${quotationCount == null ? 'pointer-events-none border-border text-muted' : 'border-forest/15 text-forest hover:bg-paper'}`} aria-label={`View ${quotationCount == null ? 'unavailable' : quotationCount} offers for ${listing.title}`}>{quotationCount == null ? 'Offers unavailable' : `${quotationCount} ${quotationCount === 1 ? 'offer' : 'offers'}`}</Link>}
      {!locked && <><Link to={`/customer/listings/${listing._id}/edit`} aria-label={`Edit ${listing.title}`} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-forest transition hover:bg-paper"><Pencil size={14}/> Edit</Link><button type="button" disabled={deleting} onClick={() => onDelete(listing)} aria-label={`Delete ${listing.title}`} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-100 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50">{deleting ? <LoaderCircle size={14} className="animate-spin"/> : <Trash2 size={14}/>} Delete</button></>}
    </div>
  </article>
}

export default function CustomerListingsPage() {
  const [listings, setListings] = useState([])
  const [quotationCounts, setQuotationCounts] = useState({})
  const [listingProgress, setListingProgress] = useState({})
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, pages: 0 })
  const [page, setPage] = useState(1)
  const [listingView, setListingView] = useState('current')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setPage(1)
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [searchInput])

  const loadListings = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const response = await apiClient.get('/scraps', {
        params: { page, limit: pagination.limit, search: search || undefined, listingView },
        signal,
      })
      setListings(response.data.data.listings)
      setPagination(response.data.data.pagination)
      const [pickupResponse, transactionResponse] = await Promise.all([apiClient.get('/pickups/mine', { signal }), apiClient.get('/pickups/transactions', { signal })])
      const pickups = pickupResponse.data.data.pickups || []
      const transactions = transactionResponse.data.data.transactions || []
      const counts = await Promise.all(response.data.data.listings.map(async listing => {
        try {
          const { data } = await apiClient.get(`/quotations/listings/${listing._id}`, { signal })
          const quotations = data.data.quotations || []
          const accepted = quotations.find(quote => quote.status === 'accepted')
          const pickup = pickups.find(item => String(item.listing?._id || item.listing) === String(listing._id))
          const transaction = transactions.find(item => String(item.listing?._id || item.listing) === String(listing._id))
          return [listing._id, { count: quotations.length, quotation: accepted || null, pickup: pickup || null, transaction: transaction || null }]
        } catch (requestError) {
          if (requestError.code === 'ERR_CANCELED') throw requestError
          return [listing._id, { count: null, quotation: null, pickup: null, transaction: null }]
        }
      }))
      const statusById = Object.fromEntries(counts)
      setQuotationCounts(Object.fromEntries(Object.entries(statusById).map(([id, value]) => [id, value.count])))
      setListingProgress(statusById)
    } catch (requestError) {
      if (requestError.code !== 'ERR_CANCELED') {
        setListings([])
        setQuotationCounts({})
        setListingProgress({})
        setError(getApiErrorMessage(requestError, 'Could not load your listings.'))
      }
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [page, pagination.limit, search, listingView])

  useEffect(() => {
    const controller = new AbortController()
    loadListings(controller.signal)
    return () => controller.abort()
  }, [loadListings])

  async function changeStatus(listing, nextStatus) {
    setNotice('')
    setError('')
    try {
      await apiClient.patch(`/scraps/${listing._id}`, { status: nextStatus })
      setNotice(`“${listing.title}” is now ${nextStatus}.`)
      await loadListings()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update listing status.'))
    }
  }

  async function deleteListing(listing) {
    if (!window.confirm(`Delete “${listing.title}”? This cannot be undone.`)) return
    setDeletingId(listing._id)
    setNotice('')
    setError('')
    try {
      await apiClient.delete(`/scraps/${listing._id}`)
      setNotice('Listing deleted.')
      if (listings.length === 1 && page > 1) setPage((current) => current - 1)
      else await loadListings()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not delete this listing.'))
    } finally {
      setDeletingId('')
    }
  }

  return <div>
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.15em] text-deep-forest">Customer workspace</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">My listings</h1><p className="mt-2 text-sm text-muted">Manage your scrap listings and pickup details.</p></div><Button to="/customer/new-listing"><Plus size={17}/> Create a listing</Button></div>

    <section className="mt-7 overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="flex flex-wrap gap-2 border-b border-border px-4 pt-4 sm:px-5 sm:pt-5" role="group" aria-label="Listing history filter">
        <button type="button" aria-pressed={listingView === 'current'} onClick={() => { setListingView('current'); setPage(1) }} className={`rounded-t-lg border-b-2 px-3 py-2 text-sm font-semibold transition ${listingView === 'current' ? 'border-forest text-forest' : 'border-transparent text-muted hover:text-ink'}`}>Current listings</button>
        <button type="button" aria-pressed={listingView === 'completed'} onClick={() => { setListingView('completed'); setPage(1) }} className={`rounded-t-lg border-b-2 px-3 py-2 text-sm font-semibold transition ${listingView === 'completed' ? 'border-forest text-forest' : 'border-transparent text-muted hover:text-ink'}`}>Completed history</button>
      </div>
      <div className="border-b border-border p-4 sm:p-5">
        <label className="relative block">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"/>
          <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} aria-label="Search listings by any detail" placeholder="Search by title, category, weight, location, or status..." className="w-full rounded-xl border border-border bg-white py-3 pl-10 pr-11 text-sm text-ink outline-none transition focus:border-deep-forest focus:ring-2 focus:ring-deep-forest/10"/>
          {searchInput && <button type="button" onClick={() => { setSearchInput(''); setSearch(''); setPage(1) }} aria-label="Clear search" className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-cream hover:text-ink"><X size={16}/></button>}
        </label>
      </div>

      {notice && <p role="status" className="mx-4 mt-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 sm:mx-5">{notice}</p>}
      {error && <p role="alert" className="mx-4 mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700 sm:mx-5">{error}</p>}

      {loading ? <div role="status" aria-label="Loading listings" className="space-y-3 p-4 sm:p-5">{[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-paper"/>)}</div> : error && listings.length === 0 ? <div className="p-8 text-center"><button type="button" onClick={() => loadListings()} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-forest hover:bg-paper">Try again</button></div> : listings.length === 0 ? <EmptyState title={search ? 'No matching listings' : listingView === 'completed' ? 'No completed listings yet' : 'No current listings'} description={search ? 'Try another title, description, category, weight, location, or status.' : listingView === 'completed' ? 'Completed pickup records will appear here for your reference.' : 'Create a listing to share your recyclable materials with nearby dealers.'} action={!search && listingView === 'current' ? <Button to="/customer/new-listing"><Plus size={16}/> Create a listing</Button> : undefined}/> : <div className="divide-y divide-border">{listings.map((listing) => <ListingCard key={listing._id} listing={listing} quotationCount={quotationCounts[listing._id]} progress={listingProgress[listing._id]} onDelete={deleteListing} onStatusChange={changeStatus} deleting={deletingId === listing._id}/>)}</div>}

      {!loading && pagination.pages > 1 && <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5"><p className="text-xs text-muted">Page {pagination.page} of {pagination.pages} · {pagination.total} listings</p><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-border text-forest disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-border text-forest disabled:opacity-40" aria-label="Next page"><ChevronRight size={17}/></button></div></div>}
    </section>
    <p className="mt-4 flex items-center gap-2 text-xs text-muted"><Package size={14}/> Listings and uploaded photos are stored with your customer account.</p>
  </div>
}
