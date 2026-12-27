import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, LoaderCircle, RefreshCw, WalletCards } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

const statusTone = { active: 'blue', accepted: 'green', rejected: 'gray', withdrawn: 'gray', closed: 'gray' }
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0)
const date = value => value ? new Date(value).toLocaleDateString() : 'Not provided'

export default function DealerQuotationsPage() {
  const [quotations, setQuotations] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [retry, setRetry] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setQuotations([])
    try {
      const { data } = await apiClient.get('/quotations/dealer/mine')
      setQuotations(data.data.quotations || [])
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load your quotations.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, retry])

  async function withdraw(quotation) {
    if (!window.confirm(`Withdraw your quotation for “${quotation.listing?.title || 'this listing'}”?`)) return
    setBusyId(quotation._id)
    setError('')
    setNotice('')
    try {
      await apiClient.patch(`/quotations/${quotation._id}/withdraw`)
      setNotice('Quotation withdrawn.')
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not withdraw this quotation.'))
    } finally {
      setBusyId('')
    }
  }

  return <main className="mx-auto max-w-6xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Dealer workspace</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">My quotations</h1>
    <p className="mt-1 text-sm text-muted">Offers you have submitted to customer listings.</p>
    {error && <section role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/>Retry</button></section>}
    {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {loading ? <p role="status" className="mt-6 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin"/>Loading quotations…</p> : quotations.length === 0 ? <div className="mt-6 rounded-2xl border border-border bg-white"><EmptyState title="No quotations submitted" description="Your submitted offers will appear here." action={<Button to="/dealer/listings">Browse available listings</Button>}/></div> : <section className="mt-6 grid gap-4 lg:grid-cols-2">{quotations.map(quotation => {
      const listing = quotation.listing
      return <article key={quotation._id} className="rounded-2xl border border-border bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate font-semibold text-ink">{listing?.title || 'Listing unavailable'}</h2><p className="mt-1 text-xs text-muted">{listing ? `${listing.category} · ${listing.weightKg} kg · ${[listing.locality, listing.city].filter(Boolean).join(', ')}` : 'The original listing is no longer available.'}</p></div><StatusBadge tone={statusTone[quotation.status] || 'gray'}>{quotation.status}</StatusBadge></div><div className="mt-5 grid gap-3 rounded-xl bg-paper p-4 sm:grid-cols-2"><div><p className="text-xs text-muted">Offer per kg</p><p className="mt-1 font-semibold text-forest">{money(quotation.pricePerKg)} / kg</p></div><div><p className="text-xs text-muted">Estimated total</p><p className="mt-1 font-semibold text-forest">{money(quotation.estimatedTotalPrice)}</p></div></div><p className="mt-4 line-clamp-3 text-sm leading-6 text-muted">{quotation.message}</p><p className="mt-3 flex items-center gap-2 text-xs text-muted"><CalendarDays size={14}/>Submitted {date(quotation.createdAt)} · Valid until {date(quotation.validUntil)}</p>{quotation.status === 'active' && <Button type="button" variant="secondary" disabled={Boolean(busyId)} onClick={() => withdraw(quotation)} className="mt-4 !px-4 !py-2.5">{busyId === quotation._id ? <LoaderCircle size={15} className="animate-spin"/> : <WalletCards size={15}/>} Withdraw quotation</Button>}</article>
    })}</section>}
  </main>
}
