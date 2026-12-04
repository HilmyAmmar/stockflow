import { useState, type FormEvent } from 'react'
import type { MovementType, Product } from '../../api/types'
import { Modal } from '../../components/Modal'
import { strings } from './strings'
import { useAdjustStock } from './useStock'
import { parseQty } from '../../lib/qty'

type AdjustStockModalProps = {
  product: Product
  onClose: () => void
  onAdjusted: () => void
}

const inputClass = 'w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none'

export function AdjustStockModal({ product, onClose, onAdjusted }: AdjustStockModalProps) {
  const [type, setType] = useState<MovementType>('in')
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [qtyError, setQtyError] = useState<string | null>(null)
  const { state, submit } = useAdjustStock(product.id)
  const pending = state.status === 'pending'
  const failure = state.status === 'failure' ? state : null
  const fieldError = (field: string) => failure?.fields.find((item) => item.field === field)?.message

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsed = parseQty(qty)
    if (!parsed.ok) {
      setQtyError(parsed.error)
      return
    }
    setQtyError(null)
    if (await submit({ type, qty: parsed.value, note: note.trim() })) {
      onAdjusted()
    }
  }

  return (
    <Modal title={strings.adjustTitle(product.name)} onClose={onClose} locked={pending}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-sm text-slate-600">{strings.currentStock(product.stock)}</p>

        <fieldset>
          <legend className="mb-1 text-sm font-medium">{strings.direction}</legend>
          <div className="flex gap-4 text-sm">
            {(['in', 'out'] as const).map((value) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="type" value={value} checked={type === value} onChange={() => setType(value)} />
                {value === 'in' ? strings.stockIn : strings.stockOut}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="adjust-qty" className="mb-1 block text-sm font-medium">
            {strings.qty}
          </label>
          <input
            id="adjust-qty"
            inputMode="numeric"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
            aria-invalid={qtyError !== null}
            className={inputClass}
          />
          {(qtyError ?? fieldError('qty')) && <p className="mt-1 text-sm text-red-700">{qtyError ?? fieldError('qty')}</p>}
        </div>

        <div>
          <label htmlFor="adjust-note" className="mb-1 block text-sm font-medium">
            {strings.note}
          </label>
          <textarea
            id="adjust-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={200}
            rows={2}
            placeholder={strings.notePlaceholder}
            className={inputClass}
          />
          {fieldError('note') && <p className="mt-1 text-sm text-red-700">{fieldError('note')}</p>}
        </div>

        {failure && failure.fields.length === 0 && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {failure.available !== null ? strings.insufficient(failure.available) : failure.message}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            {strings.cancel}
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {pending ? strings.saving : strings.save}
          </button>
        </div>
      </form>
    </Modal>
  )
}
