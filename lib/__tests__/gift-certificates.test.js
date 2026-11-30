import { describe, expect, test } from 'vitest'
import { giftItems, giftTotal, isPaidGift, lineTotal, refundOptions, sellableServices } from '@/lib/gift-certificates'

const lesson = { _id: 'a', price: 100, isChargeable: true, locationID: [{ _id: 'studio-1' }] }
const group = { _id: 'b', price: 25, isChargeable: true, locationID: [] }
const byID = new Map([['a', lesson], ['b', group]])
const line = (serviceID, quantity, discountType = 'none', discountAmount = '') => ({ serviceID, quantity, discountType, discountAmount })

describe('gift certificate totals', () => {
  test('quantity, percentage and fixed discounts, and cents', () => {
    expect(giftTotal([line('a', 3, 'percentage', 10), line('b', 2)], byID)).toBe(320)
    expect(lineTotal(lesson, line('a', 1, 'fixed', 0.1))).toBe(99.9)
    expect(lineTotal({ price: 33.33 }, line('a', 3))).toBe(99.99)
    expect(lineTotal(undefined, line('x', 1))).toBe(0)
  })

  test('only priced services of the chosen studio can be given', () => {
    const others = [{ _id: 'c', price: 0, isChargeable: true }, { _id: 'd', price: 50, type: 'todo' }, { _id: 'e', price: 50, isActive: false }]
    expect(sellableServices([lesson, group, ...others], 'studio-2').map((s) => s._id)).toEqual(['b'])
    expect(sellableServices([lesson, group], 'studio-1').map((s) => s._id)).toEqual(['a', 'b'])
  })

  test('only paid gifts are shown, and only card sales refund to a card', () => {
    expect(['pending_payment', 'not_paid', 'voided', 'unclaimed', 'applied'].map((status) => isPaidGift({ status }))).toEqual([false, false, false, true, true])
    expect(refundOptions({ payment: { method: 'terminal' } })[0].value).toBe('terminal')
    expect(refundOptions({ payment: { method: 'cash' } }).map((m) => m.value)).toEqual(['cash', 'cheque', 'other'])
  })

  test('the certificate lists the gift without prices', () => {
    expect(giftItems({ type: 'services', services: [{ quantity: 3, serviceName: 'Private', total: 300 }] })).toEqual(['3 × Private'])
    expect(giftItems({ type: 'amount', amount: 300 })).toEqual(['$300.00 gift balance'])
  })
})
