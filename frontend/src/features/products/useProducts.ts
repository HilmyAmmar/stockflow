import { fetchProducts } from '../../api/client'
import type { ProductQuery } from '../../api/types'
import { useRemoteData } from '../../lib/hooks'

export function useProducts(query: ProductQuery, refreshToken: number) {
  return useRemoteData(
    (signal) => fetchProducts(query, signal),
    `${refreshToken}:${JSON.stringify(query)}`,
    (page) => page.products.length === 0,
  )
}
