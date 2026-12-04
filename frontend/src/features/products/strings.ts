import type { ProductFilter } from '../../api/types'

export const strings = {
  title: 'Products',
  loading: 'Loading products',
  searchLabel: 'Search products',
  searchPlaceholder: 'Search by SKU or name',
  filterLabel: 'Filter products',
  failureTitle: 'Products could not be loaded',
  columns: ['SKU', 'Name', 'Price', 'Stock', 'Status', 'Last movement'],
  active: 'Active',
  inactive: 'Inactive',
  lowStock: 'Low',
  previous: 'Previous',
  next: 'Next',
  firstPage: 'Back to the first page',
  showing: (from: number, to: number, total: number) => `Showing ${from}–${to} of ${total}`,
  noMatch: (search: string) => `No products match "${search}".`,
  noMatchHint: 'Check the spelling, or search by SKU instead.',
  pageBeyondEnd: 'There is nothing on this page any more.',
  emptyByFilter: {
    all: ['No products yet.', 'Products added to the catalog will show up here.'],
    active: ['No active products.', 'Every product in the catalog is inactive.'],
    inactive: ['No inactive products.', 'Every product in the catalog is active.'],
    low_stock: ['No products are running low.', 'Every active product has more than 10 in stock.'],
  } satisfies Record<ProductFilter, [string, string]>,
  filters: [
    ['all', 'All'],
    ['active', 'Active'],
    ['inactive', 'Inactive'],
    ['low_stock', 'Low stock (≤ 10)'],
  ] satisfies Array<[ProductFilter, string]>,
}
