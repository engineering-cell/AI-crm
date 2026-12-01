import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CreateEventPurchaseDialog } from '../EventsPurchases'

// A catalog list the role can't read used to leave its dropdown silently empty, which
// looked like the studio had no event types or saved templates at all.

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/event-type') || url.startsWith('/api/purchase-template')) {
        return { success: false, error: 'Access denied: Insufficient permissions' }
      }
      return { success: true, data: [] }
    }),
    post: vi.fn(),
  },
}))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ provider: null }) }))

describe('Events & Products: catalog that fails to load', () => {
  it('says which lists could not load, and why', async () => {
    render(<CreateEventPurchaseDialog open onClose={() => {}} initialCustomerID="c1" initialCustomerName="Kaley" />)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(
      "Couldn't load event types, saved templates: Access denied: Insufficient permissions",
    )
  })
})
