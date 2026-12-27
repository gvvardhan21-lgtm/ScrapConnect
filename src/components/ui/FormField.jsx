export default function FormField({ label, htmlFor, hint, error, children }) {
  return <div><label htmlFor={htmlFor} className="mb-2 block text-sm font-semibold text-ink">{label}</label>{children}{error ? <p role="alert" className="mt-1.5 text-xs text-rose-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}</div>
}
