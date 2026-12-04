import { useParams } from 'react-router'
import { PageHeader } from '../components/PageHeader'

export function OrderDetailPage() {
  const { id } = useParams()
  return <PageHeader title={`Order #${id ?? ''}`} />
}
