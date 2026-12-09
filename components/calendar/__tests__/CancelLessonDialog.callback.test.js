import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import CancelLessonDialog from '../CancelLessonDialog'

const lesson = { title: 'Appointment', startDateTime: '2026-12-10T23:00:00Z' }

const open = (status, onConfirm) =>
  render(
    <CancelLessonDialog
      status={status}
      lesson={lesson}
      studentNames="Gregory Drapkin"
      studioTz="America/New_York"
      onClose={() => {}}
      onConfirm={onConfirm}
    />,
  )

describe('Cancel lesson: callback date', () => {
  it('sends the picked callback date with the cancellation', () => {
    const onConfirm = vi.fn()
    open('cancelled_no_charge', onConfirm)
    fireEvent.change(screen.getByLabelText(/Callback date/), { target: { value: '2026-12-15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel lesson' }))
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ callbackDate: '2026-12-15' }))
  })

  it('sends no callback date when left empty', () => {
    const onConfirm = vi.fn()
    open('cancelled_no_charge', onConfirm)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel lesson' }))
    expect(onConfirm.mock.calls[0][0]).not.toHaveProperty('callbackDate')
  })

  it('is not offered when marking a no-show', () => {
    const onConfirm = vi.fn()
    open('no_show_no_charge', onConfirm)
    expect(screen.queryByLabelText(/Callback date/)).toBeNull()
  })
})
