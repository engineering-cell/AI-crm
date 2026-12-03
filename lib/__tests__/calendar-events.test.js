import { describe, expect, it, vi } from 'vitest'
import { loadCalendarEvents } from '../calendar-events'

const start = new Date('2026-11-01T00:00:00Z')
const end = new Date('2027-03-01T00:00:00Z')

// A server holding `count` events, 1000 to a page. `failPage` answers with an error.
function server(count, { failPage, total = count } = {}) {
  return vi.fn(async (url) => {
    const q = new URL(url, 'http://x').searchParams
    const page = Number(q.get('page'))
    const limit = Number(q.get('limit'))
    expect(q.get('start')).toBe(start.toISOString())
    expect(q.get('end')).toBe(end.toISOString())
    if (page === failPage) return { success: false, error: 'nope' }
    const from = (page - 1) * limit
    const data = Array.from({ length: Math.max(0, Math.min(limit, count - from)) }, (_, i) => from + i)
    return { success: true, data, pagination: total == null ? undefined : { total } }
  })
}

describe('loadCalendarEvents', () => {
  it('needs one request when everything fits on a page', async () => {
    const get = server(12)
    expect(await loadCalendarEvents(get, start, end)).toHaveLength(12)
    expect(get).toHaveBeenCalledTimes(1)
    expect(await loadCalendarEvents(server(0), start, end)).toEqual([])
  })

  it('returns every event once, in order', async () => {
    const get = server(4132)
    expect(await loadCalendarEvents(get, start, end)).toEqual(Array.from({ length: 4132 }, (_, i) => i))
    expect(get).toHaveBeenCalledTimes(5)
    const exact = server(2000)
    expect(await loadCalendarEvents(exact, start, end)).toHaveLength(2000)
    expect(exact).toHaveBeenCalledTimes(2)
  })

  it('returns nothing rather than part of the calendar when a page fails', async () => {
    expect(await loadCalendarEvents(server(4132, { failPage: 1 }), start, end)).toBeNull()
    expect(await loadCalendarEvents(server(4132, { failPage: 3 }), start, end)).toBeNull()
  })

  it('still loads everything when the server sends no total', async () => {
    expect(await loadCalendarEvents(server(2500, { total: null }), start, end)).toHaveLength(2500)
  })
})
