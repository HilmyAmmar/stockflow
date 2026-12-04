import { useState } from 'react'
import type { Product } from '../api/types'
import { ProductsPanel } from '../features/products/ProductsPanel'
import { AdjustStockModal } from '../features/stock/AdjustStockModal'
import { MovementHistory } from '../features/stock/MovementHistory'

export function ProductsPage() {
  const [adjusting, setAdjusting] = useState<Product | null>(null)
  const [viewingHistory, setViewingHistory] = useState<Product | null>(null)
  const [refreshToken, setRefreshToken] = useState(0)

  function handleAdjusted() {
    setAdjusting(null)
    setRefreshToken((current) => current + 1)
  }

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Products</h1>
      <ProductsPanel refreshToken={refreshToken} onAdjustStock={setAdjusting} onShowHistory={setViewingHistory} />
      {adjusting && <AdjustStockModal product={adjusting} onClose={() => setAdjusting(null)} onAdjusted={handleAdjusted} />}
      {viewingHistory && <MovementHistory product={viewingHistory} onClose={() => setViewingHistory(null)} />}
    </>
  )
}
