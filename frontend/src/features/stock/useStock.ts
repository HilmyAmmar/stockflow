import { useState } from 'react'
import { ApiError, adjustStock, fetchMovements } from '../../api/client'
import type { AdjustStockInput, FieldError } from '../../api/types'
import { useRemoteData } from '../../lib/hooks'

type SubmitState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'failure'; message: string; available: number | null; fields: FieldError[] }

export function useAdjustStock(productId: number) {
  const [state, setState] = useState<SubmitState>({ status: 'idle' })

  async function submit(input: AdjustStockInput): Promise<boolean> {
    setState({ status: 'pending' })
    try {
      await adjustStock(productId, input)
      setState({ status: 'idle' })
      return true
    } catch (error) {
      setState(
        error instanceof ApiError
          ? { status: 'failure', message: error.message, available: error.available, fields: error.fields }
          : { status: 'failure', message: 'Something went wrong. Please try again.', available: null, fields: [] },
      )
      return false
    }
  }

  return { state, submit }
}

export function useMovements(productId: number) {
  return useRemoteData(
    (signal) => fetchMovements(productId, signal),
    String(productId),
    (movements) => movements.length === 0,
  )
}
