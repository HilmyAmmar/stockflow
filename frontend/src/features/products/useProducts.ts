import { fetchProducts } from '../../api/client'
import type { ProductQuery } from '../../api/types'
import { useRemoteData } from '../../lib/hooks'

export function useProducts(query: ProductQuery) {
  return useRemoteData(
    (signal) => fetchProducts(query, signal),
    JSON.stringify(query),
    (page) => page.products.length === 0,
  )
}
