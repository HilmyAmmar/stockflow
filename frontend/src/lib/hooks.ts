import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import type { FieldError } from '../api/types'

export function useDebounce<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}

export function useNow(tickMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), tickMs)
    return () => clearInterval(timer)
  }, [tickMs])

  return now
}

export type RemoteData<T> =
  | { status: 'loading' }
  | { status: 'failure'; message: string }
  | { status: 'success' | 'empty'; data: T; refreshing: boolean; refreshError: string | null }

function messageOf(error: unknown): string {
  return error instanceof Error && error.message !== '' ? error.message : 'Something went wrong. Please try again.'
}

export function useRemoteData<T>(load: (signal: AbortSignal) => Promise<T>, key: string, isEmpty: (data: T) => boolean) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<{ requestId: string; data: T } | null>(null)
  const [failed, setFailed] = useState<{ requestId: string; message: string } | null>(null)
  const loadRef = useRef(load)
  const requestId = `${attempt}:${key}`

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    const controller = new AbortController()
    loadRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setSettled({ requestId, data })
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setFailed({ requestId, message: messageOf(error) })
        }
      },
    )
    return () => controller.abort()
  }, [requestId])

  const reload = useCallback(() => setAttempt((current) => current + 1), [])

  const currentFailure = failed?.requestId === requestId ? failed.message : null
  let state: RemoteData<T>
  if (settled === null) {
    state = currentFailure === null ? { status: 'loading' } : { status: 'failure', message: currentFailure }
  } else {
    state = {
      status: isEmpty(settled.data) ? 'empty' : 'success',
      data: settled.data,
      refreshing: settled.requestId !== requestId && currentFailure === null,
      refreshError: currentFailure,
    }
  }

  return { state, reload }
}

export type SubmitFailure = { message: string; sku: string | null; available: number | null; fields: FieldError[] }

type SubmitState = { status: 'idle' } | { status: 'pending' } | ({ status: 'failure' } & SubmitFailure)

function failureOf(error: unknown): SubmitFailure {
  if (error instanceof ApiError) {
    return { message: error.message, sku: error.sku, available: error.available, fields: error.fields }
  }
  return { message: 'Something went wrong. Please try again.', sku: null, available: null, fields: [] }
}

export function useSubmit<Args extends unknown[], Result>(action: (...args: Args) => Promise<Result>) {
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
