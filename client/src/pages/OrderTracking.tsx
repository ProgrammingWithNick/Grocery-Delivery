import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Order } from '../types'
import { dummyDashboardOrdersData } from '../assets/assets'
import { ArrowLeftIcon, PhoneIcon } from 'lucide-react'
import OrderOTP from '../components/OrderTracking/OrderOTP'
import LiveMap from '../components/OrderTracking/LiveMap'
import OrderTimeLine from '../components/OrderTracking/OrderTimeLine'

const OrderTracking = () => {


  const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || "₹"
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
            {/* live tracking map */}
            <LiveMap order={order} liveLocation={liveLocation} />
            {/* progrees timeline */}
            <OrderTimeLine order={order}/>

            {/* delivery person info */}
            {order?.deliveryPerson && order.status !== 'delivered' && order.status !== 'cancelled' && (
              <div className="bg-white p-4 rounded-lg shadow-md">
                <div className="flex items-center gap-3">
                  <div className="">
                    <span className="text-white font-semibold text-sm">
                      {order.deliveryPartner.name.charAt(0)}
                    </span>
                  </div>
                  <div className="">
                    <p className="">{order.deliveryPartner.name}</p>
                    <p className="">{order.deliveryPartner?.vehicleType} Delivery Partner</p>
                  </div>
                </div>
                <a href={`tel:${order.deliveryPartner.phone}`} className="">
                  <PhoneIcon className="size-5 text-app-green" />
                </a>
              </div>
            )}
          </div>
          {/* right side -order details sidebar */}
          <div className="space-y-5">
            <div className="bg-white rounded-2xl p-5">
              <h3 className="text-sm font-semibold mb-3 text-app-green flex items-center">Delivery Address</h3>
              <p className="text-sm">{order?.shippingAddress.label}
                <br className="" />
                {order?.shippingAddress.address}
                <br className="" />
                {order?.shippingAddress.city}, {order?.shippingAddress.state} {order?.shippingAddress.zip}
              </p>
            </div>
            {/* items */}
            <div className="bg-white rounded-2xl p-5">
              <h3 className="text-sm font-semibold mb-3 text-app-green flex items-center">Items
                ({order?.items.length})
              </h3>
              <div className="space-y-3">
                {order?.items.map((item,i) => (
                  <div key={i} className="flex items-center gap-3">
                    <img src={item.image} alt={item.name} className="w-12 h-12 object-cover rounded-lg" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                    </div>
                    <p className="text-sm font-semibold text-app-green">{currencySymbol}{(item.price * item.quantity).toFixed(2)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-3 border-t border-app-border space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Subtotal</span>
                  <span className="font-semibold">{currencySymbol}{order?.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Delivery Fee</span>
                  <span className="font-semibold">{order?.deliveryFee === 0 ? "Free" : `${currencySymbol}${order?.deliveryFee.toFixed(2)}`}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-500">Tax</span>
                  <span className="font-semibold">{currencySymbol}{order?.tax.toFixed(2)}</span>
                </div>

                  <div className="flex justify-between">
                  <span className="text-gray-500">Total</span>
                  <span className="font-semibold">{currencySymbol}{order?.total.toFixed(2)}</span>
                </div>

              </div>
            </div>
          </div>
        </div>
      </div>
    </div>  
  )
}

export default OrderTracking