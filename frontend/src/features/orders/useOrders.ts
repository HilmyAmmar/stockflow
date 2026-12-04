import { ApiError, cancelOrder, createOrder, fetchOrder, fetchProducts } from '../../api/client'
import { useRemoteData, useSubmit } from '../../lib/hooks'

export function useCreateOrder() {
  return useSubmit(createOrder)
}

export function useCancelOrder() {
  return useSubmit(cancelOrder)
}

export function useActiveProducts() {
  return useRemoteData(
    (signal) => fetchProducts({ search: '', filter: 'active', page: 1, limit: 100 }, signal),
    'active-products',
    (page) => page.products.length === 0,
  )
}

export function useOrder(orderId: number) {
  return useRemoteData(
    async (signal) => {
      try {
        return await fetchOrder(orderId, signal)
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return null
        }
        throw error
      }
    },
    String(orderId),
    (order) => order === null,
  )
}
