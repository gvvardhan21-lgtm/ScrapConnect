import { useState } from 'react'
import { BadgeIndianRupee, LoaderCircle } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import { SCRAP_CATEGORIES } from '../../data/scrapCategories.js'

const categories = SCRAP_CATEGORIES
const initialForm = { category: '', weightKg: '', quality: '', city: '', locality: '' }
const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)

export default function ScrapPriceEstimator() {
  const [form, setForm] = useState(initialForm)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function estimate(event) {
    event.preventDefault()
    setError('')
    setResult(null)
    const weightKg = Number(form.weightKg)
    if (!form.category || !Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 100000) {
      setError('Choose a category and enter a weight greater than 0 kg (up to 100,000 kg).')
      return
    }
    setLoading(true)
    const payload = {
      category: form.category,
      weightKg,
      ...(form.quality.trim() ? { quality: form.quality.trim() } : {}),
      ...(form.city.trim() ? { city: form.city.trim() } : {}),
      ...(form.locality.trim() ? { locality: form.locality.trim() } : {}),
    }
    try {
      const { data } = await apiClient.post('/smart/prices/estimate', payload)
      setResult(data.data)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not estimate this scrap value.'))
    } finally {
      setLoading(false)
    }
  }

  return <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
    <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream text-forest"><BadgeIndianRupee size={19}/></span><div><h2 className="font-semibold text-ink">Scrap price estimator</h2><p className="mt-1 text-sm text-muted">Get an indicative range from administrator-managed rates.</p></div></div>
    <form onSubmit={estimate} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-xs text-muted">Scrap category<select required value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-xl border border-border bg-white p-3 text-sm text-ink"><option value="">Select category</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
      <label className="text-xs text-muted">Approximate weight (kg)<input required type="number" min="0.01" max="100000" step="any" value={form.weightKg} onChange={e => setForm({ ...form, weightKg: e.target.value })} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink" placeholder="e.g. 5"/></label>
      <label className="text-xs text-muted">Material quality (optional)<input maxLength="31" value={form.quality} onChange={e => setForm({ ...form, quality: e.target.value })} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink" placeholder="standard"/></label>
      <label className="text-xs text-muted">City (optional)<input maxLength="100" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink"/></label>
      <label className="text-xs text-muted">Locality (optional)<input maxLength="100" value={form.locality} onChange={e => setForm({ ...form, locality: e.target.value })} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink"/></label>
      <button disabled={loading} className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white transition hover:bg-deep-forest disabled:cursor-not-allowed disabled:opacity-60">{loading && <LoaderCircle size={16} className="animate-spin"/>}{loading ? 'Estimating…' : 'Estimate value'}</button>
    </form>
    <p className="mt-4 text-xs leading-5 text-muted">Estimates are indicative only and are not guaranteed market prices or dealer quotations. Dealer offers are shown separately in your quotations.</p>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {result && (result.available ? <div role="status" className="mt-4 rounded-xl bg-paper p-4"><p className="text-sm font-semibold text-ink">{result.category} · {result.weightKg} kg{form.locality.trim() || form.city.trim() ? ` · ${[form.locality.trim(), form.city.trim()].filter(Boolean).join(', ')}` : ''}</p><div className="mt-3 grid gap-3 sm:grid-cols-3"><div><p className="text-xs text-muted">Minimum estimate</p><p className="mt-1 font-semibold text-forest">{money(result.estimate.minimum)}</p></div><div><p className="text-xs text-muted">Midpoint estimate</p><p className="mt-1 font-semibold text-forest">{money(result.estimate.midpoint)}</p></div><div><p className="text-xs text-muted">Maximum estimate</p><p className="mt-1 font-semibold text-forest">{money(result.estimate.maximum)}</p></div></div><p className="mt-3 text-xs text-muted">{result.message}</p></div> : <p role="status" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{result.message || 'No administrator-managed price is available for this category.'}</p>)}
  </section>
}
