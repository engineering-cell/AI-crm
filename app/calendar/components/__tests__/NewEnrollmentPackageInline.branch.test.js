import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import NewEnrollmentPackageInline from '../NewEnrollmentPackageInline'

// Private Lesson is offered only at another branch; Group Class at the student's.
const catalog = [
  { _id: 's1', serviceCode: 'PL', serviceName: 'Private Lesson', locationID: [{ _id: 'loc2', name: 'Main' }] },
  { _id: 's2', serviceCode: 'GRP', serviceName: 'Group Class', locationID: ['loc1'] },
]

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/wallet/')) return { success: true, data: { balance: 0 } }
      if (url.startsWith('/api/calendar-service')) return { success: true, data: catalog }
      return { success: true, data: [] }
    }),
    post: vi.fn(),
  },
}))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ ready: true }) }))

const free = { _id: 'pk1', packageName: 'Free Lessons', billingType: 'one_time', services: [{ serviceCode: 'PL', serviceName: 'Private Lesson', numberOfSessions: 1, pricePerSession: 0 }] }
const group = { _id: 'pk2', packageName: 'Group Ten', billingType: 'one_time', services: [{ serviceCode: 'GRP', serviceName: 'Group Class', numberOfSessions: 10, pricePerSession: 20 }] }

describe('Create Enrollment: branch', () => {
  it("hides a package whose service the student's branch doesn't offer", async () => {
    render(<NewEnrollmentPackageInline packageTemplates={[free, group]} customerID="c1" locationID="loc1" onSubmit={vi.fn()} onCancel={() => {}} />)
    // Only Group Ten is left, so it is preselected.
    await waitFor(() => expect(screen.getAllByText('Group Ten').length).toBeGreaterThan(0))
    expect(screen.queryByText('Free Lessons')).toBeNull()
  })

  it('keeps it at a branch that offers the service', async () => {
    render(<NewEnrollmentPackageInline packageTemplates={[free, group]} customerID="c1" locationID="loc2" onSubmit={vi.fn()} onCancel={() => {}} />)
    await waitFor(() => expect(screen.getAllByText('Free Lessons').length).toBeGreaterThan(0))
    expect(screen.queryByText('Group Ten')).toBeNull()
  })
})
