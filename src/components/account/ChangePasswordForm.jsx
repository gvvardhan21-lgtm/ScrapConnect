import { useState } from 'react'
import { Eye, EyeOff, KeyRound, LoaderCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'

const emptyForm = { currentPassword: '', newPassword: '', confirmPassword: '' }
const inputClass = 'mt-1 w-full rounded-xl border border-border bg-white px-3 py-3 pr-11 text-sm text-ink outline-none focus:border-deep-forest focus:ring-2 focus:ring-deep-forest/15'

export default function ChangePasswordForm() {
  const navigate = useNavigate()
  const { clearSession } = useAuth()
  const [form, setForm] = useState(emptyForm)
  const [showPasswords, setShowPasswords] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function update(event) {
    setForm(value => ({ ...value, [event.target.name]: event.target.value }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    const newPasswordBytes = new TextEncoder().encode(form.newPassword).length
    if (form.newPassword.length < 8) {
      setError('New password must be at least 8 characters long.')
      return
    }
    if (newPasswordBytes > 72) {
      setError('New password must be no more than 72 UTF-8 bytes.')
      return
    }
    if (form.confirmPassword !== form.newPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    setLoading(true)
    try {
      await apiClient.patch('/auth/change-password', form)
      setForm(emptyForm)
      clearSession()
      navigate('/login', { replace: true, state: { message: 'Password changed. All existing sessions have been signed out. Sign in with your new password.' } })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not change your password. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream text-forest"><KeyRound size={18}/></span><div><h2 className="font-semibold text-ink">Change password</h2><p className="mt-1 text-sm text-muted">Changing your password signs out all existing sessions. Sign in again with the new password.</p></div></div><button type="button" onClick={() => setShowPasswords(value => !value)} aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted hover:text-forest">{showPasswords ? <EyeOff size={15}/> : <Eye size={15}/>} {showPasswords ? 'Hide passwords' : 'Show passwords'}</button></div>
    <form onSubmit={submit} className="mt-5 max-w-xl space-y-4">
      {[['currentPassword', 'Current password', 'current-password'], ['newPassword', 'New password', 'new-password'], ['confirmPassword', 'Confirm new password', 'new-password']].map(([name, label, autoComplete]) => <label key={name} className="block text-sm font-medium text-ink">{label}<input name={name} type={showPasswords ? 'text' : 'password'} autoComplete={autoComplete} required minLength={name === 'currentPassword' ? undefined : 8} maxLength={72} value={form[name]} onChange={update} className={inputClass}/></label>)}
      <p className="text-xs text-muted">Use at least 8 characters. The password has the same 72-byte maximum used by account registration.</p>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">{error}</p>}
      <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white transition hover:bg-deep-forest disabled:cursor-not-allowed disabled:opacity-60">{loading && <LoaderCircle size={16} className="animate-spin"/>}{loading ? 'Changing password…' : 'Change password'}</button>
    </form>
  </section>
}
