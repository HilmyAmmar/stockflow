import { describe, expect, it } from 'vitest'
import { validateOrder } from '../validation'

describe('validateOrder', () => {
  it('builds the request when everything is filled in', () => {
    const result = validateOrder(' Toko Sinar Jaya ', [
      { id: 1, sku: 'GLP-1KG', qty: '3' },
      { id: 2, sku: 'BRS-PRM-5KG', qty: '1' },
    ])

    expect(result).toEqual({
      ok: true,
      input: { customer: 'Toko Sinar Jaya', items: [{ sku: 'GLP-1KG', qty: 3 }, { sku: 'BRS-PRM-5KG', qty: 1 }] },
    })
  })

  it('rejects a missing customer and an order with no items', () => {
    const result = validateOrder('', [])

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.customer).toBeDefined()
      expect(result.errors.items).toBeDefined()
    }
  })

  it('flags a bad quantity and a product added twice on their rows', () => {
    const result = validateOrder('Warung Bu Sari', [
      { id: 1, sku: 'GLP-1KG', qty: '0' },
      { id: 2, sku: 'GLP-1KG', qty: '2' },
    ])

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.rows[0]?.qty).toBeDefined()
      expect(result.errors.rows[1]?.sku).toBe('This product is already in the order.')
    }
  })
})
