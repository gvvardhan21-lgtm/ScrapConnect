import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0)
const date = value => value ? new Date(value).toLocaleDateString() : 'Date unavailable'

export default function DealerEarningsPage() {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setTransactions([])
    try {
      const { data } = await apiClient.get('/pickups/transactions')
      setTransactions(data.data.transactions || [])
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not load transaction history.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, retry])
  const total = transactions.reduce((sum, transaction) => sum + (Number(transaction.amount) || 0), 0)

  return <main className="mx-auto max-w-6xl">
    <p className="text-xs font-bold uppercase tracking-widest text-deep-forest">Dealer workspace</p>
    <h1 className="mt-2 text-2xl font-bold text-ink">Earnings and transactions</h1>
    <p className="mt-1 text-sm text-muted">Recorded collection transactions associated with your dealer account. This is not payment processing.</p>
    {loading ? <p role="status" className="mt-6 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={16} className="animate-spin"/>Loading transaction history…</p> : error ? <section role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold"><RefreshCw size={14}/>Retry</button></section> : <>
      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm"><p className="text-sm text-muted">Recorded transaction value</p><p className="mt-2 text-2xl font-bold text-forest">{money(total)}</p><p className="mt-1 text-xs text-muted">{transactions.length} completed transaction{transactions.length === 1 ? '' : 's'} · actual values recorded after pickup verification</p></section>
      {transactions.length === 0 ? <div className="mt-5 rounded-2xl border border-border bg-white"><EmptyState title="No completed transactions" description="Verified completed pickups will appear in this history." action={<Button to="/dealer/pickups">View pickup management</Button>}/></div> : <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-white shadow-sm"><div className="hidden overflow-x-auto md:block"><table className="w-full text-left"><thead className="bg-paper text-[10px] uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">Listing</th><th className="px-4 py-3">Collected weight</th><th className="px-4 py-3">Agreed rate</th><th className="px-4 py-3">Recorded amount</th><th className="px-4 py-3">Date</th></tr></thead><tbody className="divide-y divide-border">{transactions.map(transaction => <tr key={transaction._id}><td className="px-4 py-4 text-sm font-medium text-ink">{transaction.listing?.title || 'Listing unavailable'}</td><td className="px-4 py-4 text-sm text-muted">{transaction.actualWeightKg} kg</td><td className="px-4 py-4 text-sm text-muted">{money(transaction.pricePerKg)} / kg</td><td className="px-4 py-4 text-sm font-semibold text-forest">{money(transaction.amount)}</td><td className="px-4 py-4 text-xs text-muted">{date(transaction.createdAt)}</td></tr>)}</tbody></table></div><div className="divide-y divide-border md:hidden">{transactions.map(transaction => <article key={transaction._id} className="space-y-2 p-4"><h2 className="font-semibold text-ink">{transaction.listing?.title || 'Listing unavailable'}</h2><p className="text-xs text-muted">{transaction.actualWeightKg} kg · {money(transaction.pricePerKg)} / kg</p><p className="text-sm font-semibold text-forest">{money(transaction.amount)}</p><p className="text-xs text-muted">{date(transaction.createdAt)}</p></article>)}</div></div>}
    </>}
  </main>
}
