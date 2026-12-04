export const MAX_QTY = 1000000

export type QtyResult = { ok: true; value: number } | { ok: false; error: string }

export function parseQty(raw: string): QtyResult {
  const text = raw.trim()
  if (text === '') {
    return { ok: false, error: 'Enter a quantity.' }
  }
  if (!/^\d+$/.test(text) || Number(text) === 0) {
    return { ok: false, error: 'Quantity must be a whole number greater than 0.' }
  }
  const value = Number(text)
  if (value > MAX_QTY) {
    return { ok: false, error: 'Quantity must be at most 1,000,000.' }
  }
  return { ok: true, value }
}
