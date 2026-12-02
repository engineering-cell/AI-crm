import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import AssignMembershipForm from '../AssignMembershipForm'

// A one-time membership can be sent to the studio's card reader.

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/wallet/')) return { success: true, data: { balance: 0 } }
      if (url.startsWith('/api/membership')) {
        return { success: true, data: [{ _id: 'm1', membershipName: 'Recurring Monthly Membership', price: 199, durationDays: 30 }] }
      }
      if (url.startsWith('/api/payments/stripe/readers')) {
        return { success: true, data: [{ _id: 'r1', label: 'Front desk' }, { _id: 'r2', label: 'Studio B' }] }
      }
      return { success: true, data: [] }
    }),
    post: vi.fn(async () => ({ success: true, data: { pending: true, terminalPayment: { _id: 'pay1' } } })),
  },
}))
const processor = vi.hoisted(() => ({ provider: 'stripe' }))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ ready: true, provider: processor.provider }) }))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toast: toasts, useToast: () => toasts }))
vi.mock('@/app/settings/payments/clover/useCloverConnection', () => ({ resolveLocationID: (id) => id }))

async function pickMembership(onSuccess = () => {}) {
  render(<AssignMembershipForm customerID="c1" locationID="loc1" onSuccess={onSuccess} onCancel={() => {}} />)
  const option = await screen.findByRole('option', { name: /Recurring Monthly Membership/ })
  fireEvent.change(option.closest('select'), { target: { value: 'm1' } })
}

describe('AssignMembershipForm: terminal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    processor.provider = 'stripe'
  })

  it('needs a reader chosen, then sends it with the sale', async () => {
    await pickMembership()
    fireEvent.click(await screen.findByRole('button', { name: 'Terminal' }))

    const readerOption = await screen.findByRole('option', { name: /Studio B/ })
    const submit = screen.getByRole('button', { name: 'Assign Membership' })
    expect(submit).toBeDisabled()
    // Charged on the spot, so there is no payment date to back-date.
    expect(screen.queryByLabelText('Payment date')).toBeNull()

    fireEvent.change(readerOption.closest('select'), { target: { value: 'r2' } })
    expect(submit).toBeEnabled()
    fireEvent.click(submit)

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/customer-membership', expect.anything()))
    const [, body] = api.post.mock.calls.find(([url]) => url === '/api/customer-membership')
    expect(body.billingType).toBe('one_time')
    expect(body.billing).toMatchObject({ method: 'terminal', deviceID: 'r2' })
  })

  it('is not offered for a flexible schedule', async () => {
    await pickMembership()
    fireEvent.click(await screen.findByRole('button', { name: 'Terminal' }))
    fireEvent.click(screen.getByRole('button', { name: 'Flexible' }))
    expect(screen.queryByRole('button', { name: 'Terminal' })).toBeNull()
  })

  it('is not offered when the studio is not on Stripe', async () => {
    processor.provider = 'clover'
    await pickMembership()
    await screen.findByRole('button', { name: 'Cash' })
    expect(screen.queryByRole('button', { name: 'Terminal' })).toBeNull()
  })

  it('closes with a warning when the membership was saved but the reader failed', async () => {
    api.post.mockResolvedValueOnce({ success: true, data: { readerError: 'The reader is offline', customerMembership: { _id: 'cm1' } } })
    const onSuccess = vi.fn()
    await pickMembership(onSuccess)
    fireEvent.click(await screen.findByRole('button', { name: 'Terminal' }))
    fireEvent.change((await screen.findByRole('option', { name: /Studio B/ })).closest('select'), { target: { value: 'r2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Assign Membership' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(toasts.error).toHaveBeenCalledWith(
      "Membership assigned, but the reader couldn't take the payment",
      { description: 'The reader is offline. Collect it from Payment Due.' },
    )
    expect(toasts.success).not.toHaveBeenCalled()
  })
})
