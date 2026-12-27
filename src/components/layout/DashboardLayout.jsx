import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import DashboardNavbar from './DashboardNavbar.jsx'
import DashboardSidebar from './DashboardSidebar.jsx'
import DashboardFooter from './DashboardFooter.jsx'

export default function DashboardLayout({ role = 'customer' }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  return <div className="min-h-screen bg-paper text-ink">
    <DashboardNavbar onMenuClick={() => setSidebarOpen((open) => !open)} role={role} />
    <div className="mx-auto flex max-w-[1600px]">
      <DashboardSidebar role={role} open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />
      {sidebarOpen && <button aria-label="Close navigation" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-20 bg-ink/30 md:hidden" />}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-7 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-6xl"><Outlet /><DashboardFooter /></div>
      </main>
    </div>
  </div>
}
