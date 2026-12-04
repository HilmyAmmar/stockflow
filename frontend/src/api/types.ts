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

export type ProductFilter = 'all' | 'active' | 'inactive' | 'low_stock'

export type Product = {
  id: number
  sku: string
  name: string
  price: number
  stock: number
  isActive: boolean
  createdAt: string
  lastMovementAt: string | null
}

export type ProductInput = {
  name: string
  price: number
  isActive: boolean
}

export type NewProductInput = ProductInput & { sku: string }

export type ProductSummary = {
  totalProducts: number
  activeProducts: number
  totalStockValue: number
  lowStockCount: number
}

export type ProductQuery = {
  search: string
  filter: ProductFilter
  page: number
  limit: number
}

export type MovementType = 'in' | 'out'

export type Movement = {
  id: number
  productId: number
  type: MovementType
  qty: number
  note: string
  orderId: number | null
  createdAt: string
}

export type AdjustStockInput = {
  type: MovementType
  qty: number
  note: string
}

export type OrderStatus = 'CREATED' | 'CANCELLED'

export type OrderItem = {
  sku: string
  name: string
  qty: number
  unitPrice: number
  lineTotal: number
}

export type Order = {
  id: number
  customer: string
  status: OrderStatus
  total: number
  createdAt: string
  cancelledAt: string | null
  items: OrderItem[]
}

export type CreateOrderInput = {
  customer: string
  items: Array<{ sku: string; qty: number }>
}

export type ProductPage = {
  products: Product[]
  page: number
  limit: number
  total: number
}
