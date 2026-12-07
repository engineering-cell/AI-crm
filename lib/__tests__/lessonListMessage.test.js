import { describe, it, expect } from 'vitest'
import { buildLessonListMessage, channelBlockReason, formatLessonLine, sortLessons, upcomingLessonsToSend } from '../lessonListMessage'

describe('upcomingLessonsToSend', () => {
  const now = new Date('2026-12-07T20:00:00Z') // Dec 7, 3:00 PM New York
  const at = (start, end, extra = {}) => ({ _id: start, status: 'scheduled', startDateTime: start, endDateTime: end, ...extra })

  it('keeps scheduled lessons that have not finished, including one later today', () => {
    const later = at('2026-12-07T22:00:00Z', '2026-12-07T22:50:00Z')
    const tomorrow = at('2026-12-08T15:00:00Z', '2026-12-08T15:50:00Z')
    expect(upcomingLessonsToSend([later, tomorrow], now)).toEqual([later, tomorrow])
  })

  it('drops a lesson that already ended earlier today, even if still marked scheduled', () => {
    expect(upcomingLessonsToSend([at('2026-12-07T14:00:00Z', '2026-12-07T14:50:00Z')], now)).toEqual([])
  })

  it('keeps a lesson that is in progress right now', () => {
    expect(upcomingLessonsToSend([at('2026-12-07T19:40:00Z', '2026-12-07T20:30:00Z')], now)).toHaveLength(1)
  })

  it('drops holds, cancellations, no-shows, completed, imports and to-dos', () => {
    const f = '2026-12-09T15:00:00Z', e = '2026-12-09T15:50:00Z'
    const out = upcomingLessonsToSend([
      at(f, e, { status: 'held' }),
      at(f, e, { status: 'cancelled_charged' }),
      at(f, e, { status: 'no_show' }),
      at(f, e, { status: 'completed' }),
      at(f, e, { importBatchID: 'b1' }),
      at(f, e, { type: 'todo' }),
      at(f, e, { todoID: 't1' }),
    ], now)
    expect(out).toEqual([])
  })
})

describe('per-lesson studio timezone', () => {
  it('formats each lesson in its own studio zone, falling back to the screen zone', () => {
    const ny = { _id: 'n', startDateTime: '2026-12-14T17:00:00Z', endDateTime: '2026-12-14T17:50:00Z', locationID: 'ny' }
    const la = { _id: 'l', startDateTime: '2026-12-15T17:00:00Z', endDateTime: '2026-12-15T17:50:00Z', locationID: 'la' }
    const zones = { la: 'America/Los_Angeles' }
    const { sms } = buildLessonListMessage({ studentName: 'A', lessons: [ny, la], timezone: 'America/New_York', timezoneOf: (l) => zones[l.locationID] })
    expect(sms).toContain('• Mon, Dec 14 · 12:00 PM – 12:50 PM')
    expect(sms).toContain('• Tue, Dec 15 · 9:00 AM – 9:50 AM')
  })
})

const NY = 'America/New_York'
// Dec 14 2026, 12:00–12:50 PM and 11:10 AM–12:00 PM in New York (EST = UTC-5).
const noon = { _id: 'a', type: 'private', startDateTime: '2026-12-14T17:00:00Z', endDateTime: '2026-12-14T17:50:00Z', teacherID: { name: 'Brian Booth' } }
const early = { _id: 'b', type: 'private', startDateTime: '2026-12-14T16:10:00Z', endDateTime: '2026-12-14T17:00:00Z', teacherID: { name: 'Brian Booth' } }

describe('formatLessonLine', () => {
  it('shows day, time range and teacher in the studio timezone', () => {
    expect(formatLessonLine(noon, NY)).toBe('Mon, Dec 14 · 12:00 PM – 12:50 PM with Brian Booth')
  })

  it('uses the studio timezone, not the browser one', () => {
    // The same instant is 9:00 AM in Los Angeles.
    expect(formatLessonLine(noon, 'America/Los_Angeles')).toMatch(/^Mon, Dec 14 · 9:00 AM – 9:50 AM/)
  })

  it('names a group class and leaves out a missing teacher', () => {
    const group = { type: 'lesson', title: 'Salsa Basics', startDateTime: noon.startDateTime, endDateTime: noon.endDateTime }
    expect(formatLessonLine(group, NY)).toBe('Mon, Dec 14 · 12:00 PM – 12:50 PM (Salsa Basics)')
  })

  it('joins co-teachers when there is no main teacher', () => {
    const co = { ...noon, teacherID: null, teacherIDs: [{ name: 'Ana' }, { name: 'Luis' }] }
    expect(formatLessonLine(co, NY)).toMatch(/with Ana & Luis$/)
  })

  it('copes with a lesson that has no end time', () => {
    expect(formatLessonLine({ ...noon, endDateTime: null }, NY)).toBe('Mon, Dec 14 · 12:00 PM with Brian Booth')
  })
})

describe('buildLessonListMessage', () => {
  it('lists lessons soonest first, whatever order the screen used (New to Old)', () => {
    const { sms, count } = buildLessonListMessage({ studentName: 'Jeanine Gordon', studioName: 'Dance With Me Fort Lee', lessons: [noon, early], timezone: NY })
    expect(count).toBe(2)
    expect(sms).toBe(
      'Hi Jeanine, here are your lessons at Dance With Me Fort Lee:\n' +
        '• Mon, Dec 14 · 11:10 AM – 12:00 PM with Brian Booth\n' +
        '• Mon, Dec 14 · 12:00 PM – 12:50 PM with Brian Booth',
    )
  })

  it('uses singular wording for one lesson and works without a studio name', () => {
    const { sms, subject } = buildLessonListMessage({ studentName: 'Asra Warsi', lessons: [noon], timezone: NY })
    expect(sms.startsWith('Hi Asra, here is your lesson:')).toBe(true)
    expect(subject).toBe('Your lesson')
  })

  it('builds an email with a subject, greeting and sign-off', () => {
    const { subject, emailBody } = buildLessonListMessage({ studentName: 'Jeanine Gordon', studioName: 'Fort Lee', lessons: [noon, early], timezone: NY })
    expect(subject).toBe('Your lessons at Fort Lee')
    expect(emailBody).toMatch(/^Hi Jeanine,\n\nHere are your lessons at Fort Lee:\n\n• Mon, Dec 14 · 11:10 AM/)
    expect(emailBody).toMatch(/reply to this email\.\n\nSee you soon!$/)
  })

  it('greets without a name when the student has none', () => {
    expect(buildLessonListMessage({ studentName: '', lessons: [noon], timezone: NY }).sms.startsWith('Hi, here is')).toBe(true)
  })

  it('skips entries without a date', () => {
    expect(sortLessons([noon, { _id: 'x' }, null]).map((l) => l._id)).toEqual(['a'])
  })
})

describe('channelBlockReason', () => {
  const ok = { name: 'A', phoneNumber: '+12015550100', email: 'a@example.com' }
  it('allows both channels for a reachable student', () => {
    expect(channelBlockReason(ok, 'sms')).toBeNull()
    expect(channelBlockReason(ok, 'email')).toBeNull()
  })
  it('blocks text without a phone or after opting out', () => {
    expect(channelBlockReason({ ...ok, phoneNumber: '' }, 'sms')).toMatch(/no phone/)
    expect(channelBlockReason({ ...ok, smsOptOut: true }, 'sms')).toMatch(/opted out of texts/)
    expect(channelBlockReason({ ...ok, smsOptOut: true }, 'email')).toBeNull()
  })
  it('blocks email without an address or after unsubscribing', () => {
    expect(channelBlockReason({ ...ok, email: '' }, 'email')).toMatch(/no email/)
    expect(channelBlockReason({ ...ok, emailUnsubscribed: true }, 'email')).toMatch(/unsubscribed/)
  })
  it('blocks everything for Do Not Contact', () => {
    expect(channelBlockReason({ ...ok, doNotContact: true }, 'sms')).toMatch(/Do Not Contact/)
    expect(channelBlockReason({ ...ok, doNotContact: true }, 'email')).toMatch(/Do Not Contact/)
  })
})
