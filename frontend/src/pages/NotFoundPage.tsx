import { Link } from 'react-router'
import { PageHeader } from '../components/PageHeader'

export function NotFoundPage() {
  return (
    <div>
      <PageHeader title="Page not found" />
      <p className="text-slate-600">
        There is nothing at this address.{' '}
        <Link to="/" className="font-medium text-slate-900 underline">
          Back to products
        </Link>
      </p>
    </div>
  )
}
