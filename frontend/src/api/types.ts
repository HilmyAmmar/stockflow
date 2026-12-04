export const SERVER_ERROR_CODES = [
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'SKU_ALREADY_EXISTS',
  'INSUFFICIENT_STOCK',
  'PRODUCT_HAS_HISTORY',
  'ORDER_ALREADY_CANCELLED',
  'INTERNAL',
] as const

export type ServerErrorCode = (typeof SERVER_ERROR_CODES)[number]

export type ErrorCode = ServerErrorCode | 'NETWORK_ERROR' | 'UNEXPECTED_RESPONSE'

export type FieldError = {
  field: string
  message: string
}
