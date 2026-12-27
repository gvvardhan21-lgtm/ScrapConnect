import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { dashboardPath } from '../auth/routeHelpers.js'

export default function AccessDeniedPage(){const {user}=useAuth();return <main className="mx-auto max-w-2xl px-5 py-24 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-700"><ShieldAlert size={25}/></span><h1 className="mt-5 text-3xl font-bold text-ink">Access not available</h1><p className="mt-3 text-sm text-muted">This area is not available to your account.</p><Link to={dashboardPath(user?.role)} className="button-primary mt-7">Back to your dashboard</Link></main>}
