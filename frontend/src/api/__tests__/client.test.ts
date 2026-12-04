import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, request } from '../client'

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) {
      throw response
    }
    return response
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) {
      return error
    }
    throw error
  }
  throw new Error('expected the request to fail')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('request', () => {
  it('turns an insufficient stock 409 into an error that carries the sku and the available quantity', async () => {
    stubFetch(
      jsonResponse(409, {
        error: { code: 'INSUFFICIENT_STOCK', message: 'Only 3 left of IDM-GRG-85.', sku: 'IDM-GRG-85', available: 3 },
      }),
    )

    const error = await captureError(request('/orders', { method: 'POST', body: {} }))

    expect(error.status).toBe(409)
    expect(error.code).toBe('INSUFFICIENT_STOCK')
    expect(error.message).toBe('Only 3 left of IDM-GRG-85.')
    expect(error.sku).toBe('IDM-GRG-85')
    expect(error.available).toBe(3)
  })

  it('keeps an available quantity of zero', async () => {
    stubFetch(jsonResponse(409, { error: { code: 'INSUFFICIENT_STOCK', message: 'Out of stock.', available: 0 } }))

    const error = await captureError(request('/products/1/stock', { method: 'POST', body: {} }))

    expect(error.available).toBe(0)
  })

  it('carries every field message from a 400', async () => {
    stubFetch(
      jsonResponse(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Some fields are invalid.',
          fields: [
            { field: 'customer', message: 'is required' },
            { field: 'items[1].qty', message: 'must be greater than 0' },
          ],
        },
      }),
    )

    const error = await captureError(request('/orders', { method: 'POST', body: {} }))

    expect(error.code).toBe('VALIDATION_FAILED')
    expect(error.fields).toEqual([
      { field: 'customer', message: 'is required' },
      { field: 'items[1].qty', message: 'must be greater than 0' },
    ])
  })

  it('explains that the server is unreachable when the proxy answers 500 with no body', async () => {
    stubFetch(new Response('', { status: 500 }))

    const error = await captureError(request('/products'))

    expect(error.code).toBe('UNEXPECTED_RESPONSE')
    expect(error.message).toMatch(/not reachable/)
  })

  it('reports a network failure as a readable error', async () => {
    stubFetch(new TypeError('Failed to fetch'))

    const error = await captureError(request('/products'))

    expect(error.status).toBe(0)
    expect(error.code).toBe('NETWORK_ERROR')
    expect(error.message).toMatch(/Cannot reach the server/)
  })

  it('builds the url under /api and leaves out empty query values', async () => {
    const fetchMock = stubFetch(jsonResponse(200, { data: [] }))

    await request('/products', { query: { search: '', page: 2, limit: 20, filter: undefined } })

    expect(fetchMock).toHaveBeenCalledWith('/api/products?page=2&limit=20', expect.anything())
  })

  it('sends a JSON body with its content type', async () => {
    const fetchMock = stubFetch(jsonResponse(201, { id: 1 }))

    await request('/products', { method: 'POST', body: { sku: 'GLP-1KG' } })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/products',
      expect.objectContaining({
        method: 'POST',
        body: '{"sku":"GLP-1KG"}',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    )
  })

  it('resolves a 204 to undefined', async () => {
    stubFetch(new Response(null, { status: 204 }))

    await expect(request('/products/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })
})
