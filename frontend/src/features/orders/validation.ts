import type { CreateOrderInput, FieldError } from '../../api/types'
import { parseQty } from '../../lib/qty'

export type DraftRow = { id: number; sku: string; qty: string }

export type RowErrors = { sku?: string; qty?: string }

export type OrderErrors = { customer?: string; items?: string; rows: RowErrors[] }

export function validateOrder(
  customer: string,
  rows: DraftRow[],
): { ok: true; input: CreateOrderInput } | { ok: false; errors: OrderErrors } {
  const errors: OrderErrors = { rows: [] }
  if (customer.trim() === '') {
    errors.customer = 'Enter the customer name.'
  }
  if (rows.length === 0) {
    errors.items = 'Add at least one item.'
  }

  const seen = new Set<string>()
  const items: CreateOrderInput['items'] = []
  for (const row of rows) {
    const rowErrors: RowErrors = {}
    if (row.sku === '') {
      rowErrors.sku = 'Choose a product.'
    } else if (seen.has(row.sku)) {
      rowErrors.sku = 'This product is already in the order.'
    }
    seen.add(row.sku)
    const qty = parseQty(row.qty)
    if (qty.ok) {
      items.push({ sku: row.sku, qty: qty.value })
    } else {
      rowErrors.qty = qty.error
    }
    errors.rows.push(rowErrors)
  }

  const hasRowErrors = errors.rows.some((row) => row.sku !== undefined || row.qty !== undefined)
  if (errors.customer !== undefined || errors.items !== undefined || hasRowErrors) {
    return { ok: false, errors }
  }
  return { ok: true, input: { customer: customer.trim(), items } }
}

export function errorsFromServer(fields: FieldError[], rowCount: number): OrderErrors {
  const errors: OrderErrors = { rows: Array.from({ length: rowCount }, () => ({})) }
  for (const { field, message } of fields) {
    const match = /^items\[(\d+)\]\.(sku|qty)$/.exec(field)
    const row = match ? errors.rows[Number(match[1])] : undefined
    if (row && (match?.[2] === 'sku' || match?.[2] === 'qty')) {
      row[match[2]] = message
    } else if (field === 'customer') {
      errors.customer = message
    } else {
      errors.items = message
    }
  }
  return errors
}
