export default function AdminPagination({ page, pagination, loading, onPage }) {
  const pages = Math.max(pagination?.pages || 0, 1)
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted"><p>{pagination?.total || 0} records · Page {page} of {pages}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={page >= pages || loading} onClick={() => onPage(page + 1)} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40">Next</button></div></div>
}
