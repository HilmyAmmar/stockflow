import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-slate-600">
        There is nothing at this address.{' '}
        <Link to="/" className="font-medium text-slate-900 underline">
          Back to products
        </Link>
      </p>
    </>
  )
}
