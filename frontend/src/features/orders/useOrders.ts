import { useState } from 'react'
import { ApiError, cancelOrder, createOrder, fetchOrder, fetchProducts } from '../../api/client'
import type { FieldError } from '../../api/types'
import { useRemoteData } from '../../lib/hooks'

export type SubmitFailure = { message: string; sku: string | null; available: number | null; fields: FieldError[] }

type SubmitState = { status: 'idle' } | { status: 'pending' } | ({ status: 'failure' } & SubmitFailure)

function failureOf(error: unknown): SubmitFailure {
  if (error instanceof ApiError) {
    return { message: error.message, sku: error.sku, available: error.available, fields: error.fields }
  }
  return { message: 'Something went wrong. Please try again.', sku: null, available: null, fields: [] }
}

function useSubmit<Args extends unknown[], Result>(action: (...args: Args) => Promise<Result>) {
  const [state, setState] = useState<SubmitState>({ status: 'idle' })

  async function submit(...args: Args): Promise<Result | null> {
    setState({ status: 'pending' })
    try {
      const result = await action(...args)
      setState({ status: 'idle' })
      return result
    } catch (error) {
      setState({ status: 'failure', ...failureOf(error) })
      return null
    }
  }

  return { state, submit }
}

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
