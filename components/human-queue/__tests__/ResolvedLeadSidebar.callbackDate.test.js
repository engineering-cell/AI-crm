import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ResolvedLeadSidebar from '../ResolvedLeadSidebar'

// The sidebar saves a real callback date (the one the Callback Report reads), including on a
// callback that is already pending with none.

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async () => ({
      success: true,
      data: { lead: { _id: 'lead1', name: 'Virginia Voss', stage: 'new', notes: [] }, pendingCallback: { _id: 'cb1', status: 'pending', scheduledTime: null } },
    })),
    post: vi.fn(async () => ({
      success: true,
      data: { _id: 'cb1', status: 'pending', callbackDate: '2026-12-04T17:00:00.000Z', callbackDayKey: '2026-12-04' },
    })),
  },
}))
vi.mock('@/components/ui/toast', () => {
  const toast = { success: vi.fn(), error: vi.fn() }
  return { useToast: () => toast, toast }
})
vi.mock('@/lib/lead-stages', () => ({
  useLeadStages: () => ({ stages: [] }),
  formatLeadStageLabel: (v) => v,
  getLeadStageColor: () => '#000',
}))
import api from '@/lib/api'

describe('Callback date in the lead sidebar', () => {
  it('sets a date on a pending callback that has none', async () => {
    render(<ResolvedLeadSidebar open onClose={() => {}} profileId="cb1" apiBase="/api/callback-requests" canManage />)

    expect(await screen.findByText('No callback date yet')).toBeTruthy()
    const save = screen.getByRole('button', { name: 'Save callback date' })
    expect(save).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Callback date'), { target: { value: '2026-12-04' } })
    fireEvent.click(save)

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/callback-requests/cb1/callback', { callbackDate: '2026-12-04' }))
    expect(await screen.findByText(/^Callback date .*4/)).toBeTruthy()
  })
})
