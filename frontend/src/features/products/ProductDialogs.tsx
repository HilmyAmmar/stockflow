import { useState, type FormEvent, type ReactNode } from 'react'
import type { Product } from '../../api/types'
import { Modal } from '../../components/Modal'
import { strings } from './strings'
import { useDeleteProduct, useSaveProduct } from './useProducts'
import { errorsFromServer, validateProduct, type ProductDraft, type ProductErrors } from './validation'

const inputClass =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none read-only:bg-slate-100 read-only:text-slate-500'

const cancelButton = 'rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50'

type ProductFormModalProps = {
  product: Product | null
  onClose: () => void
  onSaved: () => void
}

export function ProductFormModal({ product, onClose, onSaved }: ProductFormModalProps) {
  const [draft, setDraft] = useState<ProductDraft>(() =>
    product === null
      ? { sku: '', name: '', price: '', isActive: true }
      : { sku: product.sku, name: product.name, price: String(product.price), isActive: product.isActive },
  )
  const [errors, setErrors] = useState<ProductErrors>({})
  const { state, submit } = useSaveProduct(product)
  const pending = state.status === 'pending'
  const failure = state.status === 'failure' ? state : null

  function update(change: Partial<ProductDraft>) {
    setDraft((current) => ({ ...current, ...change }))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const result = validateProduct(draft)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    if (await submit(result.input)) {
      onSaved()
    }
  }

  const serverErrors = failure ? errorsFromServer(failure.fields) : {}
  const skuError = errors.sku ?? serverErrors.sku ?? (failure && failure.sku !== null ? failure.message : undefined)
  const nameError = errors.name ?? serverErrors.name
  const priceError = errors.price ?? serverErrors.price
  const generalError = failure && failure.fields.length === 0 && failure.sku === null ? failure.message : null

  return (
    <Modal title={product === null ? strings.createTitle : strings.editTitle(product.name)} onClose={onClose} locked={pending}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field id="product-sku" label={strings.sku} error={skuError}>
          <input
            id="product-sku"
            value={draft.sku}
            onChange={(event) => update({ sku: event.target.value })}
            readOnly={product !== null}
            maxLength={40}
            placeholder={strings.skuPlaceholder}
            aria-invalid={skuError !== undefined}
            aria-describedby={product !== null ? 'product-sku-locked' : undefined}
            className={`${inputClass} font-mono`}
          />
          {product !== null && (
            <p id="product-sku-locked" className="mt-1 text-xs text-slate-500">
              {strings.skuLocked}
            </p>
          )}
        </Field>

        <Field id="product-name" label={strings.name} error={nameError}>
          <input
            id="product-name"
            value={draft.name}
            onChange={(event) => update({ name: event.target.value })}
            maxLength={120}
            aria-invalid={nameError !== undefined}
            className={inputClass}
          />
        </Field>

        <Field id="product-price" label={strings.price} error={priceError}>
          <input
            id="product-price"
            inputMode="numeric"
            value={draft.price}
            onChange={(event) => update({ price: event.target.value })}
            aria-invalid={priceError !== undefined}
            className={`${inputClass} tabular-nums`}
          />
        </Field>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={draft.isActive} onChange={(event) => update({ isActive: event.target.checked })} />
          {strings.activeLabel}
        </label>

        {product === null && <p className="text-sm text-slate-500">{strings.newStockHint}</p>}

        {generalError && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {generalError}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={pending} className={cancelButton}>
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

function Field({ id, label, error, children }: { id: string; label: string; error: string | undefined; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  )
}

type DeleteProductDialogProps = {
  product: Product
  onClose: () => void
  onDeleted: () => void
}

export function DeleteProductDialog({ product, onClose, onDeleted }: DeleteProductDialogProps) {
  const { state, submit } = useDeleteProduct()
  const pending = state.status === 'pending'

  async function handleConfirm() {
    if (await submit(product.id)) {
      onDeleted()
    }
  }

  return (
    <Modal title={strings.deleteTitle(product.name)} onClose={onClose} locked={pending}>
      <p className="text-sm text-slate-600">{strings.deleteBody(product.sku)}</p>
      {state.status === 'failure' && (
        <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.message}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={pending} className={cancelButton}>
          {strings.keep}
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={pending}
          className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60"
        >
          {pending ? strings.deleting : strings.delete}
        </button>
      </div>
    </Modal>
  )
}
