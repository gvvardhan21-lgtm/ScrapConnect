import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, ImagePlus, LoaderCircle, MapPin, Package, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import FormField from '../../components/ui/FormField.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import { SCRAP_CATEGORIES } from '../../data/scrapCategories.js'

const categories = SCRAP_CATEGORIES
const inputClass = 'w-full rounded-xl border border-border bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-deep-forest focus:ring-2 focus:ring-deep-forest/15'

const emptyForm = {
  title: '', description: '', category: '', weightKg: '', pickupAddress: '', city: '', locality: '', expectedPrice: '', status: 'active',
}

export default function CreateListingPage({ editMode = false }) {
  const { listingId } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyForm)
  const [images, setImages] = useState([])
  const [existingImages, setExistingImages] = useState([])
  const [previewUrls, setPreviewUrls] = useState([])
  const [loading, setLoading] = useState(editMode)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [classifying, setClassifying] = useState(false)
  const [prediction, setPrediction] = useState(null)
  const [classificationMessage, setClassificationMessage] = useState('')

  useEffect(() => {
    const urls = images.map((file) => URL.createObjectURL(file))
    setPreviewUrls(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [images])

  useEffect(() => {
    if (!editMode || !listingId) return undefined
    let active = true
    apiClient.get(`/scraps/${listingId}`)
      .then(({ data }) => {
        if (!active) return
        const listing = data.data.listing
        setForm({
          title: listing.title,
          description: listing.description,
          category: listing.category,
          weightKg: String(listing.weightKg),
          pickupAddress: listing.pickupAddress,
          city: listing.city,
          locality: listing.locality,
          expectedPrice: listing.expectedPrice == null ? '' : String(listing.expectedPrice),
          status: listing.status,
        })
        setExistingImages(listing.images || [])
      })
      .catch((requestError) => active && setError(getApiErrorMessage(requestError, 'Could not load this listing.')))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [editMode, listingId])

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setError('')
    setNotice('')
  }

  function handleImages(event) {
    const chosen = Array.from(event.target.files || [])
    if (chosen.length + images.length > 5) {
      setError('Choose no more than 5 images.')
      event.target.value = ''
      return
    }
    const invalid = chosen.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    if (invalid) {
      setError('Use JPG, PNG, or WebP images that are 5 MB or smaller.')
      event.target.value = ''
      return
    }
    setImages((current) => [...current, ...chosen])
    setPrediction(null)
    setClassificationMessage('')
    setError('')
  }

  async function classifySelectedImage() {
    const file = images[0]
    if (!file) { setClassificationMessage('Choose an image first.'); return }
    setClassifying(true)
    setPrediction(null)
    setClassificationMessage('')
    const body = new FormData()
    body.append('file', file)
    try {
      const { data } = await apiClient.post('/scraps/ai-classification', body, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 20000 })
      setPrediction(data.data.prediction)
    } catch (requestError) {
      setClassificationMessage(getApiErrorMessage(requestError, 'AI classification is unavailable. You can choose a category manually.'))
    } finally { setClassifying(false) }
  }

  function acceptPrediction() {
    const labels = { 'electronic-waste': 'Electronic waste', glass: 'Glass', metal: 'Metal', paper: 'Paper', plastic: 'Plastic' }
    setForm((current) => ({ ...current, category: labels[prediction?.category] || current.category }))
    setNotice('Suggested category selected. Review the rest of your listing before submitting.')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    const body = new FormData()
    for (const field of ['title', 'description', 'category', 'weightKg', 'pickupAddress', 'city', 'locality']) {
      body.append(field, form[field].trim())
    }
    if (form.expectedPrice !== '' || editMode) body.append('expectedPrice', form.expectedPrice)
    if (editMode) body.append('status', form.status)
    images.forEach((file) => body.append('images', file))

    setSubmitting(true)
    try {
      if (editMode) await apiClient.patch(`/scraps/${listingId}`, body, { headers: { 'Content-Type': 'multipart/form-data' } })
      else await apiClient.post('/scraps', body, { headers: { 'Content-Type': 'multipart/form-data' } })
      setNotice(editMode ? 'Your listing was updated.' : 'Your scrap listing was created.')
      navigate('/customer/listings', { replace: true, state: { message: editMode ? 'Listing updated.' : 'Listing created.' } })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to save your listing. Check your details and try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div role="status" className="rounded-2xl border border-border bg-white p-6 text-sm text-muted shadow-sm">Loading listing…</div>

  return <div className="mx-auto max-w-4xl">
    <Link to="/customer/listings" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-forest"><ArrowLeft size={16}/> Back to my listings</Link>
    <div className="mt-5"><p className="text-xs font-bold uppercase tracking-[.15em] text-deep-forest">{editMode ? 'Edit listing' : 'New listing'}</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{editMode ? 'Update your scrap listing' : 'Tell us about your scrap'}</h1><p className="mt-2 text-sm leading-6 text-muted">Add clear details so your listing is easy for recycling dealers to assess.</p></div>

    <form onSubmit={handleSubmit} className="mt-7 grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"><h2 className="flex items-center gap-2 font-semibold text-ink"><Package size={18} className="text-deep-forest"/> Material details</h2><div className="mt-5 space-y-5">
          <FormField label="Listing title *" htmlFor="title"><input id="title" name="title" value={form.title} onChange={updateField} className={inputClass} placeholder="e.g. Aluminium cans from home" minLength={3} maxLength={100} required/></FormField>
          <FormField label="Description *" htmlFor="description"><textarea id="description" name="description" value={form.description} onChange={updateField} className={`${inputClass} min-h-28 resize-y`} placeholder="Describe material condition, sorting, or other useful details" minLength={3} maxLength={1500} required/></FormField>
          <FormField label="Scrap category *" htmlFor="category"><select id="category" name="category" value={form.category} onChange={updateField} className={inputClass} required><option value="">Choose a material category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></FormField>
          {!editMode && <div className="rounded-xl border border-border bg-paper p-4"><p className="text-sm font-semibold text-forest">Optional AI category suggestion</p><p className="mt-1 text-xs leading-5 text-muted">Classify the first selected image. The five supported classes are Electronic waste, Glass, Metal, Paper, and Plastic. Cardboard is not supported by this model and must be selected manually. You can accept a suggestion or keep/change your category manually.</p><button type="button" disabled={!images.length || classifying} onClick={classifySelectedImage} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{classifying && <LoaderCircle size={14} className="animate-spin"/>}{classifying ? 'Classifying…' : 'Classify selected image'}</button>{prediction && <div role="status" className="mt-3 rounded-lg bg-white p-3 text-sm"><p>Prediction: <strong>{prediction.category}</strong> ({prediction.confidence}% confidence)</p><button type="button" onClick={acceptPrediction} className="mt-2 text-xs font-semibold text-forest underline">Use this category</button></div>}{classificationMessage && <p role="alert" className="mt-3 text-xs text-rose-700">{classificationMessage} You can continue manually.</p>}</div>}
          <FormField label="Approximate weight (kg) *" htmlFor="weightKg" hint="Enter an estimate in kilograms."><input id="weightKg" name="weightKg" type="number" min="0.1" max="100000" step="0.1" value={form.weightKg} onChange={updateField} className={inputClass} placeholder="e.g. 12" required/></FormField>
          <FormField label="Expected price (₹, optional)" htmlFor="expectedPrice"><input id="expectedPrice" name="expectedPrice" type="number" min="0" step="0.01" value={form.expectedPrice} onChange={updateField} className={inputClass} placeholder="Leave blank if you don't have an estimate"/></FormField>
          {editMode && form.status !== 'completed' && <FormField label="Listing status" htmlFor="status"><select id="status" name="status" value={form.status} onChange={updateField} className={inputClass}><option value="active">Active</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option></select></FormField>}
        </div></section>

        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"><h2 className="flex items-center gap-2 font-semibold text-ink"><MapPin size={18} className="text-deep-forest"/> Pickup address</h2><div className="mt-5 space-y-5">
          <FormField label="Pickup address *" htmlFor="pickupAddress"><textarea id="pickupAddress" name="pickupAddress" value={form.pickupAddress} onChange={updateField} className={`${inputClass} min-h-20 resize-y`} placeholder="Building, street, or pickup address" minLength={5} maxLength={300} required/></FormField>
          <div className="grid gap-4 sm:grid-cols-2"><FormField label="City *" htmlFor="city"><input id="city" name="city" value={form.city} onChange={updateField} className={inputClass} maxLength={100} required/></FormField><FormField label="Locality *" htmlFor="locality"><input id="locality" name="locality" value={form.locality} onChange={updateField} className={inputClass} maxLength={100} required/></FormField></div>
        </div></section>

        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
        {notice && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17}/>{notice}</p>}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button to="/customer/listings" variant="secondary">Cancel</Button><Button type="submit" disabled={submitting}>{submitting ? <><LoaderCircle size={16} className="animate-spin"/> Saving…</> : editMode ? 'Save listing' : 'Create listing'}</Button></div>
      </div>

      <aside className="space-y-5"><section className="rounded-2xl border border-border bg-white p-5 shadow-sm"><h2 className="font-semibold text-ink">Scrap images</h2><p className="mt-1 text-xs leading-5 text-muted">Upload up to 5 JPG, PNG, or WebP images. Each image can be up to 5 MB.</p>
        <label htmlFor="images" className="mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-paper p-4 text-center transition hover:border-deep-forest/50 hover:bg-paper"><span className="grid h-11 w-11 place-items-center rounded-xl bg-cream text-forest"><ImagePlus size={21}/></span><span className="mt-3 text-sm font-semibold text-ink">Choose images</span><span className="mt-1 text-[11px] text-muted">Image previews appear here before upload</span><input id="images" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleImages} className="sr-only"/></label>
        {(existingImages.length > 0 || previewUrls.length > 0) && <div className="mt-4 grid grid-cols-2 gap-2">{existingImages.map((image) => <img key={image.publicId} src={image.url} alt="Current scrap listing" className="h-24 w-full rounded-lg object-cover"/>)}{previewUrls.map((url, index) => <div key={url} className="relative"><img src={url} alt={`Selected scrap ${index + 1} preview`} className="h-24 w-full rounded-lg object-cover"/><button type="button" onClick={() => { setImages(current => current.filter((_, fileIndex) => fileIndex !== index)); setPrediction(null); setClassificationMessage('') }} aria-label={`Remove selected image ${index + 1}`} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-ink shadow"><X size={14}/></button></div>)}</div>}
        {editMode && existingImages.length > 0 && <p className="mt-3 text-[11px] leading-5 text-muted">Uploading new images replaces the current set. Leave images unselected to keep them.</p>}
      </section><div className="rounded-2xl bg-cream p-4"><p className="text-xs font-semibold text-forest">Your address is protected</p><p className="mt-1.5 text-xs leading-5 text-forest/75">Only your account can view or manage this listing. Share pickup details only with a dealer you choose.</p></div></aside>
    </form>
  </div>
}
