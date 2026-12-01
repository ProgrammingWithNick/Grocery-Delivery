import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Order } from '../types'
import { dummyDashboardOrdersData } from '../assets/assets'
import { ArrowLeftIcon } from 'lucide-react'
import OrderOTP from '../components/OrderTracking/OrderOTP'

const OrderTracking = () => {

  const {id} = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [liveLocation, setLiveLocation] = useState<{ lat: number; lng: number } | null>(null)

  useEffect(() => {
    setOrder(dummyDashboardOrdersData.find((o) => o._id === id) as unknown as any)
    setLoading(false)
  }, [id, navigate])
  if (loading) {
    return <div>Loading...</div>
  }

  if (!order) null

  return (
    <div className="min-h-screen bg-app-light p-4">
      <div className="max-w-6xl mx-auto px-4">
        {/* header */}
        <button onClick={() => navigate('/orders')} className="flex items-center gap-2 text-app-dark font-semibold mb-4">
          <ArrowLeftIcon className="size-4" />back to orders
        </button>
        {/* order id date status */}
        <div className="flex items-center justify-between mb-8">
          <div className="">
            <h1 className="text-2xl font-bold">order # {order!._id.slice(-8).toUpperCase()}</h1>
            <p className="text-gray-600">Placed on {new Date(order!.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
          </div>
          <span className="">
            <span className={`px-4 py-2 rounded-full text-white font-semibold ${order!.status === 'delivered' ? 'bg-green-500' : order!.status === 'shipped' ? 'bg-blue-500' : order!.status === 'processing' ? 'bg-yellow-500' : 'bg-gray-500'}`}>
              {order!.status}
            </span>
          </span>
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          {/* left site - timeline + map area */}
          <div className="lg:col-span-2 space-y-6">
            {/* otp card */}
            <OrderOTP order={order} />

          </div>
          {/* right side -order details sidebar */}
        </div>
      </div>
    </div>
  )
}

export default OrderTracking