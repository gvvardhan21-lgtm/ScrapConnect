import { useCallback, useEffect, useState } from 'react'
import { Gift, LoaderCircle, RefreshCw } from 'lucide-react'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

export default function RewardsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  const loadRewards = useCallback(async () => {
    setLoading(true)
    setError('')
    setData(null)
    try {
      const { data: response } = await apiClient.get('/smart/rewards/me')
      setData(response.data)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load reward history.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadRewards() }, [loadRewards, retry])

  return <main className="mx-auto max-w-5xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Customer impact</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">Rewards & impact</h1>
    <p className="mt-1 text-sm text-muted">Points are awarded by the backend after a verified recycling transaction is completed.</p>
    {loading ? <p role="status" className="mt-6 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin"/>Loading reward information…</p>
      : error ? <section role="alert" className="mt-6 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/>Retry</button></section>
        : <><section className="mt-6 flex items-center gap-4 rounded-2xl bg-forest p-6 text-white"><span className="grid h-12 w-12 place-items-center rounded-xl bg-white/10 text-champagne"><Gift/></span><div><p className="text-xs uppercase tracking-wider text-white/70">Total reward points</p><p className="mt-1 text-3xl font-bold">{data?.totalPoints ?? 0}</p></div></section>
          {!data?.transactions?.length ? <div className="mt-6 rounded-2xl border border-border bg-white p-8 text-center"><h2 className="font-semibold text-ink">No reward points earned yet</h2><p className="mt-2 text-sm text-muted">Points will appear here after a verified recycling transaction is completed.</p></div>
            : <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-white shadow-sm"><h2 className="border-b border-border p-5 font-semibold text-ink">Reward history</h2><div className="divide-y divide-border">{data.transactions.map(reward => { const transaction = reward.transactionId; const listing = transaction?.listing; return <article key={reward._id} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-semibold text-ink">{listing?.title || 'Completed recycling transaction'}</h3><p className="mt-1 text-xs text-muted">{listing?.category || 'Category unavailable'}{transaction?.actualWeightKg != null ? ` · ${transaction.actualWeightKg} kg` : ''} · Allocated {reward.createdAt ? new Date(reward.createdAt).toLocaleDateString() : 'date unavailable'}</p></div><span className="font-bold text-forest">+{reward.points} points</span></article> })}</div></section>}
        </>}
  </main>
}
