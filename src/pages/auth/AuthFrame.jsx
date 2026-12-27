import { ArrowLeft, Leaf, Recycle } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function AuthFrame({ eyebrow, title, description, children, footer }) {
  return <main className="min-h-[calc(100vh-76px)] bg-gradient-to-b from-paper to-white px-4 py-10 sm:px-6 sm:py-14">
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-border bg-white shadow-card lg:grid-cols-[.9fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-forest p-10 text-white lg:flex lg:flex-col lg:justify-between"><div className="absolute -right-24 -top-16 h-80 w-80 rounded-full border-[44px] border-white/5"/><div className="relative"><Link to="/" className="inline-flex items-center gap-2 text-lg font-bold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-champagne text-forest"><Leaf size={21}/></span>ScrapConnect</Link><p className="mt-20 text-xs font-bold uppercase tracking-[.18em] text-champagne">Better recycling starts here</p><h2 className="mt-4 max-w-sm text-4xl font-semibold leading-tight tracking-[-.04em]">Make room for a more circular future.</h2><p className="mt-5 max-w-sm text-sm leading-6 text-white/65">Connect with trusted recyclers and give useful materials a second life.</p></div><div className="relative flex items-center gap-3 text-sm text-white/70"><Recycle size={19} className="text-champagne"/>Every pickup moves us forward.</div></aside>
      <section className="p-6 sm:p-10 lg:p-12"><Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-forest lg:hidden"><ArrowLeft size={15}/> ScrapConnect</Link><div className="mx-auto max-w-md"><p className="mt-4 text-xs font-bold uppercase tracking-[.16em] text-deep-forest">{eyebrow}</p><h1 className="mt-2 text-3xl font-bold tracking-[-.04em] text-ink">{title}</h1><p className="mt-2 text-sm leading-6 text-muted">{description}</p><div className="mt-7">{children}</div>{footer&&<div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted">{footer}</div>}</div></section>
    </div>
  </main>
}
