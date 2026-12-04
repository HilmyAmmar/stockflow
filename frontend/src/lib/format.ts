const rupiahFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

export function formatRupiah(amount: number): string {
  return `Rp ${rupiahFormatter.format(amount)}`
}

export function formatRelative(iso: string | null, now: Date): string {
  if (iso === null) {
    return '—'
  }
  const then = new Date(iso)
  if (Number.isNaN(then.getTime())) {
    return '—'
  }
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000)
  if (seconds < MINUTE) {
    return 'just now'
  }
  if (seconds < HOUR) {
    return `${Math.floor(seconds / MINUTE)}m ago`
  }
  if (seconds < DAY) {
    return `${Math.floor(seconds / HOUR)}h ago`
  }
  if (seconds < WEEK) {
    return `${Math.floor(seconds / DAY)}d ago`
  }
  return dateFormatter.format(then)
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormatter.format(date)
}
