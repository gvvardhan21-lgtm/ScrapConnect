import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, Plus, Save, ToggleLeft, ToggleRight, X } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import { SCRAP_CATEGORIES } from '../../data/scrapCategories.js'

const categories = SCRAP_CATEGORIES
const blankForm = () => ({ category: '', minimumPerKg: '', maximumPerKg: '', effectiveFrom: new Date().toISOString().slice(0, 10), active: true, qualityText: '', localityRates: [] })
const dateInput = (value) => value ? new Date(value).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)
const rateText = (rate) => `${rate.minimumPerKg}–${rate.maximumPerKg} / kg`

function qualityEntries(text) {
  const entries = {}
  for (const line of text.split('\n').map(value => value.trim()).filter(Boolean)) {
    const separator = line.lastIndexOf(':')
    if (separator < 1) throw new Error('Enter quality multipliers one per line as quality:multiplier (for example, clean:1.1).')
    const key = line.slice(0, separator).trim()
    const value = Number(line.slice(separator + 1).trim())
    if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,30}$/.test(key) || !Number.isFinite(value) || value < 0) throw new Error('Each quality multiplier needs a valid key and a number of 0 or more.')
    entries[key] = value
  }
  return entries
}

export default function ScrapPriceManagementPage() {
  const [prices, setPrices] = useState([])
  const [form, setForm] = useState(blankForm)
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await apiClient.get('/smart/admin/prices')
      setPrices(data.data.prices || [])
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load administrator-managed prices.'))
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { load() }, [load])

  function edit(price) {
    const qualities = price.qualityMultipliers instanceof Map ? Object.fromEntries(price.qualityMultipliers) : (price.qualityMultipliers || {})
    setEditing(price._id)
    setForm({
      category: price.category,
      minimumPerKg: String(price.minimumPerKg),
      maximumPerKg: String(price.maximumPerKg),
      effectiveFrom: dateInput(price.effectiveFrom),
      active: Boolean(price.active),
      qualityText: Object.entries(qualities).map(([key, value]) => `${key}:${value}`).join('\n'),
      localityRates: (price.localityRates || []).map(rate => ({ city: rate.city || '', locality: rate.locality || '', minimumPerKg: String(rate.minimumPerKg), maximumPerKg: String(rate.maximumPerKg) })),
    })
    setError('')
    setNotice('')
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    const minimumPerKg = Number(form.minimumPerKg)
    const maximumPerKg = Number(form.maximumPerKg)
    if (!form.category || !Number.isFinite(minimumPerKg) || minimumPerKg < 0 || !Number.isFinite(maximumPerKg) || maximumPerKg < 0) {
      setError('Choose a category and enter valid non-negative minimum and maximum rates.')
      return
    }
    if (minimumPerKg > maximumPerKg) {
      setError('Minimum price per kg cannot be greater than maximum price per kg.')
      return
    }
    try {
      const qualityMultipliers = qualityEntries(form.qualityText)
      const localityRates = form.localityRates.filter(rate => rate.city.trim() || rate.locality.trim() || rate.minimumPerKg !== '' || rate.maximumPerKg !== '').map(rate => ({
        city: rate.city.trim(), locality: rate.locality.trim(), minimumPerKg: Number(rate.minimumPerKg), maximumPerKg: Number(rate.maximumPerKg),
      }))
      for (const rate of localityRates) {
        if (!rate.city || !rate.locality || !Number.isFinite(rate.minimumPerKg) || !Number.isFinite(rate.maximumPerKg) || rate.minimumPerKg < 0 || rate.maximumPerKg < rate.minimumPerKg) {
          setError('Each locality rate needs a city, locality, and valid minimum/maximum rates with minimum no greater than maximum.')
          return
        }
      }
      const payload = { category: form.category, minimumPerKg, maximumPerKg, qualityMultipliers, localityRates, active: Boolean(form.active), effectiveFrom: new Date(`${form.effectiveFrom}T00:00:00`).toISOString() }
      setSaving(true)
      if (editing) await apiClient.patch(`/smart/admin/prices/${editing}`, payload)
      else await apiClient.post('/smart/admin/prices', payload)
      setNotice(editing ? 'Price record updated.' : 'Price record created.')
      setEditing(null)
      setForm(blankForm())
      await load()
    } catch (requestError) {
      setError(requestError instanceof Error && !requestError.response ? requestError.message : getApiErrorMessage(requestError, 'Could not save the price record.'))
    } finally {
      setSaving(false)
    }
  }

  async function setActive(price, active) {
    setError('')
    setNotice('')
    setBusyId(price._id)
    try {
      if (active) await apiClient.patch(`/smart/admin/prices/${price._id}`, { active: true })
      else await apiClient.delete(`/smart/admin/prices/${price._id}`)
      setNotice(active ? 'Price record activated.' : 'Price record deactivated.')
      await load()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update the price record.'))
    } finally {
      setBusyId('')
    }
  }

  function addLocality() { setForm(current => ({ ...current, localityRates: [...current.localityRates, { city: '', locality: '', minimumPerKg: '', maximumPerKg: '' }] })) }
  function updateLocality(index, key, value) { setForm(current => ({ ...current, localityRates: current.localityRates.map((rate, i) => i === index ? { ...rate, [key]: value } : rate) })) }

  return <main className="mx-auto max-w-5xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Administration</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">Scrap price management</h1>
    <p className="mt-1 text-sm text-muted">Maintain indicative rates used by the customer estimator. These records are not guaranteed market prices or dealer offers.</p>

    <form onSubmit={save} className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-semibold text-ink">{editing ? 'Edit price record' : 'Create price record'}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs text-muted">Scrap category<select required value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-xl border border-border bg-white p-3 text-sm text-ink"><option value="">Select category</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
        <label className="text-xs text-muted">Minimum price per kg (₹)<input required type="number" min="0" step="any" value={form.minimumPerKg} onChange={e => setForm({ ...form, minimumPerKg: e.target.value })} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink"/></label>
        <label className="text-xs text-muted">Maximum price per kg (₹)<input required type="number" min="0" step="any" value={form.maximumPerKg} onChange={e => setForm({ ...form, maximumPerKg: e.target.value })} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink"/></label>
        <label className="text-xs text-muted">Effective from<input required type="date" value={form.effectiveFrom} onChange={e => setForm({ ...form, effectiveFrom: e.target.value })} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink"/></label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm text-ink"><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} className="accent-forest"/>Active for estimates</label>
      </div>
      <label className="mt-4 block text-xs text-muted">Optional quality multipliers <span className="text-muted">(one per line: quality:multiplier; blank uses 1.0)</span><textarea rows="3" value={form.qualityText} onChange={e => setForm({ ...form, qualityText: e.target.value })} placeholder={'clean:1.1\nstandard:1'} className="mt-1 w-full rounded-xl border border-border p-3 text-sm text-ink"/></label>
      <section className="mt-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">Optional locality-specific rates</h3><p className="mt-1 text-xs text-muted">Rates are selected only for a matching city and locality.</p></div><button type="button" onClick={addLocality} className="rounded-lg border border-forest/20 px-3 py-2 text-xs font-semibold text-forest hover:bg-paper">Add locality rate</button></div>
        {form.localityRates.map((rate, index) => <div key={index} className="mt-3 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]"><label className="text-xs text-muted">City<input value={rate.city} onChange={e => updateLocality(index, 'city', e.target.value)} className="mt-1 w-full rounded-lg border border-border p-2.5 text-sm"/></label><label className="text-xs text-muted">Locality<input value={rate.locality} onChange={e => updateLocality(index, 'locality', e.target.value)} className="mt-1 w-full rounded-lg border border-border p-2.5 text-sm"/></label><label className="text-xs text-muted">Minimum ₹/kg<input type="number" min="0" step="any" value={rate.minimumPerKg} onChange={e => updateLocality(index, 'minimumPerKg', e.target.value)} className="mt-1 w-full rounded-lg border border-border p-2.5 text-sm"/></label><label className="text-xs text-muted">Maximum ₹/kg<input type="number" min="0" step="any" value={rate.maximumPerKg} onChange={e => updateLocality(index, 'maximumPerKg', e.target.value)} className="mt-1 w-full rounded-lg border border-border p-2.5 text-sm"/></label><button type="button" aria-label="Remove locality rate" onClick={() => setForm(current => ({ ...current, localityRates: current.localityRates.filter((_, i) => i !== index) }))} className="self-end rounded-lg p-2 text-muted hover:bg-white hover:text-rose-700"><X size={16}/></button></div>)}
      </section>
      <div className="mt-5 flex flex-wrap gap-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{saving ? <LoaderCircle size={16} className="animate-spin"/> : editing ? <Save size={16}/> : <Plus size={16}/ >}{editing ? 'Save changes' : 'Create price record'}</button>{editing && <button type="button" onClick={() => { setEditing(null); setForm(blankForm()); setError('') }} className="rounded-xl border px-4 py-3 text-sm">Cancel edit</button>}</div>
    </form>

    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <div className="mt-6 flex items-center justify-between"><h2 className="font-semibold text-ink">Configured price records</h2><button type="button" onClick={load} disabled={loading} className="text-xs font-semibold text-forest disabled:opacity-60">Refresh</button></div>
    {loading ? <p role="status" className="mt-4 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin"/>Loading price records…</p> : prices.length === 0 ? <p className="mt-4 rounded-2xl border border-border bg-white p-6 text-sm text-muted">No administrator-managed price records are configured. Create a record to enable estimates for that category.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{prices.map(price => <article key={price._id} className="rounded-2xl border border-border bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-ink">{price.category}</h3><p className="mt-1 text-sm text-muted">{rateText(price)} <span className="text-xs">(base range)</span></p><p className="mt-1 text-xs text-muted">Effective {new Date(price.effectiveFrom).toLocaleDateString()}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${price.active ? 'bg-emerald-50 text-emerald-800' : 'bg-cream text-muted'}`}>{price.active ? 'Active' : 'Inactive'}</span></div>
      {price.qualityMultipliers && Object.keys(price.qualityMultipliers).length > 0 && <p className="mt-3 text-xs text-muted">Quality multipliers: {Object.entries(price.qualityMultipliers).map(([key, value]) => `${key} ×${value}`).join(' · ')}</p>}
      {price.localityRates?.length > 0 && <div className="mt-3 border-t border-border pt-3"><p className="text-xs font-semibold text-muted">Locality rates</p>{price.localityRates.map((rate, index) => <p key={`${rate.city}-${rate.locality}-${index}`} className="mt-1 text-xs text-muted">{rate.locality}, {rate.city}: ₹{rateText(rate)}</p>)}</div>}
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => edit(price)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Edit</button><button type="button" disabled={busyId === price._id} onClick={() => setActive(price, !price.active)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold text-forest disabled:opacity-50">{busyId === price._id ? <LoaderCircle size={14} className="animate-spin"/> : price.active ? <ToggleLeft size={14}/> : <ToggleRight size={14}/ >}{price.active ? 'Deactivate' : 'Activate'}</button></div>
    </article>)}</div>}
  </main>
}
