export default function StatusBadge({ children, tone = 'green' }) {
  const colors = { green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', blue: 'bg-sky-50 text-sky-700', gray: 'bg-cream text-muted' }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${colors[tone]}`}>{children}</span>
}
