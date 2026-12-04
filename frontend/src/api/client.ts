import {
  SERVER_ERROR_CODES,
  type AdjustStockInput,
  type CreateOrderInput,
  type ErrorCode,
  type FieldError,
  type Movement,
  type NewProductInput,
  type Order,
  type Product,
  type ProductInput,
  type ProductPage,
  type ProductQuery,
  type ProductSummary,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code: ErrorCode
  readonly fields: FieldError[]
  readonly sku: string | null
  readonly available: number | null

  constructor(init: {
    status: number
    code: ErrorCode
    message: string
    fields?: FieldError[]
    sku?: string | null
    available?: number | null
  }) {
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

type Json = Record<string, unknown>

const UNREACHABLE_MESSAGE = 'The server is not reachable right now. Make sure the API is running, then try again.'
const NETWORK_MESSAGE = 'Cannot reach the server. Check your connection and try again.'
const UNREADABLE_MESSAGE = 'The server sent a response that could not be read.'

export async function fetchProducts(query: ProductQuery, signal?: AbortSignal): Promise<ProductPage> {
  const body = asObject(
    await request('/products', {
      query: {
        search: query.search,
        filter: query.filter === 'all' ? undefined : query.filter,
        page: query.page,
        limit: query.limit,
      },
      signal,
    }),
  )
  const data = body.data
  if (!Array.isArray(data)) {
    throw unreadable()
  }
  return {
    products: data.map(toProduct),
    page: int(body, 'page'),
    limit: int(body, 'limit'),
    total: int(body, 'total'),
  }
}

export async function fetchSummary(signal?: AbortSignal): Promise<ProductSummary> {
  const body = asObject(await request('/products/summary', { signal }))
  return {
    totalProducts: int(body, 'total_products'),
    activeProducts: int(body, 'active_products'),
    totalStockValue: int(body, 'total_stock_value'),
    lowStockCount: int(body, 'low_stock_count'),
  }
}

export async function createProduct(input: NewProductInput): Promise<Product> {
  return toProduct(
    await request('/products', {
      method: 'POST',
      body: { sku: input.sku, name: input.name, price: input.price, is_active: input.isActive },
    }),
  )
}

export async function updateProduct(productId: number, input: ProductInput): Promise<Product> {
  return toProduct(
    await request(`/products/${productId}`, {
      method: 'PUT',
      body: { name: input.name, price: input.price, is_active: input.isActive },
    }),
  )
}

export async function deleteProduct(productId: number): Promise<void> {
  await request(`/products/${productId}`, { method: 'DELETE' })
}

export async function adjustStock(productId: number, input: AdjustStockInput): Promise<Product> {
  return toProduct(await request(`/products/${productId}/stock`, { method: 'POST', body: input }))
}

export async function fetchMovements(productId: number, signal?: AbortSignal): Promise<Movement[]> {
  const data = asObject(await request(`/products/${productId}/movements`, { signal })).data
  if (!Array.isArray(data)) {
    throw unreadable()
  }
  return data.map(toMovement)
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  return toOrder(await request('/orders', { method: 'POST', body: input }))
}

export async function fetchOrder(orderId: number, signal?: AbortSignal): Promise<Order> {
  return toOrder(await request(`/orders/${orderId}`, { signal }))
}

export async function cancelOrder(orderId: number): Promise<Order> {
  return toOrder(await request(`/orders/${orderId}/cancel`, { method: 'POST' }))
}

function toOrder(value: unknown): Order {
  const row = asObject(value)
  const status = str(row, 'status')
  const items = row.items
  if ((status !== 'CREATED' && status !== 'CANCELLED') || !Array.isArray(items)) {
    throw unreadable()
  }
  return {
    id: int(row, 'id'),
    customer: str(row, 'customer'),
    status,
    total: int(row, 'total'),
    createdAt: str(row, 'created_at'),
    cancelledAt: row.cancelled_at === null ? null : str(row, 'cancelled_at'),
    items: items.map((value) => {
      const item = asObject(value)
      return {
        sku: str(item, 'sku'),
        name: str(item, 'name'),
        qty: int(item, 'qty'),
        unitPrice: int(item, 'unit_price'),
        lineTotal: int(item, 'line_total'),
      }
    }),
  }
}

function toMovement(value: unknown): Movement {
  const row = asObject(value)
  const type = str(row, 'type')
  if (type !== 'in' && type !== 'out') {
    throw unreadable()
  }
  return {
    id: int(row, 'id'),
    productId: int(row, 'product_id'),
    type,
    qty: int(row, 'qty'),
    note: str(row, 'note'),
    orderId: row.order_id === null ? null : int(row, 'order_id'),
    createdAt: str(row, 'created_at'),
  }
}

function toProduct(value: unknown): Product {
  const row = asObject(value)
  const lastMovementAt = row.last_movement_at
  return {
    id: int(row, 'id'),
    sku: str(row, 'sku'),
    name: str(row, 'name'),
    price: int(row, 'price'),
    stock: int(row, 'stock'),
    isActive: bool(row, 'is_active'),
    createdAt: str(row, 'created_at'),
    lastMovementAt: lastMovementAt === null ? null : str(row, 'last_movement_at'),
  }
}

async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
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
    throw unreadable(response.status)
  }
  return payload
}

function buildUrl(path: string, query: Record<string, QueryValue> | undefined): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value))
    }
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
  const envelope = isObject(payload) && isObject(payload.error) ? payload.error : null
  const code = envelope?.code
  if (envelope === null || typeof code !== 'string' || !(SERVER_ERROR_CODES as readonly string[]).includes(code)) {
    return new ApiError({
      status,
      code: 'UNEXPECTED_RESPONSE',
      message: status >= 500 ? UNREACHABLE_MESSAGE : `The request failed (HTTP ${status}).`,
    })
  }
  const fields = Array.isArray(envelope.fields) ? envelope.fields : []
  return new ApiError({
    status,
    code: code as ErrorCode,
    message: typeof envelope.message === 'string' && envelope.message !== '' ? envelope.message : `The request failed (HTTP ${status}).`,
    fields: fields.flatMap((item): FieldError[] =>
      isObject(item) && typeof item.field === 'string' && typeof item.message === 'string'
        ? [{ field: item.field, message: item.message }]
        : [],
    ),
    sku: typeof envelope.sku === 'string' ? envelope.sku : null,
    available: typeof envelope.available === 'number' ? envelope.available : null,
  })
}

function unreadable(status = 200): ApiError {
  return new ApiError({ status, code: 'UNEXPECTED_RESPONSE', message: UNREADABLE_MESSAGE })
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asObject(value: unknown): Json {
  if (!isObject(value)) {
    throw unreadable()
  }
  return value
}

function str(row: Json, key: string): string {
  const value = row[key]
  if (typeof value !== 'string') {
    throw unreadable()
  }
  return value
}

function int(row: Json, key: string): number {
  const value = row[key]
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw unreadable()
  }
  return value
}

function bool(row: Json, key: string): boolean {
  const value = row[key]
  if (typeof value !== 'boolean') {
    throw unreadable()
  }
  return value
}
