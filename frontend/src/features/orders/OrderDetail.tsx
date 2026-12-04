import { useState } from 'react'
import { Link } from 'react-router'
import type { Order } from '../../api/types'
import { EmptyState, FailureAlert, RefreshNotice } from '../../components/Feedback'
import { Modal } from '../../components/Modal'
import { formatDateTime, formatRupiah } from '../../lib/format'
import { strings } from './strings'
import { useCancelOrder, useOrder } from './useOrders'

export function OrderItemsTable({ order }: { order: Order }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50">
          <tr>
            {strings.columns.map((column, index) => (
              <th
                key={column}
                scope="col"
                className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${index >= 2 ? 'text-right' : 'text-left'}`}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {order.items.map((item) => (
            <tr key={item.sku}>
              <td className="px-4 py-3 font-mono text-xs">{item.sku}</td>
              <td className="px-4 py-3">{item.name}</td>
              <td className="px-4 py-3 text-right tabular-nums">{item.qty}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(item.unitPrice)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-200 font-semibold">
            <td colSpan={4} className="px-4 py-3 text-right">
              {strings.total}
            </td>
            <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(order.total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

export function OrderDetail({ orderId }: { orderId: number }) {
  const { state, reload } = useOrder(orderId)
  const [confirming, setConfirming] = useState(false)

  if (state.status === 'loading') {
    return (
      <p role="status" className="text-sm text-slate-500">
        {strings.loadingOrder}
      </p>
    )
  }
  if (state.status === 'failure') {
    return <FailureAlert title={strings.orderFailure} message={state.message} onRetry={reload} />
  }
  if (state.status === 'empty' || state.data === null) {
    return (
      <EmptyState
        title={strings.notFound}
        description={strings.notFoundHint}
        action={
          <Link to="/" className="text-sm font-medium underline">
            {strings.backToProducts}
          </Link>
        }
      />
    )
  }

  const order = state.data
  const cancelled = order.status === 'CANCELLED'

  return (
    <div className="space-y-4">
      {state.refreshError !== null && <RefreshNotice message={state.refreshError} onRetry={reload} />}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="text-slate-500">{strings.customer}</dt>
          <dd className="font-medium">{order.customer}</dd>
          <dt className="text-slate-500">{strings.createdAt}</dt>
          <dd>{formatDateTime(order.createdAt)}</dd>
          {order.cancelledAt !== null && (
            <>
              <dt className="text-slate-500">{strings.cancelledAt}</dt>
              <dd>{formatDateTime(order.cancelledAt)}</dd>
            </>
          )}
        </dl>
        <div className="flex items-center gap-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
              cancelled ? 'bg-slate-100 text-slate-600 ring-slate-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            }`}
          >
            {strings.status[order.status]}
          </span>
          {!cancelled && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-50"
            >
              {strings.cancel}
            </button>
          )}
        </div>
      </div>
      <OrderItemsTable order={order} />
      {confirming && (
        <CancelOrderDialog
          orderId={order.id}
          onClose={() => setConfirming(false)}
          onCancelled={() => {
            setConfirming(false)
            reload()
          }}
        />
      )}
    </div>
  )
}

function CancelOrderDialog({ orderId, onClose, onCancelled }: { orderId: number; onClose: () => void; onCancelled: () => void }) {
  const { state, submit } = useCancelOrder()
  const pending = state.status === 'pending'

  async function handleConfirm() {
    if (await submit(orderId)) {
      onCancelled()
    }
  }

  return (
    <Modal title={strings.cancelTitle(orderId)} onClose={onClose} locked={pending}>
      <p className="text-sm text-slate-600">{strings.cancelBody}</p>
      {state.status === 'failure' && (
        <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.message}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={pending}
          className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
        >
          {strings.keep}
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={pending}
          className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60"
        >
          {pending ? strings.cancelling : strings.cancel}
        </button>
      </div>
    </Modal>
  )
}
