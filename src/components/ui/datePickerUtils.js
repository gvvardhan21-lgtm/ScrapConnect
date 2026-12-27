export function toUtcDateString(date) {
  return date.toISOString().slice(0, 10)
}

export function monthFromDateString(value) {
  if (!value) {
    const today = new Date()
    return { year: today.getUTCFullYear(), month: today.getUTCMonth() }
  }
  const [year, month] = value.split('-').map(Number)
  return { year, month: month - 1 }
}

export function shiftCalendarMonth({ year, month }, amount) {
  const next = new Date(Date.UTC(year, month + amount, 1))
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() }
}

export function getCalendarDays({ year, month }) {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay()
  const firstVisibleDay = new Date(Date.UTC(year, month, 1 - firstWeekday))
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstVisibleDay)
    date.setUTCDate(firstVisibleDay.getUTCDate() + index)
    return { value: toUtcDateString(date), day: date.getUTCDate(), inMonth: date.getUTCMonth() === month }
  })
}

export function isDateWithinBounds(value, minDate, maxDate) {
  return (!minDate || value >= minDate) && (!maxDate || value <= maxDate)
}

export function isValidDateRange(dateFrom, dateTo) {
  return !dateFrom || !dateTo || dateFrom <= dateTo
}

export function isOutsideCalendarTarget(target, trigger, popup) {
  return !trigger?.contains(target) && !popup?.contains(target)
}
