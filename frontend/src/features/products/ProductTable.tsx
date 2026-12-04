import type { Product } from '../../api/types'
import { formatDateTime, formatRelative, formatRupiah } from '../../lib/format'
import { useNow } from '../../lib/hooks'
import { strings } from './strings'

const LOW_STOCK_THRESHOLD = 10
const NUMERIC_COLUMNS = [2, 3]
const SKELETON_WIDTHS = ['w-20', 'w-40', 'w-16', 'w-8', 'w-14', 'w-16', 'w-28']

function TableHeader() {
  return (
    <thead className="bg-slate-50">
      <tr>
        {strings.columns.map((column, index) => (
          <th
            key={column}
            scope="col"
            className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${NUMERIC_COLUMNS.includes(index) ? 'text-right' : 'text-left'}`}
          >
            {column}
          </th>
        ))}
      </tr>
    </thead>
  )
}

type ProductTableProps = {
  products: Product[]
  busy: boolean
  onAdjustStock: (product: Product) => void
  onShowHistory: (product: Product) => void
  onEdit: (product: Product) => void
  onDelete: (product: Product) => void
}

const actionButton = 'rounded-md px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100'

export function ProductTable({ products, busy, onAdjustStock, onShowHistory, onEdit, onDelete }: ProductTableProps) {
  const now = useNow()
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table aria-label={strings.title} aria-busy={busy} className={`w-full text-sm ${busy ? 'opacity-60' : ''}`}>
        <TableHeader />
        <tbody className="divide-y divide-slate-100">
          {products.map((product) => (
            <tr key={product.id} className={product.isActive ? '' : 'text-slate-500'}>
              <td className="px-4 py-3 font-mono text-xs">{product.sku}</td>
              <td className="px-4 py-3 font-medium">{product.name}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(product.price)}</td>
              <td className="px-4 py-3 text-right tabular-nums">
                {product.isActive && product.stock <= LOW_STOCK_THRESHOLD ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                    {product.stock}
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide">{strings.lowStock}</span>
                  </span>
                ) : (
                  product.stock
                )}
              </td>
              <td className="px-4 py-3">
                {product.isActive ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                    {strings.active}
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                    {strings.inactive}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-slate-600">
                {product.lastMovementAt === null ? (
                  formatRelative(null, now)
                ) : (
                  <time dateTime={product.lastMovementAt} title={formatDateTime(product.lastMovementAt)}>
                    {formatRelative(product.lastMovementAt, now)}
                  </time>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="flex gap-2">
                  <button type="button" className={actionButton} onClick={() => onAdjustStock(product)}>
                    {strings.adjustStock}
                  </button>
                  <button type="button" className={actionButton} onClick={() => onShowHistory(product)}>
                    {strings.history}
                  </button>
                  <button type="button" className={actionButton} onClick={() => onEdit(product)}>
                    {strings.edit}
                  </button>
                  <button
                    type="button"
                    className="rounded-md px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                    onClick={() => onDelete(product)}
                  >
                    {strings.delete}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ProductTableSkeleton() {
  return (
    <div role="status" aria-label={strings.loading} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <TableHeader />
        <tbody className="divide-y divide-slate-100">
          {Array.from({ length: 6 }, (_, row) => (
            <tr key={row}>
              {SKELETON_WIDTHS.map((width, cell) => (
                <td key={cell} className="px-4 py-3.5">
                  <div className={`h-3 animate-pulse rounded bg-slate-200 ${width} ${NUMERIC_COLUMNS.includes(cell) ? 'ml-auto' : ''}`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
