import { useState } from 'react'
import { ArrowUpRight, Leaf, Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import Container from '../ui/Container.jsx'
import Button from '../ui/Button.jsx'

const navigation = [
  { label: 'About us', to: '/#about-us' },
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'Materials', to: '/#materials' },
]

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="relative z-20 border-b border-border bg-paper/90 backdrop-blur-xl">
      <Container className="flex h-[76px] items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5" aria-label="ScrapConnect home" onClick={() => setMenuOpen(false)}>
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest text-champagne"><Leaf size={21} strokeWidth={2.4} /></span>
          <span className="text-lg font-bold tracking-[-0.04em] text-forest">scrap<span className="text-deep-forest">connect</span></span>
        </Link>

        <nav className="hidden items-center gap-9 md:flex" aria-label="Main navigation">
          {navigation.map((item) => <Link key={item.to} className="text-sm font-medium text-muted transition hover:text-forest" to={item.to}>{item.label}</Link>)}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link className="px-3 py-2 text-sm font-semibold text-forest transition hover:text-deep-forest" to="/login">Log in</Link>
          <Button to="/register/customer" className="!px-5 !py-3">Get started <ArrowUpRight size={16} /></Button>
        </div>

        <button className="grid h-10 w-10 place-items-center rounded-xl text-forest hover:bg-forest/5 md:hidden" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </Container>

      {menuOpen && (
        <div className="absolute inset-x-0 top-full border-b border-border bg-paper px-5 py-5 shadow-card md:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col gap-1" aria-label="Mobile navigation">
            {navigation.map((item) => <Link key={item.to} onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-3 text-sm font-medium text-ink hover:bg-white" to={item.to}>{item.label}</Link>)}
            <div className="mt-3 flex gap-3 border-t border-border pt-4">
              <Button variant="secondary" to="/login" className="flex-1" onClick={() => setMenuOpen(false)}>Log in</Button>
              <Button to="/register/customer" className="flex-1" onClick={() => setMenuOpen(false)}>Get started</Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
