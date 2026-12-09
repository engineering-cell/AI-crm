import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import CustomerCallbackSidebar from '../CustomerCallbackSidebar'

vi.mock('@/components/ui/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async () => ({
      success: true,
      data: { _id: 'c1', name: 'Falon Blanchard', notes: [{ _id: 'n1', text: 'Left a voicemail', createdAt: '2026-12-01T15:00:00Z' }] },
    })),
    put: vi.fn(async () => ({ success: true })),
    post: vi.fn(async () => ({ success: true })),
  },
}))

const row = { _id: 'c1', name: 'Falon Blanchard', phoneNumber: '+18327979369', callbackDayKey: '2026-11-30' }

describe('Callback report: edit a customer in place', () => {
  beforeEach(() => vi.clearAllMocks())

  it('saves a new callback date the same way the profile does, then refreshes the report', async () => {
    const onSaved = vi.fn()
    render(<CustomerCallbackSidebar row={row} onClose={() => {}} onSaved={onSaved} />)
    const input = screen.getByLabelText('Callback date')
    expect(input).toHaveValue('2026-11-30')
    fireEvent.change(input, { target: { value: '2026-12-18' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(api.put).toHaveBeenCalledWith('/api/customer/c1', { callbackDate: '2026-12-18' })
  })

  it('adds a note to the student and shows it first', async () => {
    render(<CustomerCallbackSidebar row={row} onClose={() => {}} onSaved={() => {}} />)
    await screen.findByText('Left a voicemail')
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Texted, will call Friday' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await screen.findByText('Texted, will call Friday')
    expect(api.post).toHaveBeenCalledWith('/api/customer/c1/notes', { text: 'Texted, will call Friday' })
    const texts = screen.getAllByText(/voicemail|Texted/).map((n) => n.textContent)
    expect(texts[0]).toBe('Texted, will call Friday')
  })

  it('clears the callback date', async () => {
    render(<CustomerCallbackSidebar row={row} onClose={() => {}} onSaved={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear callback date' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/api/customer/c1', { callbackDate: null }))
  })
})
