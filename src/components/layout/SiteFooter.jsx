import { ArrowUpRight, Leaf } from 'lucide-react'
import Container from '../ui/Container.jsx'

export default function SiteFooter() {
  return (
    <footer className="bg-deep-forest text-white">
      <Container className="py-12 sm:py-14">
        <div className="flex flex-col justify-between gap-9 border-b border-white/15 pb-10 sm:flex-row sm:items-end">
          <div className="max-w-lg">
            <a href="#top" className="inline-flex items-center gap-2.5 text-lg font-bold tracking-[-0.04em]" aria-label="ScrapConnect home">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-champagne text-forest"><Leaf size={19} /></span>
              scrapconnect
            </a>
            <p className="mt-4 text-sm leading-6 text-white/65">Making responsible recycling easier, more rewarding, and closer to home.</p>
          </div>
          <a href="#get-started" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-champagne transition hover:text-white">Start recycling <ArrowUpRight size={16} /></a>
        </div>
        <div className="flex flex-col gap-3 pt-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 ScrapConnect. A cleaner loop starts here.</span>
          <div className="flex gap-5"><a href="#privacy" className="hover:text-white">Privacy</a><a href="#terms" className="hover:text-white">Terms</a></div>
        </div>
      </Container>
    </footer>
  )
}
