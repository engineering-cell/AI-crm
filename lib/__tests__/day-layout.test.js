import { describe, expect, test } from 'vitest'
import { layoutDayEvents } from '@/lib/day-layout'

const at = (time) => new Date(`2026-11-17T${time}:00Z`)
const event = (id, start, end, status = 'scheduled') => ({ id, start: at(start), end: at(end), extendedProps: { effectiveStatus: status } })
const place = (...events) =>
  Object.fromEntries(layoutDayEvents(events).map((e) => [e.id, [e.depth, e.lane, e.totalLanes]]))

describe('day column layout: [depth, lane, lanes]', () => {
  test('back-to-back bookings take the full width', () => {
    expect(place(event('a', '13:00', '13:50'), event('b', '13:50', '14:40'))).toEqual({ a: [0, 0, 1], b: [0, 0, 1] })
  })

  test('the same start time sits side by side', () => {
    expect(place(event('a', '13:00', '13:50'), event('b', '13:00', '13:50'))).toEqual({ a: [0, 0, 2], b: [0, 1, 2] })
  })

  test('a later start is layered over the earlier booking', () => {
    expect(place(event('a', '13:00', '13:50'), event('b', '13:25', '14:15'), event('c', '14:00', '14:50'))).toEqual({
      a: [0, 0, 1], b: [1, 0, 1], c: [2, 0, 1],
    })
  })

  test('starts only a few minutes apart sit side by side, so neither name is covered', () => {
    expect(place(event('a', '13:00', '13:50'), event('b', '13:10', '14:00'))).toEqual({ a: [0, 0, 2], b: [0, 1, 2] })
  })

  test('a later booking can be layered over a side-by-side pair', () => {
    const out = place(event('a', '13:00', '13:50'), event('b', '13:00', '13:50'), event('c', '13:30', '14:20'))
    expect(out.c).toEqual([1, 0, 1])
  })

  test('a cancelled booking stays behind the one that took its slot', () => {
    const out = layoutDayEvents([event('x', '13:00', '13:50', 'cancelled_no_charge'), event('a', '13:00', '13:50')])
    expect(out.map((e) => [e.id, e.lane, e.totalLanes, e.isPeekingBehind])).toEqual([['a', 0, 1, false], ['x', 0, 1, true]])
  })
})
