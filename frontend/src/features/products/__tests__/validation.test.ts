import { describe, expect, it } from 'vitest'
import { validateProduct } from '../validation'

describe('validateProduct', () => {
  it('builds the request when everything is filled in', () => {
    const result = validateProduct({ sku: ' KPI-ABC-200 ', name: ' Kopi Bubuk 200 g ', price: '24500', isActive: true })

    expect(result).toEqual({
      ok: true,
      input: { sku: 'KPI-ABC-200', name: 'Kopi Bubuk 200 g', price: 24500, isActive: true },
    })
  })

  it('rejects an empty form', () => {
    const result = validateProduct({ sku: '', name: '', price: '', isActive: true })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.sku).toBeDefined()
      expect(result.errors.name).toBeDefined()
      expect(result.errors.price).toBeDefined()
    }
  })

  it('rejects a SKU with spaces and a price that is not a whole number', () => {
    const result = validateProduct({ sku: 'KPI ABC', name: 'Kopi', price: '12.5', isActive: false })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.sku).toBe('SKU may only contain letters, digits and hyphens.')
      expect(result.errors.price).toBeDefined()
      expect(result.errors.name).toBeUndefined()
    }
  })
})
