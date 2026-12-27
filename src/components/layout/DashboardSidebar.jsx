import { BadgeIndianRupee, CalendarDays, ChartNoAxesCombined, CircleHelp, ClipboardList, Gift, LayoutDashboard, Leaf, Settings, ShoppingBag, UserRound, WalletCards } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const groups = {
  customer: [
    { title: 'WORKSPACE', items: [['Overview', '/customer', LayoutDashboard], ['My listings', '/customer/listings', ClipboardList], ['Dealer quotations', '/customer/quotations', BadgeIndianRupee], ['Pickup tracking', '/customer/pickups', CalendarDays], ['Complaints & support', '/customer/complaints', CircleHelp]] },
    { title: 'YOUR IMPACT', items: [['Rewards & impact', '/customer/rewards', Leaf], ['Profile settings', '/customer/profile', UserRound]] },
  ],
  dealer: [{ title: 'WORKSPACE', items: [['Overview', '/dealer', LayoutDashboard], ['Available listings', '/dealer/listings', ShoppingBag], ['My quotations', '/dealer/quotations', BadgeIndianRupee], ['Pickup management', '/dealer/pickups', CalendarDays], ['Earnings', '/dealer/earnings', WalletCards], ['Complaints & support', '/dealer/complaints', CircleHelp], ['Dealer profile', '/dealer/profile', UserRound]] }],
  admin: [{ title: 'ADMINISTRATION', items: [['Overview', '/admin', LayoutDashboard], ['Customers', '/admin/customers', UserRound], ['Dealers', '/admin/dealers', UserRound], ['Dealer verification', '/admin/dealer-verification', BadgeIndianRupee], ['Scrap listings', '/admin/listings', ClipboardList], ['Pickups', '/admin/pickups', CalendarDays], ['Transactions', '/admin/transactions', WalletCards], ['Complaints', '/admin/complaints', CircleHelp], ['Scrap categories', '/admin/categories', Settings], ['Scrap prices', '/admin/scrap-prices', BadgeIndianRupee], ['Reward rules', '/admin/reward-rules', Gift], ['Environmental analytics', '/admin/analytics', ChartNoAxesCombined]] }],
}

export default function DashboardSidebar({ role = 'customer', open, onNavigate }) {
  return <aside className={`${open ? 'translate-x-0' : '-translate-x-full'} fixed bottom-0 left-0 top-[68px] z-30 flex w-[260px] shrink-0 flex-col border-r border-border bg-white px-4 py-6 transition-transform md:sticky md:top-[68px] md:h-[calc(100vh-68px)] md:translate-x-0`}>
    <div className="min-h-0 flex-1 overflow-y-auto pb-4">
      {groups[role].map((group) => <section key={group.title} className="mb-7"><p className="mb-3 px-3 text-[10px] font-bold tracking-[.16em] text-muted">{group.title}</p><nav className="space-y-1">{group.items.map(([label, to, Icon]) => <NavLink key={to} end={to === `/${role}`} onClick={onNavigate} to={to} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-forest text-white shadow-sm' : 'text-muted hover:bg-cream hover:text-forest'}`}><Icon size={18}/>{label}</NavLink>)}</nav></section>)}
    </div>
    <div className="shrink-0 rounded-2xl bg-forest p-4 text-white"><p className="flex items-center gap-2 text-xs font-semibold"><CircleHelp size={15} className="text-champagne"/> Need a hand?</p><p className="mt-2 text-[11px] leading-5 text-white/65">Our recycling support team is here to help.</p><button className="mt-3 text-xs font-semibold text-champagne hover:text-white">Visit help center →</button></div>
  </aside>
}
