import { Link } from 'react-router'
import type { Product } from '../../api/types'
import { EmptyState, FailureAlert } from '../../components/Feedback'
import { Modal } from '../../components/Modal'
import { formatDateTime, formatRelative } from '../../lib/format'
import { useNow } from '../../lib/hooks'
import { strings } from './strings'
import { useMovements } from './useStock'

export function MovementHistory({ product, onClose }: { product: Product; onClose: () => void }) {
  const { state, reload } = useMovements(product.id)
  const now = useNow()

  return (
    <Modal title={strings.historyTitle(product.name)} onClose={onClose} wide>
      {state.status === 'loading' && (
        <p role="status" className="py-6 text-center text-sm text-slate-500">
          {strings.historyLoading}
        </p>
      )}
      {state.status === 'failure' && <FailureAlert title={strings.historyFailure} message={state.message} onRetry={reload} />}
      {state.status === 'empty' && <EmptyState title={strings.historyEmpty} description={strings.historyEmptyHint} />}
      {state.status === 'success' && (
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                {strings.historyColumns.map((column) => (
                  <th key={column} scope="col" className={`py-2 pr-3 font-semibold ${column === 'Qty' ? 'text-right' : ''}`}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.data.map((movement) => (
                <tr key={movement.id}>
                  <td className="py-2 pr-3 text-slate-600">
                    <time dateTime={movement.createdAt} title={formatDateTime(movement.createdAt)}>
                      {formatRelative(movement.createdAt, now)}
                    </time>
                  </td>
                  <td className="py-2 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${
                        movement.type === 'in'
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-amber-50 text-amber-700 ring-amber-200'
                      }`}
                    >
                      {movement.type === 'in' ? strings.in : strings.out}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {movement.type === 'in' ? '+' : '−'}
                    {movement.qty}
                  </td>
                  <td className="py-2 pr-3 text-slate-600">{movement.note || '—'}</td>
                  <td className="py-2 pr-3">
                    {movement.orderId === null ? (
                      '—'
                    ) : (
                      <Link to={`/orders/${movement.orderId}`} className="font-medium underline">
                        {strings.order(movement.orderId)}
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
