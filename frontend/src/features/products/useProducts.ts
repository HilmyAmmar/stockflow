import { createProduct, deleteProduct, fetchProducts, updateProduct } from '../../api/client'
import type { NewProductInput, Product, ProductQuery } from '../../api/types'
import { useRemoteData, useSubmit } from '../../lib/hooks'

export function useProducts(query: ProductQuery, refreshToken: number) {
  return useRemoteData(
    (signal) => fetchProducts(query, signal),
    `${refreshToken}:${JSON.stringify(query)}`,
    (page) => page.products.length === 0,
  )
}

export function useSaveProduct(product: Product | null) {
  return useSubmit((input: NewProductInput) =>
    product === null
      ? createProduct(input)
      : updateProduct(product.id, { name: input.name, price: input.price, isActive: input.isActive }),
  )
}

export function useDeleteProduct() {
  return useSubmit(async (productId: number) => {
    await deleteProduct(productId)
    return true
  })
}
