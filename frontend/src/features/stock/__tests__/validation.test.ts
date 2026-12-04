import { describe, expect, it } from 'vitest'
import { parseQty } from '../validation'

describe('parseQty', () => {
  it('accepts a whole number greater than 0', () => {
    expect(parseQty(' 12 ')).toEqual({ ok: true, value: 12 })
  })

  it('rejects empty, zero, negative, decimal and non-numeric input', () => {
    for (const raw of ['', '0', '-3', '1.5', 'abc']) {
      expect(parseQty(raw).ok).toBe(false)
    }
  })
})
