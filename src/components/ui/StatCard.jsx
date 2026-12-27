export default function StatCard({ label, value, note, icon: Icon, tone = 'green' }) {
  const tones = { green: 'bg-cream text-forest', blue: 'bg-cream text-deep-forest', lime: 'bg-cream text-deep-forest', orange: 'bg-cream text-deep-forest' }
  return <article className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start justify-between"><p className="text-sm font-medium text-muted">{label}</p><span className={`grid h-10 w-10 place-items-center rounded-xl ${tones[tone]}`}><Icon size={19}/></span></div><p className="mt-4 text-2xl font-bold tracking-tight text-ink">{value}</p><p className="mt-1 text-xs text-muted">{note}</p></article>
}
