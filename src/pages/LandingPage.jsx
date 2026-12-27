import { ArrowDown, ArrowRight, ArrowUpRight, BadgeCheck, Boxes, Cable, Check, ChevronRight, CircleDollarSign, Clock3, Leaf, Recycle, ShieldCheck, Sparkles, Truck, Wallet } from 'lucide-react'
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Container from '../components/ui/Container.jsx'
import SectionHeading from '../components/ui/SectionHeading.jsx'
import Button from '../components/ui/Button.jsx'

const categories = [
  { name: 'Metals', detail: 'Aluminium, copper, steel', icon: Boxes, tone: 'bg-cream text-forest' },
  { name: 'Electronics', detail: 'Devices, cables, e-waste', icon: Cable, tone: 'bg-champagne/35 text-deep-forest' },
  { name: 'Paper & cardboard', detail: 'Paper, cartons, packaging', icon: Recycle, tone: 'bg-paper text-forest' },
  { name: 'Plastics', detail: 'Sorted, recyclable plastics', icon: Sparkles, tone: 'bg-champagne/20 text-deep-forest' },
]

const steps = [
  { number: '01', title: 'List what you have', copy: 'Add a photo, choose a material, and tell us roughly how much you have.', icon: Boxes },
  { number: '02', title: 'Compare local offers', copy: 'Nearby verified dealers send clear quotations for your materials.', icon: CircleDollarSign },
  { number: '03', title: 'Book a pickup', copy: 'Choose an offer, set a time, and follow your collection in one place.', icon: Truck },
]

function HeroIllustration() {
  return (
    <div className="relative mx-auto aspect-[1.03/1] w-full max-w-[510px] animate-float">
      <div className="absolute inset-[5%] rounded-[2.5rem] bg-cream" />
      <div className="absolute inset-[13%] overflow-hidden rounded-[2rem] bg-gradient-to-br from-cream via-paper to-champagne">
        <div className="absolute -left-12 top-12 h-40 w-40 rounded-full bg-white/35 blur-2xl" />
        <div className="absolute -right-12 bottom-4 h-44 w-44 rounded-full bg-cream/30 blur-2xl" />
        <div className="absolute bottom-0 left-0 right-0 h-[32%] bg-cream/30" />
        <div className="absolute bottom-[22%] left-[16%] h-[42%] w-[34%] rotate-[-8deg] rounded-2xl border-[10px] border-deep-forest bg-gradient-to-br from-champagne to-paper shadow-xl">
          <div className="absolute inset-3 rounded-lg border-2 border-deep-forest" />
          <div className="absolute left-1/2 top-0 h-full w-1 -translate-x-1/2 bg-cream/70" />
        </div>
        <div className="absolute bottom-[20%] right-[14%] h-[38%] w-[30%] rotate-[8deg] rounded-2xl border-[8px] border-deep-forest bg-gradient-to-br from-paper to-champagne shadow-xl">
          <div className="absolute left-1/2 top-[12%] h-[76%] w-[2px] -translate-x-1/2 bg-cream" />
          <div className="absolute left-[12%] top-1/2 h-[2px] w-[76%] -translate-y-1/2 bg-cream" />
        </div>
        <div className="absolute bottom-[12%] left-[36%] grid h-20 w-20 place-items-center rounded-[1.65rem] bg-forest text-champagne shadow-xl sm:h-24 sm:w-24">
          <Recycle size={48} strokeWidth={1.7} />
        </div>
        <div className="absolute left-[12%] top-[14%] h-14 w-14 rounded-full border border-white/70 bg-white/35" />
        <div className="absolute right-[15%] top-[12%] text-forest/55"><Leaf size={34} /></div>
      </div>
      <div className="absolute left-0 top-[18%] flex items-center gap-3 rounded-2xl border border-white/80 bg-white/90 p-3.5 shadow-card backdrop-blur">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-champagne/60 text-forest"><BadgeCheck size={22} /></span>
        <span><span className="block text-xs text-muted">Local & verified</span><span className="block text-sm font-semibold text-ink">Trusted dealers</span></span>
      </div>
      <div className="absolute bottom-[11%] right-0 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-card backdrop-blur">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-cream text-deep-forest"><Wallet size={21} /></span>
        <span><span className="block text-xs text-muted">Every pickup</span><span className="block text-sm font-semibold text-ink">Earn reward points</span></span>
      </div>
    </div>
  )
}

function ProcessCard({ step }) {
  const Icon = step.icon
  return (
    <article className="group rounded-3xl border border-border bg-white p-6 transition duration-300 hover:-translate-y-1 hover:shadow-card sm:p-7">
      <div className="flex items-start justify-between">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cream text-forest transition group-hover:bg-champagne"><Icon size={22} /></span>
        <span className="text-xs font-bold tracking-[0.16em] text-deep-forest/55">{step.number}</span>
      </div>
      <h3 className="mt-7 text-lg font-semibold text-ink">{step.title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">{step.copy}</p>
    </article>
  )
}

export default function LandingPage() {
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) return

    const sectionId = decodeURIComponent(location.hash.slice(1))
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [location.pathname, location.hash])

  return (
    <main id="top">
      <section className="relative overflow-hidden pb-20 pt-12 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20">
        <div className="pointer-events-none absolute -right-28 top-0 h-96 w-96 rounded-full bg-cream blur-3xl" />
        <Container className="relative grid items-center gap-10 lg:grid-cols-[1.04fr_.96fr] lg:gap-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-white/75 px-3.5 py-2 text-xs font-semibold text-forest shadow-sm"><span className="h-2 w-2 rounded-full bg-cream" /> A smarter way to recycle</div>
            <h1 className="mt-6 text-[2.85rem] font-semibold leading-[1.04] tracking-[-0.06em] text-ink sm:text-6xl lg:text-[4.35rem]">Give your scrap a <span className="relative inline-block text-forest">second life.<span className="absolute -bottom-1 left-0 -z-10 h-3 w-full rounded-full bg-champagne/70" /></span></h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">Turn unused materials into real value. Find trusted local recyclers, compare fair offers, and make every pickup count.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button href="#get-started" className="!px-6 !py-3.5">List your scrap <ArrowRight size={17} /></Button>
              <Button href="#how-it-works" variant="secondary" className="!px-6 !py-3.5">See how it works <ArrowDown size={16} /></Button>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs font-medium text-muted">
              <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-deep-forest" /> Verified local dealers</span>
              <span className="flex items-center gap-2"><Check size={16} className="text-deep-forest" /> Clear, upfront offers</span>
            </div>
          </div>
          <HeroIllustration />
        </Container>
        <Container className="relative mt-6 sm:mt-10">
          <div className="grid grid-cols-2 gap-3 rounded-3xl border border-border bg-white/80 p-5 shadow-sm sm:grid-cols-4 sm:gap-0 sm:p-6">
            {[
              ['3 simple steps', 'From listing to pickup'],
              ['Local network', 'Dealers near you'],
              ['Fair quotations', 'Compare before choosing'],
              ['Rewards included', 'Good for you & earth'],
            ].map(([value, label], index) => <div className={`px-2 py-2 sm:px-5 ${index > 0 ? 'sm:border-l sm:border-border' : ''}`} key={value}><p className="text-base font-semibold tracking-tight text-forest sm:text-lg">{value}</p><p className="mt-1 text-xs text-muted">{label}</p></div>)}
          </div>
        </Container>
      </section>

      <section id="about-us" className="scroll-mt-20 border-y border-border bg-white py-16 sm:py-20">
        <Container className="grid items-center gap-10 lg:grid-cols-[.85fr_1.15fr]">
          <SectionHeading align="left" eyebrow="Less waste, more worth" title="Recycling that works for real life." description="ScrapConnect brings the people, prices, and pickup together—so useful materials stay in the loop and out of landfills." />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl bg-paper p-6 sm:col-span-2 sm:flex sm:items-center sm:gap-5"><div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-champagne/70 text-forest"><Recycle size={26} /></div><div className="mt-4 sm:mt-0"><h3 className="font-semibold text-ink">One simple place to get started</h3><p className="mt-1 text-sm leading-6 text-muted">Create a listing in minutes and let nearby dealers come to you with offers.</p></div></div>
            <div className="rounded-3xl bg-cream p-6"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-deep-forest"><CircleDollarSign size={22} /></div><h3 className="mt-5 font-semibold text-ink">Know what it’s worth</h3><p className="mt-2 text-sm leading-6 text-muted">Understand the estimate, then compare real dealer quotations.</p></div>
            <div className="rounded-3xl bg-cream p-6"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-deep-forest"><Clock3 size={22} /></div><h3 className="mt-5 font-semibold text-ink">Stay in the loop</h3><p className="mt-2 text-sm leading-6 text-muted">Keep your pickup details and progress together in one dashboard.</p></div>
          </div>
        </Container>
      </section>

      <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-24">
        <Container>
          <SectionHeading eyebrow="Easy as one, two, three" title="A better recycling journey starts here" description="No guesswork, no chasing around. Just a clear path from your materials to their next use." />
          <div className="mt-10 grid gap-4 md:grid-cols-3 sm:mt-14">{steps.map((step) => <ProcessCard key={step.number} step={step} />)}</div>
        </Container>
      </section>

      <section id="materials" className="scroll-mt-20 bg-white py-16 sm:py-20">
        <Container>
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <SectionHeading align="left" eyebrow="What can you recycle?" title="Many materials. One easy start." description="Choose a category when you list. You can add details and a photo to help dealers make the right offer." />
            <a href="#get-started" className="mb-1 inline-flex w-fit items-center gap-2 text-sm font-semibold text-forest hover:text-deep-forest">Explore all materials <ChevronRight size={17} /></a>
          </div>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{categories.map(({ name, detail, icon: Icon, tone }) => <article key={name} className="rounded-3xl border border-border p-5 transition duration-300 hover:-translate-y-1 hover:shadow-card"><span className={`grid h-12 w-12 place-items-center rounded-2xl ${tone}`}><Icon size={23} /></span><h3 className="mt-5 font-semibold text-ink">{name}</h3><p className="mt-1 text-sm text-muted">{detail}</p></article>)}</div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container>
          <div className="relative overflow-hidden rounded-[2rem] bg-forest px-6 py-10 text-center text-white sm:px-12 sm:py-14">
            <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full border-[40px] border-white/5" />
            <div className="pointer-events-none absolute -bottom-40 -left-20 h-72 w-72 rounded-full border-[40px] border-white/5" />
            <div className="relative mx-auto max-w-2xl" id="get-started">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne">Small action, lasting impact</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Ready to turn scrap into something better?</h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/70 sm:text-base">Start with one listing. Find a recycler nearby and make room for a more circular future.</p>
              <Button href="#top" className="mt-7 !bg-champagne !text-forest hover:!bg-white">Get started <ArrowUpRight size={16} /></Button>
            </div>
          </div>
        </Container>
      </section>
    </main>
  )
}
