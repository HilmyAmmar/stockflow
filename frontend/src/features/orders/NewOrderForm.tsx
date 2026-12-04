import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { Order } from '../../api/types'
import { FailureAlert } from '../../components/Feedback'
import { OrderItemsTable } from './OrderDetail'
import { strings } from './strings'
import { useActiveProducts, useCreateOrder } from './useOrders'
import { errorsFromServer, validateOrder, type DraftRow, type OrderErrors } from './validation'

const inputClass = 'w-full rounded-md border px-3 py-2 text-sm focus:outline-none'
const okBorder = 'border-slate-300 focus:border-slate-500'
const errorBorder = 'border-red-400 focus:border-red-500'

let nextRowId = 1
const emptyRow = (): DraftRow => ({ id: nextRowId++, sku: '', qty: '' })

export function NewOrderForm() {
  const [customer, setCustomer] = useState('')
  const [rows, setRows] = useState<DraftRow[]>(() => [emptyRow()])
  const [clientErrors, setClientErrors] = useState<OrderErrors | null>(null)
  const [created, setCreated] = useState<Order | null>(null)
  const products = useActiveProducts()
  const { state, submit } = useCreateOrder()

  const pending = state.status === 'pending'
  const failure = state.status === 'failure' ? state : null
  const errors = clientErrors ?? (failure && failure.fields.length > 0 ? errorsFromServer(failure.fields, rows.length) : null)
  const shortSku = failure?.sku ?? null

  function updateRow(id: number, change: Partial<DraftRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const result = validateOrder(customer, rows)
    if (!result.ok) {
      setClientErrors(result.errors)
      return
    }
    setClientErrors(null)
    const order = await submit(result.input)
    if (order) {
      setCreated(order)
    }
  }

  function handleStartOver() {
    setCreated(null)
    setCustomer('')
    setRows([emptyRow()])
  }

  if (created) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-md bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {strings.created(created.id, created.customer)}
        </p>
        <OrderItemsTable order={created} />
        <div className="flex gap-3">
          <Link to={`/orders/${created.id}`} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
            {strings.viewOrder}
          </Link>
          <button type="button" onClick={handleStartOver} className="rounded-md px-4 py-2 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-100">
            {strings.anotherOrder}
          </button>
        </div>
      </div>
    )
  }

  const productOptions = products.state.status === 'success' ? products.state.data.products : []

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-3xl space-y-5">
      <div>
        <label htmlFor="order-customer" className="mb-1 block text-sm font-medium">
          {strings.customer}
        </label>
        <input
          id="order-customer"
          value={customer}
          onChange={(event) => setCustomer(event.target.value)}
          maxLength={100}
          placeholder={strings.customerPlaceholder}
          aria-invalid={errors?.customer !== undefined}
          className={`${inputClass} max-w-sm ${errors?.customer ? errorBorder : okBorder}`}
        />
        {errors?.customer && <p className="mt-1 text-sm text-red-700">{errors.customer}</p>}
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-medium">{strings.items}</legend>
        {products.state.status === 'failure' && (
          <FailureAlert title={strings.productsFailure} message={products.state.message} onRetry={products.reload} />
        )}
        {products.state.status === 'empty' && <p className="text-sm text-slate-500">{strings.noActiveProducts}</p>}

        {rows.map((row, index) => {
          const rowErrors = errors?.rows[index]
          const short = shortSku !== null && row.sku === shortSku
          return (
            <div key={row.id} className={`rounded-md p-2 ${short ? 'bg-red-50 ring-1 ring-red-300' : ''}`}>
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <select
                    value={row.sku}
                    onChange={(event) => updateRow(row.id, { sku: event.target.value })}
                    disabled={products.state.status !== 'success'}
                    aria-label={`${strings.product} ${index + 1}`}
                    aria-invalid={rowErrors?.sku !== undefined || short}
                    className={`${inputClass} bg-white ${rowErrors?.sku || short ? errorBorder : okBorder}`}
                  >
                    <option value="">{products.state.status === 'loading' ? strings.loadingProducts : strings.chooseProduct}</option>
                    {productOptions.map((product) => (
                      <option key={product.id} value={product.sku}>
                        {strings.productOption(product.sku, product.name, product.stock)}
                      </option>
                    ))}
                  </select>
                  {rowErrors?.sku && <p className="mt-1 text-sm text-red-700">{rowErrors.sku}</p>}
                  {short && failure?.available !== null && failure?.available !== undefined && (
                    <p role="alert" className="mt-1 text-sm font-medium text-red-700">
                      {strings.onlyAvailable(failure.available)}
                    </p>
                  )}
                </div>
                <div className="w-24">
                  <input
                    value={row.qty}
                    onChange={(event) => updateRow(row.id, { qty: event.target.value })}
                    inputMode="numeric"
                    placeholder={strings.qty}
                    aria-label={`${strings.qty} ${index + 1}`}
                    aria-invalid={rowErrors?.qty !== undefined}
                    className={`${inputClass} ${rowErrors?.qty ? errorBorder : okBorder}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                  disabled={rows.length === 1}
                  aria-label={`${strings.removeItem} ${index + 1}`}
                  className="rounded-md px-2 py-2 text-lg leading-none text-slate-500 hover:text-slate-900 disabled:opacity-30"
                >
                  ×
                </button>
              </div>
              {rowErrors?.qty && <p className="mt-1 text-sm text-red-700">{rowErrors.qty}</p>}
            </div>
          )
        })}
        {errors?.items && <p className="text-sm text-red-700">{errors.items}</p>}
        <button
          type="button"
          onClick={() => setRows((current) => [...current, emptyRow()])}
          className="rounded-md px-3 py-1.5 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-100"
        >
          {strings.addItem}
        </button>
      </fieldset>

      {failure && failure.fields.length === 0 && failure.sku === null && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {failure.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {pending ? strings.placing : strings.placeOrder}
      </button>
    </form>
  )
}
