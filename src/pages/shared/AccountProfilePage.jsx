import { useEffect, useState } from 'react'
import { CalendarDays, Mail, Phone, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext.jsx'
import apiClient, { getApiErrorMessage } from '../../api/apiClient.js'
import DealerProfileSettings from './DealerProfileSettings.jsx'
import ChangePasswordForm from '../../components/account/ChangePasswordForm.jsx'

function ProfileField({ label, value, icon: Icon }) {
  return <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream text-forest"><Icon size={18} /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
        <p className="mt-2 break-words text-sm font-semibold text-ink">{value || 'Not provided'}</p>
      </div>
    </div>
  </div>
}

export default function AccountProfilePage() {
  const { user } = useAuth()
  if (user?.role === 'dealer') return <DealerProfileSettings />
  const [profile, setProfile] = useState(user)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadProfile() {
      try {
        const response = await apiClient.get('/auth/me')
        if (active) setProfile(response.data.data.account)
      } catch (requestError) {
        if (active) setError(getApiErrorMessage(requestError, 'Could not refresh your profile. Showing the account details from sign in.'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProfile()
    return () => { active = false }
  }, [])

  const createdDate = profile?.createdAt
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'long' }).format(new Date(profile.createdAt))
    : null

  return <div>
    <p className="text-xs font-bold uppercase tracking-[.15em] text-deep-forest">Account</p>
    <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Profile settings</h1>
        <p className="mt-2 text-sm text-muted">Review the account details associated with your ScrapConnect profile.</p>
      </div>
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-cream px-3 py-2 text-xs font-semibold capitalize text-forest"><ShieldCheck size={15} /> {profile?.role || user?.role || 'Account'}</span>
    </div>

    {loading && <div role="status" className="mt-6 rounded-xl bg-white px-4 py-3 text-sm text-muted shadow-sm">Refreshing account details…</div>}
    {error && <p role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{error}</p>}

    <section aria-label="Account details" className="mt-6 grid gap-4 sm:grid-cols-2">
      <ProfileField label="Full name" value={profile?.name || user?.name} icon={UserRound} />
      <ProfileField label="Email address" value={profile?.email || user?.email} icon={Mail} />
      <ProfileField label="Account role" value={profile?.role || user?.role} icon={ShieldCheck} />
      <ProfileField label="Account created" value={createdDate || 'Not available'} icon={CalendarDays} />
      {(profile?.phone || user?.phone) && <ProfileField label="Phone number" value={profile?.phone || user?.phone} icon={Phone} />}
    </section>

    <p className="mt-5 rounded-xl border border-border bg-white/70 px-4 py-3 text-xs leading-5 text-muted">
      Profile details are read-only in this version. The backend currently provides a profile read endpoint, but no profile update endpoint.
    </p>
    <ChangePasswordForm />
  </div>
}
