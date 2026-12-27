import test from 'node:test'
import assert from 'node:assert/strict'
import { getCalendarDays, isDateWithinBounds, isOutsideCalendarTarget, isValidDateRange, monthFromDateString, shiftCalendarMonth } from './datePickerUtils.js'

test('calendar month navigation crosses year boundaries using UTC months', () => {
  assert.deepEqual(shiftCalendarMonth({ year: 2026, month: 11 }, 1), { year: 2027, month: 0 })
  assert.deepEqual(shiftCalendarMonth({ year: 2027, month: 0 }, -1), { year: 2026, month: 11 })
  assert.deepEqual(monthFromDateString('2026-02-28'), { year: 2026, month: 1 })
})

test('calendar grid aligns Sunday-first and includes leap day without local timezone conversion', () => {
  const days = getCalendarDays({ year: 2028, month: 1 })
  assert.equal(days.length, 42)
  assert.equal(days.find(day => day.value === '2028-02-29')?.inMonth, true)
  assert.equal(days[0].value, '2028-01-30')
})

test('date selection enforces inclusive from/to bounds and validates applied ranges', () => {
  assert.equal(isDateWithinBounds('2026-12-10', '2026-12-10', '2026-12-20'), true)
  assert.equal(isDateWithinBounds('2026-12-21', '2026-12-10', '2026-12-20'), false)
  assert.equal(isValidDateRange('2026-12-10', '2026-12-20'), true)
  assert.equal(isValidDateRange('2026-12-21', '2026-12-20'), false)
})

test('outside click check keeps events inside the trigger or popup open', () => {
  const trigger = { contains: target => target === 'trigger-child' }
  const popup = { contains: target => target === 'calendar-child' }
  assert.equal(isOutsideCalendarTarget('trigger-child', trigger, popup), false)
  assert.equal(isOutsideCalendarTarget('calendar-child', trigger, popup), false)
  assert.equal(isOutsideCalendarTarget('outside', trigger, popup), true)
})
