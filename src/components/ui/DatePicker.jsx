import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { getCalendarDays, isDateWithinBounds, isOutsideCalendarTarget, monthFromDateString, shiftCalendarMonth } from './datePickerUtils.js'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const monthFormatter = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const accessibleDateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'full', timeZone: 'UTC' })

export default function DatePicker({ label, value, onChange, minDate, maxDate }) {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => monthFromDateString(value))
  const [position, setPosition] = useState({ top: 0, left: 0, width: 304 })
  const triggerRef = useRef(null)
  const popupRef = useRef(null)

  function openCalendar() {
    setMonth(monthFromDateString(value))
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return undefined
    const placePopup = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.min(304, Math.max(220, window.innerWidth - 16))
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8)
      const below = rect.bottom + 8
      const estimatedHeight = 350
      const top = below + estimatedHeight <= window.innerHeight || rect.top < estimatedHeight + 16
        ? below
        : Math.max(8, rect.top - estimatedHeight - 8)
      setPosition({ top, left, width })
    }
    const onPointerDown = event => {
      if (isOutsideCalendarTarget(event.target, triggerRef.current, popupRef.current)) setOpen(false)
    }
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    placePopup()
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', placePopup)
    window.addEventListener('scroll', placePopup, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', placePopup)
      window.removeEventListener('scroll', placePopup, true)
    }
  }, [open])

  const monthLabel = monthFormatter.format(new Date(Date.UTC(month.year, month.month, 1)))
  const today = new Date().toISOString().slice(0, 10)
  const calendar = open && createPortal(
    <section
      ref={popupRef}
      role="dialog"
      aria-label={`${label} calendar`}
      className="fixed z-[100] rounded-2xl border border-border bg-white p-3 shadow-xl sm:p-4"
      style={{ top: position.top, left: position.left, width: position.width }}
    >
      <header className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setMonth(current => shiftCalendarMonth(current, -1))} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-xl text-forest transition hover:bg-cream focus-visible:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne"><ChevronLeft size={18}/></button>
        <h2 className="text-sm font-bold text-ink" aria-live="polite">{monthLabel}</h2>
        <button type="button" onClick={() => setMonth(current => shiftCalendarMonth(current, 1))} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-xl text-forest transition hover:bg-cream focus-visible:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne"><ChevronRight size={18}/></button>
      </header>
      <div className="mt-3 grid grid-cols-7 gap-1" aria-label={monthLabel}>
        {weekdays.map(day => <div key={day} className="grid h-8 place-items-center text-[11px] font-semibold text-muted">{day}</div>)}
        {getCalendarDays(month).map(day => {
          const selected = day.value === value
          const isToday = day.value === today
          const selectable = day.inMonth && isDateWithinBounds(day.value, minDate, maxDate)
          return <button
            key={day.value}
            type="button"
            aria-label={accessibleDateFormatter.format(new Date(`${day.value}T00:00:00.000Z`))}
            aria-pressed={selected}
            disabled={!selectable}
            onClick={() => { onChange(day.value); setOpen(false); triggerRef.current?.focus() }}
            className={`grid aspect-square w-full place-items-center rounded-xl text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne ${selected ? 'bg-emerald-ink font-bold text-white hover:bg-deep-forest' : day.inMonth ? 'text-ink hover:bg-cream focus-visible:bg-cream' : 'text-muted/40'} ${isToday && !selected ? 'border border-champagne font-bold' : 'border border-transparent'} disabled:cursor-default`}
          >{day.day}</button>
        })}
      </div>
      <p className="mt-3 border-t border-border pt-3 text-center text-[11px] text-muted">Dates are interpreted as UTC calendar days.</p>
    </section>,
    document.body,
  )

  return <div className="relative flex-1 text-xs font-semibold text-muted">
    <span className="block">{label}</span>
    <button
      ref={triggerRef}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={() => open ? setOpen(false) : openCalendar()}
      className="mt-1 flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-3 text-left text-sm font-normal text-ink outline-none transition hover:border-champagne focus-visible:border-emerald-ink focus-visible:ring-2 focus-visible:ring-champagne/60"
    >
      <span className={value ? '' : 'text-muted'}>{value ? dateFormatter.format(new Date(`${value}T00:00:00.000Z`)) : 'Select date'}</span>
      <CalendarDays size={17} className="shrink-0 text-forest" aria-hidden="true"/>
    </button>
    {calendar}
  </div>
}
