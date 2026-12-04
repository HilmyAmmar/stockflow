import { SERVER_ERROR_CODES, type ErrorCode, type FieldError, type ServerErrorCode } from './types'

type ApiErrorInit = {
  status: number
  code: ErrorCode
  message: string
  fields?: FieldError[]
  sku?: string | null
  available?: number | null
}

export class ApiError extends Error {
  readonly status: number
  readonly code: ErrorCode
  readonly fields: FieldError[]
  readonly sku: string | null
  readonly available: number | null

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code
    this.fields = init.fields ?? []
    this.sku = init.sku ?? null
    this.available = init.available ?? null
  }
}

type QueryValue = string | number | boolean | undefined

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  query?: Record<string, QueryValue>
  body?: unknown
  signal?: AbortSignal
}

const UNREACHABLE_MESSAGE = 'The server is not reachable right now. Make sure the API is running, then try again.'
const NETWORK_MESSAGE = 'Cannot reach the server. Check your connection and try again.'
const UNREADABLE_MESSAGE = 'The server sent a response that could not be read.'

export async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  const { method = 'GET', query, body, signal } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: NETWORK_MESSAGE })
  }

  if (response.status === 204) {
    return undefined
  }
  const payload = await readJson(response)
  if (!response.ok) {
    throw toApiError(response.status, payload)
  }
  if (payload === undefined) {
    throw new ApiError({ status: response.status, code: 'UNEXPECTED_RESPONSE', message: UNREADABLE_MESSAGE })
  }
  return payload
}

function buildUrl(path: string, query: Record<string, QueryValue> | undefined): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === '') {
      continue
    }
    params.set(key, String(value))
  }
  const search = params.toString()
  return search === '' ? `/api${path}` : `/api${path}?${search}`
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text === '') {
    return undefined
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

function toApiError(status: number, payload: unknown): ApiError {
  const envelope = isRecord(payload) && isRecord(payload.error) ? payload.error : null
  if (envelope === null || !isServerErrorCode(envelope.code)) {
    return new ApiError({
      status,
      code: 'UNEXPECTED_RESPONSE',
      message: status >= 500 ? UNREACHABLE_MESSAGE : `The request failed (HTTP ${status}).`,
    })
  }
  return new ApiError({
    status,
    code: envelope.code,
    message: typeof envelope.message === 'string' && envelope.message !== '' ? envelope.message : `The request failed (HTTP ${status}).`,
    fields: parseFields(envelope.fields),
    sku: typeof envelope.sku === 'string' ? envelope.sku : null,
    available: typeof envelope.available === 'number' ? envelope.available : null,
  })
}

function parseFields(value: unknown): FieldError[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((item): FieldError[] =>
    isRecord(item) && typeof item.field === 'string' && typeof item.message === 'string'
      ? [{ field: item.field, message: item.message }]
      : [],
  )
}

function isServerErrorCode(value: unknown): value is ServerErrorCode {
  return typeof value === 'string' && (SERVER_ERROR_CODES as readonly string[]).includes(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
