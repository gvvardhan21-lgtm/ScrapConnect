import { Outlet } from 'react-router-dom'
import SiteHeader from './SiteHeader.jsx'
import SiteFooter from './SiteFooter.jsx'

export default function SiteLayout() {
  return (
    <div className="min-h-screen overflow-hidden bg-paper text-ink">
      <SiteHeader />
      <Outlet />
      <SiteFooter />
    </div>
  )
}
