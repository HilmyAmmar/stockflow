import type { FieldError, NewProductInput } from '../../api/types'

export const MAX_PRICE = 1000000000

export type ProductDraft = { sku: string; name: string; price: string; isActive: boolean }

export type ProductErrors = { sku?: string; name?: string; price?: string }

export function validateProduct(draft: ProductDraft): { ok: true; input: NewProductInput } | { ok: false; errors: ProductErrors } {
  const errors: ProductErrors = {}
  const sku = draft.sku.trim()
  const name = draft.name.trim()
  const price = draft.price.trim()

  if (sku === '') {
    errors.sku = 'Enter a SKU.'
  } else if (sku.length > 40) {
    errors.sku = 'SKU must be at most 40 characters.'
  } else if (!/^[A-Za-z0-9-]+$/.test(sku)) {
    errors.sku = 'SKU may only contain letters, digits and hyphens.'
  }

  if (name === '') {
    errors.name = 'Enter the product name.'
  } else if (name.length > 120) {
    errors.name = 'Name must be at most 120 characters.'
  }

  if (price === '') {
    errors.price = 'Enter a price.'
  } else if (!/^\d+$/.test(price)) {
    errors.price = 'Price must be a whole number of rupiah, 0 or more.'
  } else if (Number(price) > MAX_PRICE) {
    errors.price = 'Price must be at most Rp 1.000.000.000.'
  }

  if (errors.sku !== undefined || errors.name !== undefined || errors.price !== undefined) {
    return { ok: false, errors }
  }
  return { ok: true, input: { sku, name, price: Number(price), isActive: draft.isActive } }
}

export function errorsFromServer(fields: FieldError[]): ProductErrors {
  const errors: ProductErrors = {}
  for (const { field, message } of fields) {
    if (field === 'sku' || field === 'name' || field === 'price') {
      errors[field] = message
    }
  }
  return errors
}
