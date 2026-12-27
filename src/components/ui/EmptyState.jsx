import { PackageSearch } from 'lucide-react'

export default function EmptyState({ title, description, action }) {
  return <div className="flex flex-col items-center px-6 py-14 text-center"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-cream text-forest"><PackageSearch size={24}/></span><h3 className="mt-4 font-semibold text-ink">{title}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-muted">{description}</p>{action && <div className="mt-5">{action}</div>}</div>
}
