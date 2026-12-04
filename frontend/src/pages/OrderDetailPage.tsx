import { useParams } from 'react-router'
import { OrderDetail } from '../features/orders/OrderDetail'

export function OrderDetailPage() {
  const { id } = useParams()
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Order #{id}</h1>
      <OrderDetail key={id} orderId={Number(id)} />
    </>
  )
}
