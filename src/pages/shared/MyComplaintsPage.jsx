import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, LoaderCircle, MessageSquareText, RefreshCw, Send } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import Button from '../../components/ui/Button.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { validateComplaintForm } from '../../utils/complaintForm.js'

const initialForm = { subject: '', description: '', priority: 'normal' }
const statusTone = { open: 'amber', in_review: 'blue', resolved: 'green', rejected: 'gray' }
const date = value => value ? new Date(value).toLocaleString() : 'Date unavailable'

export default function MyComplaintsPage({ role }) {
  const [form, setForm] = useState(initialForm)
  const [complaints, setComplaints] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [listError, setListError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [detailId, setDetailId] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  const loadComplaints = useCallback(async () => {
    setLoading(true)
    setListError('')
    setComplaints([])
    try {
      const { data } = await apiClient.get('/complaints/mine', { params: { page, limit: 10 } })
      setComplaints(data.data.complaints || [])
      setPagination(data.data.pagination || { page, pages: 1, total: 0 })
    } catch (error) {
      setListError(getApiErrorMessage(error, 'Could not load your complaints.'))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { loadComplaints() }, [loadComplaints, refreshKey])

  function updateForm(field, value) {
    setForm(current => ({ ...current, [field]: value }))
    setFormError('')
    setSuccess('')
  }

  async function submitComplaint(event) {
    event.preventDefault()
    const validationError = validateComplaintForm(form)
    if (validationError) {
      setFormError(validationError)
      return
    }

    setSubmitting(true)
    setFormError('')
    setSuccess('')
    try {
      await apiClient.post('/complaints', {
        subject: form.subject.trim(),
        description: form.description.trim(),
        priority: form.priority,
      })
      setForm(initialForm)
      setSuccess('Your complaint was submitted. You can follow its status below.')
      setPage(1)
      setRefreshKey(value => value + 1)
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Could not submit your complaint.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleDetails(complaint) {
    if (detailId === complaint._id) {
      setDetailId('')
      setDetail(null)
      setDetailError('')
      return
    }
    setDetailId(complaint._id)
    setDetail(null)
    setDetailError('')
    setDetailLoading(true)
    try {
      const { data } = await apiClient.get(`/complaints/${complaint._id}`)
      setDetail(data.data.complaint)
    } catch (error) {
      setDetailError(getApiErrorMessage(error, 'Could not load complaint details.'))
    } finally {
      setDetailLoading(false)
    }
  }

  const heading = role === 'dealer' ? 'Dealer support' : 'Customer support'

  return <main className="mx-auto max-w-5xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">{role} workspace</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">Complaints & support</h1>
    <p className="mt-1 text-sm text-muted">Submit a support request and follow its status in your account.</p>

    <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-cream text-forest"><MessageSquareText size={19}/></span><div><h2 className="font-semibold text-ink">Submit a complaint</h2><p className="mt-0.5 text-xs text-muted">{heading}</p></div></div>
      <form onSubmit={submitComplaint} className="mt-5 space-y-4">
        <label className="block text-sm font-medium text-ink">Subject
          <input required minLength={5} maxLength={120} value={form.subject} onChange={event => updateForm('subject', event.target.value)} className="mt-1.5 w-full rounded-xl border border-border px-3 py-2.5 outline-none focus:border-deep-forest focus:ring-2 focus:ring-champagne/50" placeholder="Briefly describe the issue"/>
        </label>
        <label className="block text-sm font-medium text-ink">Description
          <textarea required minLength={20} maxLength={3000} rows={5} value={form.description} onChange={event => updateForm('description', event.target.value)} className="mt-1.5 w-full resize-y rounded-xl border border-border px-3 py-2.5 outline-none focus:border-deep-forest focus:ring-2 focus:ring-champagne/50" placeholder="Include the details that will help the support team review your request."/>
          <span className="mt-1 block text-right text-xs text-muted">{form.description.length}/3000</span>
        </label>
        <label className="block text-sm font-medium text-ink">Priority
          <select value={form.priority} onChange={event => updateForm('priority', event.target.value)} className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2.5 outline-none focus:border-deep-forest sm:max-w-xs">
            <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>
          </select>
        </label>
        {formError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{formError}</p>}
        {success && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
        <Button type="submit" disabled={submitting}>
          {submitting ? <><LoaderCircle size={16} className="animate-spin"/> Submitting…</> : <><Send size={15}/> Submit complaint</>}
        </Button>
      </form>
    </section>

    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-ink">Your complaint history</h2><p className="mt-1 text-sm text-muted">Only complaints submitted by your account appear here.</p></div>{!loading && complaints.length > 0 && <p className="text-xs text-muted">{pagination.total ?? complaints.length} total</p>}</div>
      {listError && <div role="alert" className="mt-4 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800"><p>{listError}</p><button type="button" onClick={() => setRefreshKey(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/> Retry</button></div>}
      {loading ? <p role="status" className="mt-5 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin"/>Loading your complaints…</p> : !listError && complaints.length === 0 ? <div className="mt-4 rounded-2xl border border-border bg-white"><EmptyState title="No complaints submitted" description="If you need help, submit a complaint using the form above."/></div> : !listError && <div className="mt-4 space-y-3">{complaints.map(complaint => <article key={complaint._id} className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold text-ink">{complaint.subject}</h3><p className="mt-1 text-xs text-muted">Submitted {date(complaint.createdAt)} · {complaint.priority} priority</p></div><StatusBadge tone={statusTone[complaint.status] || 'gray'}>{complaint.status.replaceAll('_', ' ')}</StatusBadge></div><p className="mt-3 line-clamp-2 whitespace-pre-wrap text-sm leading-6 text-muted">{complaint.description}</p><button type="button" onClick={() => toggleDetails(complaint)} className="mt-3 rounded-lg px-2 py-1 text-xs font-semibold text-forest hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest">{detailId === complaint._id ? 'Hide details' : 'View details'}</button>
        {detailId === complaint._id && <div className="mt-3 rounded-xl bg-paper p-4">{detailLoading ? <p role="status" className="flex items-center gap-2 text-sm text-muted"><LoaderCircle size={15} className="animate-spin"/>Loading details…</p> : detailError ? <p role="alert" className="text-sm text-rose-700">{detailError}</p> : detail && <><p className="whitespace-pre-wrap text-sm leading-6 text-ink">{detail.description}</p>{detail.relatedListing && <p className="mt-3 text-xs text-muted">Related listing: {detail.relatedListing.title} · {detail.relatedListing.category}</p>}{detail.relatedTransaction && <p className="mt-1 text-xs text-muted">Related transaction: ₹{detail.relatedTransaction.amount} · {detail.relatedTransaction.actualWeightKg} kg</p>}</>}</div>}
      </article>)}</div>}
      {!loading && !listError && pagination.pages > 1 && <div className="mt-4 flex items-center justify-between rounded-xl border border-border bg-white p-3"><p className="text-xs text-muted">Page {page} of {pagination.pages}</p><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-forest disabled:opacity-40"><ChevronLeft size={14}/>Previous</button><button type="button" disabled={page >= pagination.pages} onClick={() => setPage(value => value + 1)} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-forest disabled:opacity-40">Next<ChevronRight size={14}/></button></div></div>}
    </section>
  </main>
}
