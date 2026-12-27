import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import DatePicker from '../../components/ui/DatePicker.jsx'
import { isValidDateRange } from '../../components/ui/datePickerUtils.js'

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const count = new Intl.NumberFormat('en-IN')
const kg = value => `${number.format(value ?? 0)} kg`

function initialRange() {
  const end = new Date()
  const dateTo = end.toISOString().slice(0, 10)
  const start = new Date(`${dateTo}T00:00:00.000Z`)
  start.setUTCMonth(start.getUTCMonth() - 11)
  return { dateFrom: start.toISOString().slice(0, 10), dateTo }
}

function Metric({ label, value, detail }) {
  return <article className="rounded-2xl border border-border bg-white p-5 shadow-sm"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-2xl font-bold text-ink">{value}</p>{detail && <p className="mt-1 text-xs text-muted">{detail}</p>}</article>
}

function CategoryChart({ categories }) {
  const max = Math.max(0, ...categories.map(item => item.verifiedScrapCollectedKg || 0))
  if (!categories.length || max === 0) return <p className="rounded-xl bg-paper p-5 text-sm text-muted">No category collection data is available for this period.</p>
  const width = 720
  const rowHeight = 42
  return <div className="overflow-x-auto"><svg role="img" aria-label="Bar chart of verified scrap collected by current listing category, measured in kilograms" viewBox={`0 0 ${width} ${categories.length * rowHeight + 12}`} className="min-w-[560px] w-full">
    <title>Verified scrap collected by category, in kilograms. Each bar tooltip includes transaction count.</title>
    {categories.map((item, index) => {
      const y = index * rowHeight + 6
      const barWidth = item.verifiedScrapCollectedKg > 0 ? Math.max(2, (item.verifiedScrapCollectedKg / max) * 390) : 0
      return <g key={item.category}>
        <text x="0" y={y + 19} fill="var(--color-primary-text)" fontSize="13">{item.category}</text>
        <rect x="170" y={y + 4} width={barWidth} height="22" rx="7" fill="var(--color-emerald-ink)"><title>{`${item.category}: ${kg(item.verifiedScrapCollectedKg)}; ${count.format(item.transactionCount || 0)} transactions`}</title></rect>
        <text x="575" y={y + 19} fill="var(--color-primary-text)" fontSize="12">{kg(item.verifiedScrapCollectedKg)}</text>
        <text x="675" y={y + 19} fill="var(--color-secondary-text)" fontSize="11" textAnchor="end">{count.format(item.transactionCount || 0)} tx</text>
      </g>
    })}
  </svg><p className="mt-2 text-xs text-muted">Bar length represents collected weight. Transaction count is shown at right.</p></div>
}

function MonthlyChart({ months }) {
  const max = Math.max(0, ...months.map(item => item.verifiedScrapCollectedKg || 0))
  if (!months.length || max === 0) return <p className="rounded-xl bg-paper p-5 text-sm text-muted">No monthly collection data is available for this period.</p>
  const width = Math.max(640, months.length * 72)
  const height = 240
  const chartTop = 20
  const chartBottom = 180
  const step = width / months.length
  return <div className="overflow-x-auto"><svg role="img" aria-label="Monthly bar chart of verified scrap collected in kilograms" viewBox={`0 0 ${width} ${height}`} className="min-w-[640px] w-full">
    <title>Monthly verified scrap collected in kilograms. Bar tooltips include transaction counts.</title>
    <line x1="0" y1={chartBottom} x2={width} y2={chartBottom} stroke="var(--color-border)"/>
    {months.map((item, index) => {
      const value = item.verifiedScrapCollectedKg || 0
      const barHeight = Math.max(1, (value / max) * (chartBottom - chartTop))
      const barWidth = Math.min(34, step * 0.56)
      const x = index * step + (step - barWidth) / 2
      const label = item.month
      return <g key={label}>
        <rect x={x} y={chartBottom - barHeight} width={barWidth} height={barHeight} rx="5" fill="var(--color-emerald-ink)"><title>{`${label}: ${kg(value)}; ${count.format(item.transactionCount || 0)} transactions`}</title></rect>
        <text x={x + barWidth / 2} y="205" fill="var(--color-primary-text)" fontSize="10" textAnchor="middle">{label}</text>
      </g>
    })}
  </svg><p className="mt-2 text-xs text-muted">Monthly weight totals; each bar has a tooltip with its transaction count.</p></div>
}

export default function EnvironmentalAnalyticsPage() {
  const [draft, setDraft] = useState(initialRange)
  const [period, setPeriod] = useState(initialRange)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [validationError, setValidationError] = useState('')
  const [retry, setRetry] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setData(null)
    try {
      const params = Object.fromEntries(Object.entries(period).filter(([, value]) => value))
      const [overviewResponse, categoryResponse, monthlyResponse] = await Promise.all([
        apiClient.get('/admin/analytics/overview', { params }),
        apiClient.get('/admin/analytics/categories', { params }),
        apiClient.get('/admin/analytics/monthly', { params }),
      ])
      setData({
        overview: overviewResponse.data.data,
        categories: categoryResponse.data.data,
        monthly: monthlyResponse.data.data,
      })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load environmental analytics.'))
    } finally {
      setLoading(false)
    }
  }, [period])

  useEffect(() => { load() }, [load, retry])

  function applyRange(event) {
    event.preventDefault()
    setValidationError('')
    if (!isValidDateRange(draft.dateFrom, draft.dateTo)) {
      setValidationError('Start date must be on or before the end date.')
      return
    }
    setPeriod({ ...draft })
  }

  function clearRange() {
    const allTime = { dateFrom: '', dateTo: '' }
    setDraft(allTime)
    setPeriod(allTime)
    setValidationError('')
  }

  const metrics = data?.overview?.metrics
  const periodLabel = period.dateFrom || period.dateTo
    ? `${period.dateFrom || 'Beginning'} to ${period.dateTo || 'Today'} (UTC calendar days)`
    : 'All available dates (UTC)'

  return <main className="mx-auto max-w-6xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Administration</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">Environmental analytics</h1>
    <p className="mt-1 text-sm text-muted">Recorded collection activity from completed transaction records.</p>

    <form onSubmit={applyRange} className="mt-5 rounded-2xl border border-border bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <DatePicker label="From date (UTC)" value={draft.dateFrom} maxDate={draft.dateTo || undefined} onChange={dateFrom => setDraft(value => ({ ...value, dateFrom }))}/>
        <DatePicker label="To date (UTC)" value={draft.dateTo} minDate={draft.dateFrom || undefined} onChange={dateTo => setDraft(value => ({ ...value, dateTo }))}/>
        <button type="submit" disabled={loading} className="rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">Apply dates</button>
        <button type="button" disabled={loading} onClick={clearRange} className="rounded-xl border border-border px-4 py-3 text-sm font-semibold text-ink disabled:opacity-60">Clear filter</button>
      </div>
      <p className="mt-3 text-xs text-muted">Current reporting range: <span className="font-semibold text-ink">{periodLabel}</span>. Date filters use UTC calendar days; the selected end date includes that full UTC day.</p>
      {validationError && <p role="alert" className="mt-2 text-sm text-rose-700">{validationError}</p>}
    </form>

    {loading ? <div role="status" className="mt-5 flex items-center gap-2 rounded-2xl border border-border bg-white p-6 text-sm text-muted"><LoaderCircle size={18} className="animate-spin"/>Loading analytics for this date range…</div> : error ? <section role="alert" className="mt-5 rounded-2xl border border-rose-100 bg-rose-50 p-5 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/>Retry</button></section> : data && metrics && <>
      <section aria-label="Environmental summary metrics" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Metric label="Verified scrap collected" value={kg(metrics.verifiedScrapCollectedKg)} detail="Recorded transaction weight"/>
        <Metric label="Valid recorded transactions" value={count.format(metrics.validRecordedTransactions || 0)}/>
        <Metric label="Distinct completed pickups" value={count.format(metrics.completedPickups || 0)}/>
        <Metric label="Participating customers" value={count.format(metrics.participatingCustomers || 0)}/>
        <Metric label="Participating dealers" value={count.format(metrics.participatingDealers || 0)}/>
        <Metric label="Transactions with unavailable category" value={count.format(data.categories.transactionsWithUnavailableCategory || 0)} detail="Listing category is missing or unavailable"/>
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-2">
        <article className="rounded-2xl border border-border bg-white p-5 shadow-sm"><h2 className="font-bold text-ink">Category-wise collection</h2><p className="mt-1 text-xs text-muted">Current category associated with each listing</p><div className="mt-4"><CategoryChart categories={data.categories.categories || []}/></div></article>
        <article className="rounded-2xl border border-border bg-white p-5 shadow-sm"><h2 className="font-bold text-ink">Monthly collection trend</h2><p className="mt-1 text-xs text-muted">Recorded transaction weight by UTC month</p><div className="mt-4"><MonthlyChart months={data.monthly.months || []}/></div></article>
      </section>

      <aside className="mt-5 rounded-2xl bg-cream p-4 text-xs leading-5 text-forest"><h2 className="font-bold">How to read these figures</h2><ul className="mt-1 list-disc space-y-1 pl-4"><li>Figures represent recorded collection transactions; they do not prove downstream recycling or material recovery.</li><li>Category totals use the associated listing’s current category. Historical category attribution may be unavailable if a listing was deleted or its category is unavailable.</li></ul></aside>
    </>}
  </main>
}
