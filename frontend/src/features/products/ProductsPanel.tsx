import { useState } from 'react'
import type { Product, ProductFilter } from '../../api/types'
import { EmptyState, FailureAlert, RefreshNotice } from '../../components/Feedback'
import { useDebounce } from '../../lib/hooks'
import { ProductTable, ProductTableSkeleton } from './ProductTable'
import { strings } from './strings'
import { useProducts } from './useProducts'

const PAGE_LIMIT = 20

const pageButton =
  'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

type ProductsPanelProps = {
  refreshToken: number
  onAdjustStock: (product: Product) => void
  onShowHistory: (product: Product) => void
  onEdit: (product: Product) => void
  onDelete: (product: Product) => void
}

export function ProductsPanel({ refreshToken, onAdjustStock, onShowHistory, onEdit, onDelete }: ProductsPanelProps) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ProductFilter>('all')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search.trim(), 300)
  const { state, reload } = useProducts({ search: debouncedSearch, filter, page, limit: PAGE_LIMIT }, refreshToken)

  function handleSearchChange(value: string) {
    setSearch(value)
    setPage(1)
  }

  function handleFilterChange(value: ProductFilter) {
    setFilter(value)
    setPage(1)
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => handleSearchChange(event.target.value)}
          aria-label={strings.searchLabel}
          placeholder={strings.searchPlaceholder}
          maxLength={100}
          className="w-full max-w-xs rounded-md border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
        />
        <div role="group" aria-label={strings.filterLabel} className="flex flex-wrap gap-1 rounded-lg bg-slate-200/60 p-1">
          {strings.filters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => handleFilterChange(value)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {state.status === 'loading' && <ProductTableSkeleton />}

      {state.status === 'failure' && <FailureAlert title={strings.failureTitle} message={state.message} onRetry={reload} />}

      {(state.status === 'success' || state.status === 'empty') && state.refreshError !== null && (
        <RefreshNotice message={state.refreshError} onRetry={reload} />
      )}

      {state.status === 'empty' && <NoProducts search={debouncedSearch} filter={filter} page={page} onFirstPage={() => setPage(1)} />}

      {state.status === 'success' && (
        <>
          <ProductTable
            products={state.data.products}
            busy={state.refreshing}
            onAdjustStock={onAdjustStock}
            onShowHistory={onShowHistory}
            onEdit={onEdit}
            onDelete={onDelete}
          />
          <nav aria-label="Pagination" className="mt-3 flex items-center justify-between text-sm text-slate-600">
            <span>
              {strings.showing(
                (state.data.page - 1) * state.data.limit + 1,
                (state.data.page - 1) * state.data.limit + state.data.products.length,
                state.data.total,
              )}
            </span>
            <div className="flex gap-2">
              <button type="button" className={pageButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                {strings.previous}
              </button>
              <button
                type="button"
                className={pageButton}
                disabled={page * state.data.limit >= state.data.total}
                onClick={() => setPage(page + 1)}
              >
                {strings.next}
              </button>
            </div>
          </nav>
        </>
      )}
    </section>
  )
}

function NoProducts({ search, filter, page, onFirstPage }: { search: string; filter: ProductFilter; page: number; onFirstPage: () => void }) {
  if (page > 1) {
    return (
      <EmptyState
        title={strings.pageBeyondEnd}
        action={
          <button type="button" onClick={onFirstPage} className="text-sm font-medium text-slate-900 underline">
            {strings.firstPage}
          </button>
        }
      />
    )
  }
  if (search !== '') {
    return <EmptyState title={strings.noMatch(search)} description={strings.noMatchHint} />
  }
  const [title, description] = strings.emptyByFilter[filter]
  return <EmptyState title={title} description={description} />
}
