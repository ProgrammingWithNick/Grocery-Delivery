import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Order } from '../types'
import { dummyDashboardOrdersData } from '../assets/assets'
import { ArrowLeftIcon, PhoneIcon } from 'lucide-react'
import OrderOTP from '../components/OrderTracking/OrderOTP'
import LiveMap from '../components/OrderTracking/LiveMap'
import OrderTimeLine from '../components/OrderTracking/OrderTimeLine'

type Status = 'placed' | 'out-for-delivery' | 'delivered' | 'cancelled'

// Reads any spelling: "Out for Delivery", "out_for_delivery", "Delivered", "Cancelled"...
const getStatus = (value: unknown): Status => {
  const s = String(value ?? '').toLowerCase()
  if (s.includes('cancel')) return 'cancelled'
  if (s.includes('delivered')) return 'delivered'
  if (['out', 'deliver', 'ship', 'transit', 'dispatch', 'on the way'].some((w) => s.includes(w))) {
    return 'out-for-delivery'
  }
  return 'placed'
}

const STATUS_LABEL: Record<Status, string> = {
  placed: 'Placed',
  'out-for-delivery': 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const STATUS_STYLE: Record<Status, string> = {
  placed: 'bg-yellow-500',
  'out-for-delivery': 'bg-blue-500',
  delivered: 'bg-green-500',
  cancelled: 'bg-red-500',
}

const money = (value: unknown) => Number(value ?? 0).toFixed(2)

const OrderTracking = () => {
  const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || '₹'
  const { id } = useParams()
  const navigate = useNavigate()

  // set this when live GPS data arrives from your backend (LiveMap reads it)
  const [liveLocation] = useState<{ lat: number; lng: number } | null>(null)

  const order = useMemo(
    () => (dummyDashboardOrdersData.find((o) => o._id === id) as unknown as Order | undefined) ?? null,
    [id]
  )

  // order not found
  if (!order) {
    return (
      <div className="min-h-screen bg-app-light flex flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-xl sm:text-2xl font-bold">Order not found</h1>
        <p className="text-sm text-gray-600">We couldn&apos;t find an order with this ID.</p>
        <button
          onClick={() => navigate('/orders')}
          className="mt-2 px-5 py-2.5 rounded-md bg-app-green text-white font-medium"
        >
          Back to orders
        </button>
      </div>
    )
  }

  const status = getStatus(order.status)
  const items = order.items ?? []
  const partner = order.deliveryPartner
  const address = order.shippingAddress

  // Demo fallback: a real order should come with a deliveryOtp from your backend.
  const deliveryOtp =
    (order as unknown as { deliveryOtp?: string | number }).deliveryOtp ??
    String((parseInt(String(order._id).slice(-4), 16) || 0) % 10000).padStart(4, '0')

  return (
    <div className="min-h-screen bg-app-light p-4 sm:p-6">
      <div className="max-w-6xl mx-auto">
        {/* header */}
        <button
          onClick={() => navigate('/orders')}
          className="flex items-center gap-2 text-app-dark font-semibold mb-4"
        >
          <ArrowLeftIcon className="size-4" /> Back to orders
        </button>

        {/* order id date status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">
              Order #{String(order._id).slice(-8).toUpperCase()}
            </h1>
            <p className="text-sm sm:text-base text-gray-600">
              Placed on{' '}
              {new Date(order.createdAt).toLocaleDateString('en-IN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>

          <span
            className={`self-start sm:self-auto px-4 py-2 rounded-full text-sm sm:text-base text-white font-semibold ${STATUS_STYLE[status]}`}
          >
            {STATUS_LABEL[status]}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* left side - timeline + map area */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            {/* otp card */}
            <OrderOTP order={{ ...order, deliveryOtp }} />

            {/* live tracking map */}
            <LiveMap order={order} liveLocation={liveLocation} />

            {/* progress timeline */}
            <OrderTimeLine order={order} />

            {/* delivery partner info */}
            {partner && status !== 'delivered' && status !== 'cancelled' && (
              <div className="bg-white p-4 rounded-lg shadow-md flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-10 shrink-0 rounded-full bg-app-green flex items-center justify-center">
                    <span className="text-white font-semibold text-sm">
                      {String(partner.name ?? '?').charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{partner.name}</p>
                    <p className="text-sm text-gray-500 truncate">
                      {partner.vehicleType} Delivery Partner
                    </p>
                  </div>
                </div>

                {partner.phone && (
                  <a
                    href={`tel:${partner.phone}`}
                    aria-label="Call delivery partner"
                    className="size-10 shrink-0 rounded-full bg-app-green/10 flex items-center justify-center hover:bg-app-green/20 transition-colors"
                  >
                    <PhoneIcon className="size-5 text-app-green" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* right side - order details sidebar */}
          <div className="space-y-4 sm:space-y-5 lg:sticky lg:top-4 h-fit">
            {/* address */}
            <div className="bg-white rounded-2xl p-4 sm:p-5">
              <h3 className="text-sm font-semibold mb-3 text-app-green">Delivery Address</h3>
              {address ? (
                <p className="text-sm text-gray-700 leading-relaxed">
                  {address.label}
                  <br />
                  {address.address}
                  <br />
                  {address.city}, {address.state} {address.zip}
                </p>
              ) : (
                <p className="text-sm text-gray-500">No address available</p>
              )}
            </div>

            {/* items */}
            <div className="bg-white rounded-2xl p-4 sm:p-5">
              <h3 className="text-sm font-semibold mb-3 text-app-green">
                Items ({items.length})
              </h3>

              <div className="space-y-3">
                {items.map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="size-12 shrink-0 object-cover rounded-lg"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                    </div>
                    <p className="text-sm font-semibold text-app-green">
                      {currencySymbol}
                      {money(Number(item.price ?? 0) * Number(item.quantity ?? 1))}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-app-border space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Subtotal</span>
                  <span className="font-semibold">
                    {currencySymbol}
                    {money(order.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Delivery Fee</span>
                  <span className="font-semibold">
                    {Number(order.deliveryFee ?? 0) === 0
                      ? 'Free'
                      : `${currencySymbol}${money(order.deliveryFee)}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Tax</span>
                  <span className="font-semibold">
                    {currencySymbol}
                    {money(order.tax)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-dashed border-app-border text-base">
                  <span className="font-semibold">Total</span>
                  <span className="font-bold">
                    {currencySymbol}
                    {money(order.total)}
                  </span>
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