import { Bell, Leaf, Menu, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext.jsx'
import { useNavigate } from 'react-router-dom'

export default function DashboardNavbar({ role, onMenuClick }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const profilePath = `/${role}/profile`
  async function handleLogout() {
    try { await logout() } catch { /* Local credentials are cleared even if the API is unreachable. */ }
    navigate('/login', { replace: true, state: { message: 'You have been signed out.' } })
  }
  return <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur">
    <div className="flex h-[68px] items-center justify-between px-4 sm:px-7">
      <div className="flex items-center gap-3">
        <button onClick={onMenuClick} className="grid h-10 w-10 place-items-center rounded-xl text-forest hover:bg-paper md:hidden" aria-label="Toggle navigation"><Menu size={21} /></button>
        <Link to="/" className="flex items-center gap-2.5"><span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-champagne"><Leaf size={19}/></span><span className="font-bold tracking-tight text-forest">ScrapConnect</span></Link>
      </div>
      <div className="hidden w-full max-w-sm items-center gap-2 rounded-xl bg-paper px-3 py-2.5 md:flex" title="Dashboard search is not available yet"><Search size={17} className="text-muted"/><input aria-label="Dashboard search unavailable" placeholder="Search is unavailable" disabled className="w-full cursor-not-allowed bg-transparent text-sm outline-none placeholder:text-muted" /></div>
      <div className="flex items-center gap-2 sm:gap-3"><button aria-label="Notifications unavailable" title="Notifications are not available yet" disabled className="relative grid h-10 w-10 cursor-not-allowed place-items-center rounded-xl text-muted/60"><Bell size={19}/></button><div className="flex items-center gap-2.5 border-l border-border pl-3"><Link to={profilePath} aria-label={`Open ${role} profile settings`} title="Open profile settings" className="group flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl p-1.5 transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-forest/40"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cream text-xs font-bold text-forest transition-colors group-hover:bg-cream">{(user?.name || user?.businessName || 'SC').split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div><div className="hidden min-w-0 sm:block"><p className="max-w-36 truncate text-xs font-semibold text-ink group-hover:text-forest">{user?.name || user?.businessName || 'ScrapConnect'}</p><p className="text-[11px] capitalize text-muted">{role} account</p></div></Link><button onClick={handleLogout} className="ml-1 shrink-0 rounded-lg px-2 py-2 text-xs font-semibold text-forest hover:bg-paper sm:ml-2 sm:px-3" type="button">Sign out</button></div></div>
    </div>
  </header>
}
