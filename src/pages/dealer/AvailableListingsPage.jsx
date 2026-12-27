import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Image as ImageIcon, LoaderCircle, MapPin, Package, RefreshCw, Search, X } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import Button from '../../components/ui/Button.jsx'
import { SCRAP_CATEGORIES } from '../../data/scrapCategories.js'

const categories = SCRAP_CATEGORIES
const initialOffer = { pricePerKg: '', message: '' }
const postedDate = value => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value)) : 'Date unavailable'
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

function ListingDetailsModal({ listing, imageIndex, setImageIndex, onClose, onQuote }) {
  if (!listing) return null
  const images = (listing.images || []).filter(image => image?.url)
  const activeImage = images[imageIndex]

  function showPrevious() { setImageIndex(index => (index - 1 + images.length) % images.length) }
  function showNext() { setImageIndex(index => (index + 1) % images.length) }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-3 sm:p-6" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section role="dialog" aria-modal="true" aria-labelledby="listing-details-title" className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-white/95 px-5 py-4 backdrop-blur sm:px-7"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Customer listing details</p><h2 id="listing-details-title" className="mt-1 text-xl font-bold text-ink sm:text-2xl">{listing.title}</h2></div><button type="button" onClick={onClose} aria-label="Close listing details" className="rounded-xl p-2 text-muted hover:bg-cream hover:text-ink"><X size={20}/></button></header>
      <div className="grid gap-0 lg:grid-cols-[1.12fr_0.88fr]">
        <section aria-label="Listing images" className="bg-paper p-4 sm:p-6">
          {activeImage ? <><div className="relative grid min-h-64 place-items-center overflow-hidden rounded-xl bg-cream sm:min-h-[430px]"><img src={activeImage.url} alt={`${listing.title} image ${imageIndex + 1} of ${images.length}`} className="max-h-[58vh] w-full object-contain"/>{images.length > 1 && <><button type="button" onClick={showPrevious} aria-label="Previous listing image" className="absolute left-3 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink shadow hover:bg-white"><ChevronLeft size={20}/></button><button type="button" onClick={showNext} aria-label="Next listing image" className="absolute right-3 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink shadow hover:bg-white"><ChevronRight size={20}/></button></>}</div>{images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{images.map((image, index) => <button key={image.publicId || image.url} type="button" onClick={() => setImageIndex(index)} aria-label={`Show listing image ${index + 1}`} aria-pressed={imageIndex === index} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white sm:h-20 sm:w-20 ${imageIndex === index ? 'border-forest' : 'border-transparent'}`}><img src={image.url} alt="" className="h-full w-full object-contain"/></button>)}</div>}{images.length > 1 && <p className="mt-2 text-center text-xs text-muted">Image {imageIndex + 1} of {images.length}</p>}</> : <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-border bg-white px-5 text-center sm:min-h-[430px]"><div><ImageIcon size={28} className="mx-auto text-muted"/><p className="mt-3 text-sm font-medium text-muted">No images uploaded for this listing.</p></div></div>}
        </section>
        <section className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-forest">{listing.category}</span><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold capitalize text-emerald-800">{listing.status || 'Active'}</span></div>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 rounded-xl bg-paper p-4"><div><dt className="text-xs text-muted">Approximate weight</dt><dd className="mt-1 font-semibold text-ink">{listing.weightKg} kg</dd></div><div><dt className="text-xs text-muted">Posted</dt><dd className="mt-1 font-semibold text-ink">{postedDate(listing.createdAt)}</dd></div><div className="col-span-2"><dt className="flex items-center gap-1 text-xs text-muted"><MapPin size={13}/> Pickup locality</dt><dd className="mt-1 font-semibold text-ink">{[listing.locality, listing.city].filter(Boolean).join(', ') || 'Not provided'}</dd></div><div className="col-span-2"><dt className="text-xs text-muted">Customer</dt><dd className="mt-1 font-semibold text-ink">{listing.customer?.name || 'Customer name unavailable'}</dd></div></dl>
          <section className="mt-6"><h3 className="flex items-center gap-2 text-sm font-bold text-ink"><Package size={16} className="text-deep-forest"/>Full description</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-muted">{listing.description || 'No description provided.'}</p></section>
          <p className="mt-5 flex items-center gap-2 text-xs text-muted"><CalendarDays size={14}/> Listing is currently available for dealer quotations.</p>
          <Button type="button" onClick={() => onQuote(listing)} className="mt-6 w-full justify-center">Submit quotation</Button>
        </section>
      </div>
    </section>
  </div>
}

function QuotationModal({ listing, offer, setOffer, submitting, error, onClose, onSubmit }) {
  if (!listing) return null
  const price = Number(offer.pricePerKg)
  const weight = Number(listing.weightKg)
  const totalAmount = price * weight
  const maxPricePerKg = Number.isFinite(weight) && weight > 0 ? Math.min(1_000_000, 1_000_000_000 / weight) : 1_000_000
  const validPrice = Number.isFinite(price) && price > 0 && price <= maxPricePerKg && Number.isFinite(totalAmount)
  return <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink/50 p-3 sm:p-4" role="presentation" onMouseDown={event => event.target === event.currentTarget && !submitting && onClose()}><form onSubmit={onSubmit} aria-labelledby="quotation-form-title" className="my-auto w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl sm:p-6"><div><p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Quick quotation</p><h2 id="quotation-form-title" className="mt-1 text-lg font-bold text-ink">Quote for {listing.title}</h2></div><div className="rounded-xl bg-paper px-4 py-3"><p className="text-xs text-muted">Recorded listing weight</p><p className="mt-1 text-lg font-semibold text-forest">{listing.weightKg} kg</p></div><label className="block text-sm font-medium text-ink">Price per kg (₹)<input required min="0.01" max={maxPricePerKg} step="0.01" type="number" inputMode="decimal" value={offer.pricePerKg} onChange={event => setOffer(value => ({ ...value, pricePerKg: event.target.value }))} className="mt-1 w-full rounded-xl border border-border p-3 outline-none focus:border-deep-forest"/></label><div aria-live="polite" className="rounded-xl border border-cream px-4 py-3"><p className="text-xs text-muted">Indicative total · {listing.weightKg} kg × {offer.pricePerKg || '0'} / kg</p><p className="mt-1 text-xl font-bold text-forest">{inr.format(Number.isFinite(totalAmount) && price > 0 ? totalAmount : 0)}</p></div><details className="group rounded-xl border border-border"><summary className="cursor-pointer list-none px-3 py-3 text-sm font-semibold text-forest after:float-right after:content-['+'] group-open:after:content-['−']">Add a note (optional)</summary><div className="px-3 pb-3"><textarea aria-label="Optional quotation note" minLength={3} maxLength={1000} value={offer.message} onChange={event => setOffer(value => ({ ...value, message: event.target.value }))} placeholder="Add a short note for the customer" className="min-h-20 w-full rounded-lg border border-border p-3 text-sm outline-none focus:border-deep-forest"/></div></details><p className="text-xs text-muted">The total is indicative and uses the listing’s recorded weight. The quotation will be valid for 7 days.</p>{!validPrice && offer.pricePerKg && <p role="alert" className="text-xs text-rose-700">Enter a positive price within the allowed quotation range.</p>}{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>Cancel</Button><Button type="submit" disabled={submitting || !validPrice}>{submitting ? <><LoaderCircle size={15} className="animate-spin"/> Sending…</> : 'Send quotation'}</Button></div></form></div>
}

export default function AvailableListingsPage() {
  const [listings, setListings] = useState([])
  const [filters, setFilters] = useState({ category: '', city: '', locality: '', search: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [details, setDetails] = useState(null)
  const [imageIndex, setImageIndex] = useState(0)
  const [quote, setQuote] = useState(null)
  const [offer, setOffer] = useState(initialOffer)
  const [submitting, setSubmitting] = useState(false)
  const [quoteError, setQuoteError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { page: 1, limit: 50 }
      for (const [key, value] of Object.entries(filters)) if (typeof value === 'string' && value.trim()) params[key] = value.trim()
      const { data } = await apiClient.get('/quotations/marketplace', { params })
      setListings(data.data.listings || [])
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load available listings.'))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => { load() }, [load, reload])

  function openDetails(listing) {
    setDetails(listing)
    setImageIndex(0)
    setNotice('')
  }

  function openQuotation(listing) {
    setDetails(null)
    setQuote(listing)
    setOffer(initialOffer)
    setQuoteError('')
    setNotice('')
  }

  async function submit(event) {
    event.preventDefault()
    if (!quote) return
    const pricePerKg = Number(offer.pricePerKg)
    const totalAmount = pricePerKg * Number(quote.weightKg)
    if (!Number.isFinite(pricePerKg) || pricePerKg <= 0 || pricePerKg > 1_000_000 || !Number.isFinite(totalAmount) || totalAmount > 1_000_000_000) return
    setSubmitting(true)
    setQuoteError('')
    setNotice('')
    try {
      await apiClient.post(`/quotations/listings/${quote._id}`, {
        pricePerKg,
        message: offer.message.trim() || `Quotation for ${quote.title}.`,
        validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      })
      setNotice(`Quotation submitted for “${quote.title}”.`)
      setQuote(null)
      setOffer(initialOffer)
    } catch (requestError) {
      setQuoteError(getApiErrorMessage(requestError, 'Could not submit quotation.'))
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="mx-auto max-w-6xl">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Dealer marketplace</p><h1 className="mt-2 text-2xl font-bold text-ink">Available scrap listings</h1><p className="mt-1 text-sm text-muted">Customer listings currently open for quotations.</p></div><Button variant="secondary" onClick={() => setReload(value => value + 1)} disabled={loading}><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/> Refresh listings</Button></div>
    <section className="mt-5 grid gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"><label className="text-xs text-muted">Category<select value={filters.category} onChange={event => setFilters(value => ({ ...value, category: event.target.value }))} className="mt-1 w-full rounded-lg border p-2 text-sm"><option value="">All categories</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>{['city', 'locality', 'search'].map(key => <label key={key} className="text-xs capitalize text-muted">{key}<div className="mt-1 flex items-center rounded-lg border px-2">{key === 'search' && <Search size={14}/>}<input value={filters[key]} onChange={event => setFilters(value => ({ ...value, [key]: event.target.value }))} placeholder={key === 'search' ? 'Title or description' : ''} className="w-full p-2 text-sm outline-none"/></div></label>)}</section>
    {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {error && <section role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"><p>{error}</p><button type="button" onClick={() => setReload(value => value + 1)} className="mt-2 inline-flex items-center gap-2 font-semibold"><RefreshCw size={14}/> Retry</button></section>}
    {loading ? <div role="status" className="mt-6 flex items-center gap-2 text-sm text-muted"><LoaderCircle className="animate-spin" size={16}/> Loading customer listings…</div> : listings.length === 0 ? <div className="mt-6 rounded-2xl border border-border bg-white p-8 text-center"><h2 className="font-semibold text-ink">No eligible listings right now</h2><p className="mt-2 text-sm text-muted">Active customer listings that match your filters will appear here.</p></div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{listings.map(listing => <article key={listing._id} className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm">{listing.images?.[0]?.url ? <img src={listing.images[0].url} alt={`${listing.title} preview`} className="h-44 w-full shrink-0 object-cover"/> : <div className="grid h-44 shrink-0 place-items-center bg-paper text-forest"><ImageIcon aria-hidden="true"/></div>}<div className="flex flex-1 flex-col p-4"><div className="flex justify-between gap-3"><h2 className="font-semibold text-ink">{listing.title}</h2><span className="h-fit rounded-full bg-cream px-2 py-1 text-xs text-forest">{listing.category}</span></div><p className="mt-2 text-sm text-muted">{listing.weightKg} kg · {listing.locality}, {listing.city}</p><p className="mt-1 text-xs text-muted">Posted {postedDate(listing.createdAt)} · {listing.customer?.name || 'Customer'}</p>{listing.description && <p className="mt-3 line-clamp-3 text-sm text-muted">{listing.description}</p>}<div className="mt-auto grid gap-2 pt-4 sm:grid-cols-2"><Button variant="secondary" className="w-full justify-center" onClick={() => openDetails(listing)}>View details</Button><Button className="w-full justify-center" onClick={() => openQuotation(listing)}>Submit quotation</Button></div></div></article>)}</div>}
    <ListingDetailsModal listing={details} imageIndex={imageIndex} setImageIndex={setImageIndex} onClose={() => setDetails(null)} onQuote={openQuotation}/>
    <QuotationModal listing={quote} offer={offer} setOffer={setOffer} submitting={submitting} error={quoteError} onClose={() => setQuote(null)} onSubmit={submit}/>
  </main>
}
