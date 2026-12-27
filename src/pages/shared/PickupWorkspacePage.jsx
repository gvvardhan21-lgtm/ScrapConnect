import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, X } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import Button from '../../components/ui/Button.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'

const dealerNext = { requested: 'confirmed', confirmed: 'assigned', assigned: 'pickup scheduled', 'pickup scheduled': 'collected', collected: 'completed' }
const tone = (status) => ['completed','collected'].includes(status) ? 'green' : status === 'cancelled' ? 'gray' : 'blue'

function PickupDateTimePicker({ quote, busy, onSchedule }) {
  const today = new Date()
  const [viewMonth, setViewMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState('')
  const [hour, setHour] = useState('10')
  const [minute, setMinute] = useState('00')
  const [period, setPeriod] = useState('AM')
  const year = viewMonth.getFullYear()
  const month = viewMonth.getMonth()
  const firstWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const calendarCells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)]
  while (calendarCells.length % 7) calendarCells.push(null)
  const selectedDateTime = useMemo(() => {
    if (!selectedDate) return null
    const [selectedYear, selectedMonth, selectedDay] = selectedDate.split('-').map(Number)
    const hour24 = (Number(hour) % 12) + (period === 'PM' ? 12 : 0)
    return new Date(selectedYear, selectedMonth - 1, selectedDay, hour24, Number(minute), 0, 0)
  }, [selectedDate, hour, minute, period])
  const futureTime = Boolean(selectedDateTime && selectedDateTime.getTime() > Date.now())
  const formattedSelection = selectedDateTime && new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(selectedDateTime)
  const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(viewMonth)
  const previousMonthDisabled = year < today.getFullYear() || (year === today.getFullYear() && month <= today.getMonth())

  function chooseDay(day) {
    if (!day) return
    const next = new Date(year, month, day)
    if (next < new Date(today.getFullYear(), today.getMonth(), today.getDate())) return
    setSelectedDate(`${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }

  return <div className="mt-4 rounded-2xl border border-border bg-white p-4 sm:p-5">
    <div className="rounded-xl bg-paper px-4 py-3" aria-live="polite"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Selected pickup time</p><p className="mt-1 flex items-center gap-2 text-sm font-semibold text-forest"><CalendarDays size={16}/>{formattedSelection || 'Choose a date and time'}</p></div>
    <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(170px,.7fr)]">
      <section aria-label="Choose pickup date" className="min-w-0 rounded-xl border border-border p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between"><button type="button" disabled={previousMonthDisabled} onClick={() => setViewMonth(new Date(year, month - 1, 1))} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-lg text-forest transition hover:bg-champagne/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest disabled:cursor-not-allowed disabled:opacity-30"><ChevronLeft size={18}/></button><h3 className="text-sm font-semibold text-ink" aria-live="polite">{monthLabel}</h3><button type="button" onClick={() => setViewMonth(new Date(year, month + 1, 1))} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-lg text-forest transition hover:bg-champagne/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest"><ChevronRight size={18}/></button></div>
        <div aria-label={`${monthLabel} calendar dates`} className="grid grid-cols-7 gap-1 text-center">{['Su','Mo','Tu','We','Th','Fr','Sa'].map((day, index) => <span key={day} aria-label={['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][index]} className="py-1.5 text-[10px] font-semibold uppercase text-muted">{day}</span>)}{calendarCells.map((day, index) => {
          const dayKey = day ? `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` : ''
          const disabled = !day || dayKey < todayKey
          const selected = dayKey === selectedDate
          return <button key={`${day || 'blank'}-${index}`} type="button" disabled={disabled} aria-pressed={day ? selected : undefined} aria-current={dayKey === todayKey ? 'date' : undefined} aria-label={day ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(new Date(year, month, day)) : undefined} onClick={() => chooseDay(day)} className={`aspect-square min-h-9 rounded-lg text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest ${!day ? 'invisible' : selected ? 'bg-forest text-white shadow-sm' : disabled ? 'cursor-not-allowed text-muted/35' : 'text-ink hover:bg-champagne/40'}`}>{day}</button>
        })}</div>
      </section>
      <section aria-label="Choose pickup time" className="rounded-xl border border-border p-3 sm:p-4"><h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><Clock3 size={16} className="text-forest"/>Pickup time</h3><div className="mt-3 grid grid-cols-3 gap-2"><label className="text-[11px] font-medium text-muted">Hour<select aria-label="Pickup hour" value={hour} onChange={event => setHour(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-white px-2 py-2.5 text-sm text-ink outline-none focus:border-deep-forest focus:ring-2 focus:ring-champagne/60">{Array.from({ length: 12 }, (_, index) => String(index + 1)).map(value => <option key={value} value={value}>{value}</option>)}</select></label><label className="text-[11px] font-medium text-muted">Minute<select aria-label="Pickup minute" value={minute} onChange={event => setMinute(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-white px-2 py-2.5 text-sm text-ink outline-none focus:border-deep-forest focus:ring-2 focus:ring-champagne/60">{['00', '15', '30', '45'].map(value => <option key={value} value={value}>{value}</option>)}</select></label><label className="text-[11px] font-medium text-muted">Period<select aria-label="AM or PM" value={period} onChange={event => setPeriod(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-white px-2 py-2.5 text-sm text-ink outline-none focus:border-deep-forest focus:ring-2 focus:ring-champagne/60"><option>AM</option><option>PM</option></select></label></div><p className="mt-3 text-[11px] leading-5 text-muted">Times are selected in your device’s local timezone.</p></section>
    </div>
    <div className="mt-4 flex justify-end"><Button disabled={busy || !futureTime} onClick={() => onSchedule(quote._id, selectedDateTime.toISOString())}>{busy ? 'Scheduling…' : 'Confirm pickup time'}</Button></div>
  </div>
}

export default function PickupWorkspacePage({ role }) {
  const [pickups, setPickups] = useState([])
  const [accepted, setAccepted] = useState([])
  const [completionPickup, setCompletionPickup] = useState(null)
  const [completionOtp, setCompletionOtp] = useState('')
  const [completionWeight, setCompletionWeight] = useState('')
  const [completionError, setCompletionError] = useState('')
  const [verificationCodes, setVerificationCodes] = useState({})
  const [copiedPickupId, setCopiedPickupId] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    setError('')
    try {
      const { data } = await apiClient.get('/pickups/mine')
      setPickups(data.data.pickups)
      if (role === 'customer') {
        const listingResponse = await apiClient.get('/scraps?limit=50')
        const listings = listingResponse.data.data.listings || []
        const groups = await Promise.all(listings.map(async (listing) => {
          const response = await apiClient.get(`/quotations/listings/${listing._id}`)
          return response.data.data.quotations.filter((quote) => quote.status === 'accepted').map((quote) => ({ ...quote, listing }))
        }))
        const scheduledIds = new Set(data.data.pickups.map((pickup) => String(pickup.quotation?._id || pickup.quotation)))
        setAccepted(groups.flat().filter((quote) => !scheduledIds.has(String(quote._id))))
      }
    } catch (requestError) { setError(getApiErrorMessage(requestError)) }
  }, [role])
  useEffect(() => { refresh() }, [refresh])

  useEffect(() => {
    if (role !== 'customer') return
    const eligible = pickups.filter(pickup => ['requested', 'confirmed', 'assigned', 'pickup scheduled'].includes(pickup.status))
    for (const pickup of eligible) {
      if (verificationCodes[pickup._id]) continue
      setVerificationCodes(current => ({ ...current, [pickup._id]: { loading: true } }))
      apiClient.post(`/pickups/${pickup._id}/verification-code`).then(({ data }) => {
        const result = data.data
        setVerificationCodes(current => ({ ...current, [pickup._id]: result.expiresAt && new Date(result.expiresAt) <= new Date() ? { expired: true } : { code: result.verificationCode, expiresAt: result.expiresAt } }))
      }).catch(requestError => {
        const message = getApiErrorMessage(requestError, 'Could not load the pickup verification code.')
        setVerificationCodes(current => ({ ...current, [pickup._id]: { error: message, expired: requestError.response?.status === 410 } }))
      })
    }
  }, [pickups, role, verificationCodes])

  async function schedule(quotationId, scheduledFor) {
    setBusy(true); setNotice(''); setError('')
    try { const response = await apiClient.post(`/pickups/from-quotation/${quotationId}`, { scheduledFor }); const code = response.data.data.verificationCode; setNotice(code ? `Pickup requested. Temporary verification code: ${code}` : 'Pickup requested.'); await refresh() }
    catch (requestError) { setError(getApiErrorMessage(requestError)) } finally { setBusy(false) }
  }
  async function customerCancel(id) { setBusy(true); try { await apiClient.patch(`/pickups/${id}/cancel`); setNotice('Pickup cancelled.'); await refresh() } catch (e) { setError(getApiErrorMessage(e)) } finally { setBusy(false) } }
  async function dealerUpdate(pickup, status, collection = {}) {
    setBusy(true); setError(''); setNotice('')
    try { const body = { status }; if (status === 'collected') Object.assign(body, { otp: collection.otp, actualWeightKg: collection.actualWeightKg }); await apiClient.patch(`/pickups/${pickup._id}/status`, body); setNotice(status === 'collected' ? 'Collection verified and weight recorded.' : `Pickup ${status}.`); await refresh(); return true }
    catch (e) { const message = getApiErrorMessage(e); setError(message); if (status === 'collected') setCompletionError(message); return false } finally { setBusy(false) }
  }
  async function confirmCollection(event) {
    event.preventDefault()
    if (!completionPickup || !/^\d{6}$/.test(completionOtp) || !Number.isFinite(Number(completionWeight)) || Number(completionWeight) <= 0 || Number(completionWeight) > 100000) {
      setCompletionError('Enter the six-digit customer code and a collected weight greater than 0 kg.')
      return
    }
    setCompletionError('')
    const saved = await dealerUpdate(completionPickup, 'collected', { otp: completionOtp, actualWeightKg: Number(completionWeight) })
    if (saved) {
      setCompletionPickup(null)
      setCompletionOtp('')
      setCompletionWeight('')
    }
  }
  return <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6"><header><p className="text-xs font-bold uppercase tracking-[.16em] text-deep-forest">{role} workspace</p><h1 className="mt-2 text-3xl font-bold text-ink">{role === 'customer' ? 'Pickup tracking' : 'Pickup management'}</h1><p className="mt-2 text-sm text-muted">Manage collection requests and status updates.</p></header>
    {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {role === 'customer' && accepted.length > 0 && <section className="mt-6 rounded-2xl border border-border bg-white p-5"><h2 className="font-semibold text-ink">Accepted offers ready to schedule</h2><p className="mt-1 text-xs text-muted">Choose a future date and local pickup time for each accepted offer.</p><div className="mt-4 grid gap-4">{accepted.map((quote) => <article key={quote._id} className="rounded-xl border border-border bg-paper p-4 sm:p-5"><p className="font-semibold text-ink">{quote.listing.title}</p><p className="mt-1 text-xs text-muted">{quote.dealer?.businessName || quote.dealer?.name} · ₹{quote.pricePerKg}/kg</p><PickupDateTimePicker quote={quote} busy={busy} onSchedule={schedule}/></article>)}</div></section>}
    <section className="mt-6 space-y-3">{pickups.length === 0 ? <div className="rounded-2xl border border-border bg-white"><EmptyState title="No pickups yet" description={role === 'customer' ? 'Accept a dealer quotation to schedule a pickup.' : 'Accepted customer offers will appear here.'}/></div> : pickups.map((pickup) => <article key={pickup._id} className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold text-ink">{pickup.listing?.title || 'Scrap pickup'}</h2><p className="mt-1 text-sm text-muted">{role === 'customer' ? (pickup.dealer?.businessName || pickup.dealer?.name || 'Dealer') : (pickup.customer?.name || 'Customer')}</p><p className="mt-1 text-xs text-muted">{[pickup.listing?.locality, pickup.listing?.city].filter(Boolean).join(', ') || 'Location unavailable'} · {new Date(pickup.scheduledFor).toLocaleString()}</p></div><StatusBadge tone={tone(pickup.status)}>{pickup.status}</StatusBadge></div>
      {role === 'customer' && ['requested','confirmed','assigned','pickup scheduled'].includes(pickup.status) && <section aria-label="Pickup Verification Code" className="mt-4 rounded-xl border border-border bg-paper p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-xs font-bold uppercase tracking-wider text-forest">Pickup Verification Code</h3>{verificationCodes[pickup._id]?.loading ? <p role="status" className="mt-2 text-sm text-muted">Loading your code…</p> : verificationCodes[pickup._id]?.expired ? <p role="status" className="mt-2 text-sm text-amber-800">This code has expired. Request a fresh code when available.</p> : verificationCodes[pickup._id]?.error ? <p role="alert" className="mt-2 text-sm text-rose-700">{verificationCodes[pickup._id].error}</p> : verificationCodes[pickup._id]?.code ? <p className="mt-1 font-mono text-2xl font-bold tracking-[.2em] text-forest">{verificationCodes[pickup._id].code}</p> : null}</div>{verificationCodes[pickup._id]?.code && <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(verificationCodes[pickup._id].code); setCopiedPickupId(pickup._id); window.setTimeout(() => setCopiedPickupId(''), 1800) } catch { setVerificationCodes(current => ({ ...current, [pickup._id]: { ...current[pickup._id], copyError: 'Could not copy. Select and copy the code manually.' } })) } }} className="rounded-lg border border-border bg-white px-3 py-2 text-xs font-semibold text-forest transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest">{copiedPickupId === pickup._id ? 'Copied' : 'Copy code'}</button>}</div>{verificationCodes[pickup._id]?.copyError && <p role="alert" className="mt-2 text-xs text-rose-700">{verificationCodes[pickup._id].copyError}</p>}<p className="mt-2 text-xs leading-5 text-muted">Share this code with the dealer only when they arrive to collect your scrap.</p></section>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><details className="text-xs"><summary className="cursor-pointer rounded-lg px-2 py-1 font-semibold text-forest hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest">View history</summary><ol className="mt-2 space-y-1 border-l-2 border-champagne pl-3 text-muted">{pickup.history?.length ? pickup.history.map((event, index) => <li key={`${event.status}-${event.at}-${index}`}>{event.status} · {new Date(event.at).toLocaleString()}</li>) : <li>No history available.</li>}</ol></details>
        {role === 'customer' && ['requested','confirmed','assigned','pickup scheduled'].includes(pickup.status) && <Button variant="secondary" disabled={busy} onClick={() => customerCancel(pickup._id)}>Cancel pickup</Button>}
        {role === 'dealer' && dealerNext[pickup.status] && (dealerNext[pickup.status] === 'collected' ? <Button disabled={busy} onClick={() => { setCompletionPickup(pickup); setCompletionOtp(''); setCompletionWeight(''); setCompletionError('') }}>Complete pickup</Button> : <Button disabled={busy} onClick={() => dealerUpdate(pickup, dealerNext[pickup.status])}>{dealerNext[pickup.status] === 'completed' ? 'Complete pickup' : `Mark ${dealerNext[pickup.status]}`}</Button>)}
      </div></article>)}</section>
    {completionPickup && <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-ink/50 p-4" role="presentation" onMouseDown={event => event.target === event.currentTarget && !busy && setCompletionPickup(null)}><form role="dialog" aria-modal="true" aria-labelledby="collection-dialog-title" onSubmit={confirmCollection} className="my-auto w-full max-w-sm space-y-4 rounded-2xl border border-border bg-white p-5 shadow-xl sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Verify collection</p><h2 id="collection-dialog-title" className="mt-1 text-lg font-bold text-ink">{completionPickup.listing?.title || 'Complete pickup'}</h2></div><button type="button" disabled={busy} onClick={() => setCompletionPickup(null)} aria-label="Close collection dialog" className="rounded-lg p-2 text-muted hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest disabled:opacity-50"><X size={18}/></button></div><label className="block text-sm font-medium text-ink">Customer OTP/code<input required type="text" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" value={completionOtp} onChange={event => setCompletionOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} className="mt-1.5 w-full rounded-xl border border-border px-3 py-3 text-sm text-ink outline-none focus:border-deep-forest focus:ring-2 focus:ring-champagne/60"/></label><label className="block text-sm font-medium text-ink">Actual collected weight (kg)<input required type="number" min="0.1" max="100000" step="0.1" inputMode="decimal" value={completionWeight} onChange={event => setCompletionWeight(event.target.value)} className="mt-1.5 w-full rounded-xl border border-border px-3 py-3 text-sm text-ink outline-none focus:border-deep-forest focus:ring-2 focus:ring-champagne/60"/></label>{completionError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{completionError}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={busy} onClick={() => setCompletionPickup(null)}>Cancel</Button><Button type="submit" disabled={busy || !/^\d{6}$/.test(completionOtp) || !(Number(completionWeight) > 0) || Number(completionWeight) > 100000}>{busy ? 'Verifying…' : 'Confirm collection'}</Button></div></form></div>}
  </main>
}
