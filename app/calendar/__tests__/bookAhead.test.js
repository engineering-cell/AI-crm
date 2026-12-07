import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: [] })), post: vi.fn() } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }))

import { EnrollmentServiceSelector } from '../components/AppointmentComposerPanel'

const catalog = [
  { _id: 's-ihc', serviceCode: 'IHC', serviceName: 'In-House Coaching', price: 0 },
  { _id: 's-pvt', serviceCode: 'PVT', serviceName: 'Private Lesson', price: 95 },
  { _id: 's-cch', serviceCode: 'CCH', serviceName: 'Coaching', price: 120 },
]
// Woodlands case: lessons left on In-House Coaching only.
const ihcPackage = {
  _id: 'e1',
  status: 'active',
  package: { packageRef: 'p1', packageName: 'In-House 10', services: [{ serviceCode: 'IHC', sessionsRemaining: 6, sessionsTotal: 10 }] },
}

function Harness({ enrollments = [ihcPackage] }) {
  const [enr, setEnr] = useState('')
  const [svc, setSvc] = useState('')
  return (
    <>
      <EnrollmentServiceSelector
        customerId="c1"
        enrollments={enrollments}
        selectedEnrollmentId={enr}
        onEnrollmentSelect={(v) => { setEnr(v); setSvc('') }}
        onServiceSelect={(id) => setSvc(id)}
        selectedServiceId={svc}
        allServices={catalog}
      />
      <output data-testid="state">{JSON.stringify({ enr, svc })}</output>
    </>
  )
}
const state = () => JSON.parse(screen.getByTestId('state').textContent)

describe('Book ahead for a service the student has no lessons left on', () => {
  it('still auto-picks the only package, and offers "Book ahead" in the same list', () => {
    render(<Harness />)
    expect(state().enr).toBe('e1')
    const pkg = screen.getByRole('combobox')
    expect(within(pkg).getByRole('option', { name: 'Book ahead (not paid yet)' })).toBeInTheDocument()
  })

  it('books a Private Lesson ahead with no package attached', () => {
    render(<Harness />)
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: '__book_ahead__' } })
    expect(screen.getByText(/Nothing is charged now/)).toBeInTheDocument()
    expect(state().enr).toBe('') // stays on book-ahead, not re-selected
    expect(screen.getAllByRole('combobox')[0].value).toBe('__book_ahead__')
  })

  it('lists every service, marking the ones their package still covers', () => {
    render(<Harness />)
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: '__book_ahead__' } })
    fireEvent.click(screen.getByText('Select a service…'))
    expect(screen.getByText('In-House Coaching (uses their package)')).toBeInTheDocument()
    expect(screen.getByText('Private Lesson — $95.00')).toBeInTheDocument()
    expect(screen.getByText('Coaching — $120.00')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Private Lesson — $95.00'))
    expect(state()).toEqual({ enr: '', svc: 's-pvt' })
  })

  it('goes back to the package when staff pick it again', () => {
    render(<Harness />)
    const pkg = screen.getAllByRole('combobox')[0]
    fireEvent.change(pkg, { target: { value: '__book_ahead__' } })
    fireEvent.change(pkg, { target: { value: 'e1' } })
    expect(state()).toEqual({ enr: 'e1', svc: 's-ihc' })
    expect(screen.queryByText(/Nothing is charged now/)).toBeNull()
  })

})

describe('Student with only a paid intro', () => {
  it('labels the service box as booking ahead', () => {
    render(
      <EnrollmentServiceSelector
        customerId="c2"
        enrollments={[]}
        selectedEnrollmentId=""
        onEnrollmentSelect={() => {}}
        onServiceSelect={() => {}}
        selectedServiceId=""
        allServices={catalog}
        hasPurchasedIntro
      />,
    )
    expect(screen.getByText('Or book ahead (not paid yet)')).toBeInTheDocument()
    expect(screen.getByText(/Nothing is charged now/)).toBeInTheDocument()
  })
})
