import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SendLessonListDialog from '../SendLessonListDialog'
import api from '@/lib/api'

vi.mock('@/lib/api', () => ({ default: { post: vi.fn(), get: vi.fn() } }))
vi.mock('@/lib/auth', () => ({ getEffectiveBranch: vi.fn(() => null) }))

const NY = 'America/New_York'
const lessons = [
  { _id: 'a', type: 'private', status: 'scheduled', startDateTime: '2099-12-14T17:00:00Z', endDateTime: '2099-12-14T17:50:00Z', teacherID: { name: 'Brian Booth' } },
  { _id: 'b', type: 'private', status: 'scheduled', startDateTime: '2099-12-14T16:10:00Z', endDateTime: '2099-12-14T17:00:00Z', teacherID: { name: 'Brian Booth' } },
]
const student = {
  _id: 'c1',
  name: 'Jeanine Gordon',
  email: 'jeanine@example.com',
  phoneNumber: '+12015550100',
  locationID: [{ _id: 'loc1', name: 'Dance With Me Fort Lee' }],
}

function open(props = {}) {
  const onSent = vi.fn()
  const onClose = vi.fn()
  render(<SendLessonListDialog open onClose={onClose} customer={student} lessons={lessons} timezone={NY} onSent={onSent} {...props} />)
  return { onSent, onClose }
}

describe('Send schedule dialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockResolvedValue({ success: true, data: [{ _id: 'loc1', name: 'Dance With Me Fort Lee', timezone: NY }] })
  })

  it('opens on Text with the lessons pre-filled, soonest first', () => {
    open()
    expect(screen.getByText('2 upcoming lessons for Jeanine Gordon')).toBeInTheDocument()
    const box = screen.getByLabelText('Message to +12015550100')
    expect(box.value).toBe(
      'Hi Jeanine, here are your lessons at Dance With Me Fort Lee:\n' +
        '• Mon, Dec 14 · 11:10 AM – 12:00 PM with Brian Booth\n' +
        '• Mon, Dec 14 · 12:00 PM – 12:50 PM with Brian Booth',
    )
  })

  it('sends the edited text through the SMS API for the student’s studio', async () => {
    api.post.mockResolvedValue({ success: true })
    const { onSent } = open()
    fireEvent.change(screen.getByLabelText('Message to +12015550100'), { target: { value: 'Edited list' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send text' }))
    await screen.findByText('Text sent to +12015550100.')
    expect(api.post).toHaveBeenCalledTimes(1)
    const [url, body, opts] = api.post.mock.calls[0]
    expect(url).toBe('/api/sms/send-one')
    expect(body).toMatchObject({ message: 'Edited list', scheduleNow: true, lead: { phoneNumber: '+12015550100', name: 'Jeanine Gordon', locationID: ['loc1'] } })
    expect(opts).toEqual({ headers: { 'x-location-id': 'loc1' } })
    expect(onSent).toHaveBeenCalledWith('sms')
  })

  it('sends an email with subject and body', async () => {
    api.post.mockResolvedValue({ success: true })
    open({ leadId: 'lead9' })
    fireEvent.click(screen.getByRole('tab', { name: 'Email' }))
    expect(screen.getByLabelText('Subject').value).toBe('Your lessons at Dance With Me Fort Lee')
    fireEvent.click(screen.getByRole('button', { name: 'Send email' }))
    await screen.findByText('Email sent to jeanine@example.com.')
    const [url, body] = api.post.mock.calls[0]
    expect(url).toBe('/api/email/send-one')
    expect(body.lead).toMatchObject({ _id: 'lead9', email: 'jeanine@example.com' })
    expect(body.subject).toBe('Your lessons at Dance With Me Fort Lee')
    expect(body.body).toMatch(/• Mon, Dec 14 · 11:10 AM – 12:00 PM with Brian Booth/)
  })

  it('shows the server’s reason when sending fails, and lets staff retry', async () => {
    api.post.mockResolvedValueOnce({ success: false, error: 'No Twilio number connected for this studio.' })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Send text' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No Twilio number connected for this studio.')
    expect(screen.getByRole('button', { name: 'Send text' })).toBeEnabled()
  })

  it('explains a missing permission', async () => {
    api.post.mockResolvedValueOnce({ success: false, status: 403 })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Send text' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to send texts.")
  })

  it('never sends twice on a double click', async () => {
    let resolve
    api.post.mockImplementation(() => new Promise((r) => { resolve = r }))
    open()
    const btn = screen.getByRole('button', { name: 'Send text' })
    fireEvent.click(btn)
    fireEvent.click(btn)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled())
    resolve({ success: true })
    await screen.findByText('Text sent to +12015550100.')
    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it('does not offer Text to a student who opted out, and opens on Email', () => {
    open({ customer: { ...student, smsOptOut: true } })
    expect(screen.getByLabelText('Subject')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Text' }))
    expect(screen.getByRole('alert')).toHaveTextContent('opted out of texts')
    expect(screen.queryByRole('button', { name: 'Send text' })).toBeDisabled()
  })

  it('blocks a student with no phone from Text', () => {
    open({ customer: { ...student, phoneNumber: '' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Text' }))
    expect(screen.getByRole('alert')).toHaveTextContent('no phone number')
  })

  it('blocks both channels for Do Not Contact', () => {
    open({ customer: { ...student, doNotContact: true } })
    expect(screen.getByRole('alert')).toHaveTextContent('Do Not Contact')
    fireEvent.click(screen.getByRole('tab', { name: 'Email' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Do Not Contact')
    expect(api.post).not.toHaveBeenCalled()
  })

  it('refuses a text longer than one message allows', () => {
    open()
    fireEvent.change(screen.getByLabelText('Message to +12015550100'), { target: { value: 'x'.repeat(1601) } })
    expect(screen.getByText(/too long for one text/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send text' })).toBeDisabled()
  })

  it('will not send an empty message', () => {
    open()
    fireEvent.change(screen.getByLabelText('Message to +12015550100'), { target: { value: '   ' } })
    expect(screen.getByRole('button', { name: 'Send text' })).toBeDisabled()
  })

  it('says so when there is nothing to send', () => {
    open({ lessons: [] })
    expect(screen.getByText(/no upcoming lessons in this list/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send (text|email)/ })).toBeNull()
  })

  it('looks up the studio name when the student record only has its id', async () => {
    api.get.mockResolvedValue({ success: true, data: [{ _id: 'other', name: 'Glen Rock' }, { _id: 'loc1', name: 'Fort Lee' }] })
    open({ customer: { ...student, locationID: ['loc1'] } })
    await waitFor(() => expect(screen.getByLabelText('Message to +12015550100').value).toMatch(/^Hi Jeanine, here are your lessons at Fort Lee:/))
  })

  it('names no studio for a student at several studios', async () => {
    api.get.mockResolvedValue({ success: true, data: [{ _id: 'loc1', name: 'Fort Lee' }, { _id: 'loc2', name: 'Glen Rock' }] })
    open({ customer: { ...student, locationID: ['loc1', 'loc2'] } })
    await waitFor(() => expect(api.get).toHaveBeenCalled())
    expect(screen.getByLabelText('Message to +12015550100').value).toMatch(/^Hi Jeanine, here are your lessons:/)
  })

  it('never carries a studio name over from the previous student', async () => {
    api.get.mockResolvedValue({ success: true, data: [{ _id: 'loc1', name: 'Fort Lee' }, { _id: 'loc2', name: 'Glen Rock' }] })
    const { rerender } = render(<SendLessonListDialog open onClose={() => {}} customer={{ ...student, locationID: ['loc1'] }} lessons={lessons} timezone={NY} />)
    await waitFor(() => expect(screen.getByLabelText('Message to +12015550100').value).toMatch(/at Fort Lee/))
    rerender(<SendLessonListDialog open onClose={() => {}} customer={{ ...student, name: 'Bo Two', locationID: ['loc1', 'loc2'] }} lessons={lessons} timezone={NY} />)
    await waitFor(() => expect(screen.getByLabelText('Message to +12015550100').value).toMatch(/^Hi Bo, here are your lessons:/))
  })

  it('writes each lesson in its own studio’s timezone, not the one being worked in', async () => {
    api.get.mockResolvedValue({ success: true, data: [{ _id: 'la', name: 'LA', timezone: 'America/Los_Angeles' }] })
    const laLesson = { ...lessons[0], locationID: 'la' }
    open({ lessons: [laLesson], customer: { ...student, locationID: ['la'] } })
    // 17:00 UTC is 9:00 AM in Los Angeles (the screen's own zone, New York, would say 12:00 PM).
    await waitFor(() => expect(screen.getByLabelText('Message to +12015550100').value).toMatch(/9:00 AM – 9:50 AM/))
  })

  it('leaves out holds, cancelled, completed, finished, imported lessons and to-dos', () => {
    const base = lessons[0]
    open({
      lessons: [
        base,
        { ...base, _id: 'h', status: 'held' },
        { ...base, _id: 'c', status: 'cancelled_no_charge' },
        { ...base, _id: 'd', status: 'completed' },
        { ...base, _id: 'p', startDateTime: '2020-01-01T10:00:00Z', endDateTime: '2020-01-01T10:50:00Z' },
        { ...base, _id: 'i', importBatchID: 'batch1' },
        { ...base, _id: 't', type: 'todo' },
      ],
    })
    expect(screen.getByText('1 upcoming lesson for Jeanine Gordon')).toBeInTheDocument()
  })

  it('sends as the studio staff are working in when the student belongs to it', async () => {
    const auth = await import('@/lib/auth')
    auth.getEffectiveBranch.mockReturnValueOnce('loc2')
    api.post.mockResolvedValue({ success: true })
    open({ customer: { ...student, locationID: ['loc1', 'loc2'] } })
    fireEvent.click(screen.getByRole('button', { name: 'Send text' }))
    await screen.findByText('Text sent to +12015550100.')
    expect(api.post.mock.calls[0][2]).toEqual({ headers: { 'x-location-id': 'loc2' } })
  })

  it('moves to Email once a still-loading student turns out to have opted out of texts', () => {
    const { rerender } = render(<SendLessonListDialog open onClose={() => {}} customer={null} lessons={lessons} timezone={NY} />)
    rerender(<SendLessonListDialog open onClose={() => {}} customer={{ ...student, smsOptOut: true }} lessons={lessons} timezone={NY} />)
    expect(screen.getByLabelText('Subject')).toBeInTheDocument()
  })

  it('keeps what staff typed when the studio name arrives later', async () => {
    let resolve
    api.get.mockImplementation(() => new Promise((r) => { resolve = r }))
    open({ customer: { ...student, locationID: ['loc1'] } })
    fireEvent.change(screen.getByLabelText('Message to +12015550100'), { target: { value: 'My own words' } })
    resolve({ success: true, data: [{ _id: 'loc1', name: 'Fort Lee' }] })
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.getByLabelText('Message to +12015550100').value).toBe('My own words')
  })
})
