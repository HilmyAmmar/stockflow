import { useState } from 'react'
import type { Product } from '../api/types'
import { DeleteProductDialog, ProductFormModal } from '../features/products/ProductDialogs'
import { ProductsPanel } from '../features/products/ProductsPanel'
import { AdjustStockModal } from '../features/stock/AdjustStockModal'
import { MovementHistory } from '../features/stock/MovementHistory'
import { SummaryCards } from '../features/summary/SummaryCards'

export function ProductsPage() {
  const [adjusting, setAdjusting] = useState<Product | null>(null)
  const [viewingHistory, setViewingHistory] = useState<Product | null>(null)
  const [editing, setEditing] = useState<{ product: Product | null } | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [refreshToken, setRefreshToken] = useState(0)

  function refresh() {
    setRefreshToken((current) => current + 1)
  }

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <button
          type="button"
          onClick={() => setEditing({ product: null })}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          New product
        </button>
      </div>
      <SummaryCards refreshToken={refreshToken} />
      <ProductsPanel
        refreshToken={refreshToken}
        onAdjustStock={setAdjusting}
        onShowHistory={setViewingHistory}
        onEdit={(product) => setEditing({ product })}
        onDelete={setDeleting}
      />
      {adjusting && (
        <AdjustStockModal
          product={adjusting}
          onClose={() => setAdjusting(null)}
          onAdjusted={() => {
            setAdjusting(null)
            refresh()
          }}
        />
      )}
      {viewingHistory && <MovementHistory product={viewingHistory} onClose={() => setViewingHistory(null)} />}
      {editing && (
        <ProductFormModal
          product={editing.product}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refresh()
          }}
        />
      )}
      {deleting && (
        <DeleteProductDialog
          product={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null)
            refresh()
          }}
        />
      )}
    </>
  )
}
