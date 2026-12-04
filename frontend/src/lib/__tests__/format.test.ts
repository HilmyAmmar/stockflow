import { describe, expect, it } from 'vitest'
import { formatRelative, formatRupiah } from '../format'

describe('formatRupiah', () => {
  it('uses dots as thousand separators', () => {
    expect(formatRupiah(1234567)).toBe('Rp 1.234.567')
    expect(formatRupiah(0)).toBe('Rp 0')
  })
})

describe('formatRelative', () => {
  const now = new Date('2026-12-04T12:00:00Z')

  it('describes recent times in short form', () => {
    expect(formatRelative('2026-12-04T11:59:30Z', now)).toBe('just now')
    expect(formatRelative('2026-12-04T11:55:00Z', now)).toBe('5m ago')
    expect(formatRelative('2026-12-04T10:00:00Z', now)).toBe('2h ago')
    expect(formatRelative('2026-12-01T12:00:00Z', now)).toBe('3d ago')
  })

  it('shows a dash when there is no movement', () => {
    expect(formatRelative(null, now)).toBe('—')
  })
})
