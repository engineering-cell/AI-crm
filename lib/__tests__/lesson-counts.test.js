import { describe, expect, test } from 'vitest'
import { countLessons, lessonKind } from '@/lib/lesson-counts'

const event = (type, { serviceType, status = 'scheduled', title = '', isTodo = false } = {}) => ({
  extendedProps: {
    isTodo,
    effectiveStatus: status,
    raw: { type, title, calendarServiceID: serviceType ? { type: serviceType } : undefined },
  },
})

describe('calendar lesson counts', () => {
  test('a day: meeting, privates, an intro and a group class', () => {
    const day = [
      event('event', { isTodo: true }),
      ...Array.from({ length: 7 }, () => event('private', { serviceType: 'private' })),
      event('trial', { serviceType: 'intro' }),
      event('lesson', { serviceType: 'group' }),
    ]
    expect(countLessons(day)).toEqual({ private: 7, intro: 1, group: 1 })
  })

  test('cancelled lessons and no-charge no-shows are not counted; a charged no-show is', () => {
    const statuses = ['cancelled', 'cancelled_charged', 'cancelled_no_charge', 'no_show_no_charge', 'no_show_charged', 'completed']
    expect(countLessons(statuses.map((status) => event('private', { status }))).private).toBe(2)
  })

  test('the service type wins over the event type, as in the Lessons Taught report', () => {
    expect(lessonKind(event('private', { serviceType: 'intro' }))).toBe('intro')
    expect(lessonKind(event('private', { serviceType: 'group' }))).toBe('group')
    expect(lessonKind(event('lesson', { serviceType: 'private' }))).toBe('private')
    expect(lessonKind(event('private', { serviceType: 'todo' }))).toBe(null)
  })

  test('events with no service', () => {
    expect(lessonKind(event('trial'))).toBe('intro')
    expect(lessonKind(event('trial', { title: 'private_lesson — Ana' }))).toBe('private')
    expect(lessonKind(event('trial', { title: 'group_class — Ana' }))).toBe('group')
    expect(lessonKind(event('lesson'))).toBe('group')
    expect(lessonKind(event('private'))).toBe('private')
  })
})
