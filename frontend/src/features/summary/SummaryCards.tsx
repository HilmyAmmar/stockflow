import { FailureAlert, RefreshNotice } from '../../components/Feedback'
import { formatRupiah } from '../../lib/format'
import { strings } from './strings'
import { useSummary } from './useSummary'

const gridClass = 'mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4'

function Card({ label, value, hint, warning = false }: { label: string; value: string; hint: string; warning?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${warning ? 'text-amber-700' : ''}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
    </div>
  )
}

export function SummaryCards({ refreshToken }: { refreshToken: number }) {
  const { state, reload } = useSummary(refreshToken)

  if (state.status === 'loading') {
    return (
      <div role="status" aria-label={strings.loading} className={gridClass}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-[86px] animate-pulse rounded-lg border border-slate-200 bg-white" />
        ))}
      </div>
    )
  }

  if (state.status === 'failure') {
    return (
      <div className="mb-6">
        <FailureAlert title={strings.failureTitle} message={state.message} onRetry={reload} />
      </div>
    )
  }

  const summary = state.data
  return (
    <>
      {state.refreshError !== null && <RefreshNotice message={state.refreshError} onRetry={reload} />}
      <div aria-busy={state.refreshing} className={`${gridClass} ${state.refreshing ? 'opacity-60' : ''}`}>
        <Card label={strings.totalProducts} value={String(summary.totalProducts)} hint={strings.totalProductsHint} />
        <Card label={strings.activeProducts} value={String(summary.activeProducts)} hint={strings.activeProductsHint} />
        <Card label={strings.stockValue} value={formatRupiah(summary.totalStockValue)} hint={strings.stockValueHint} />
        <Card
          label={strings.lowStock}
          value={String(summary.lowStockCount)}
          hint={strings.lowStockHint}
          warning={summary.lowStockCount > 0}
        />
      </div>
    </>
  )
}
