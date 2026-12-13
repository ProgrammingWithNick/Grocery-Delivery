import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import type { Order } from '../types'
import api, { getErrorMessage } from '../lib/api'
import { ArrowLeftIcon, CheckIcon, CopyIcon, Loader2Icon, PhoneIcon } from 'lucide-react'
import OrderOTP from '../components/OrderTracking/OrderOTP'
import LiveMap from '../components/OrderTracking/LiveMap'
import OrderTimeLine from '../components/OrderTracking/OrderTimeLine'
import { payForOrder } from '../lib/razorpay'

type Status = 'placed' | 'out-for-delivery' | 'delivered' | 'cancelled'

// Backend statuses: Placed, Confirmed, Preparing, Out for Delivery, Delivered, Cancelled
const getStatus = (value: unknown): Status => {
  const s = String(value ?? '').toLowerCase()
  if (s === 'cancelled') return 'cancelled'
  if (s === 'delivered') return 'delivered'
  if (s === 'out for delivery') return 'out-for-delivery'
  return 'placed' // Placed, Confirmed, Preparing
}

const STATUS_STYLE: Record<Status, string> = {
  placed: 'bg-yellow-500',
  'out-for-delivery': 'bg-blue-500',
  delivered: 'bg-green-500',
  cancelled: 'bg-red-500',
}

const POLL_MS = 7000 // how often the live location refreshes

const money = (value: unknown) => Number(value ?? 0).toFixed(2)

// the backend sends the partner as "deliveryPartnerId" (populated), the page uses "deliveryPartner"
const normalizeOrder = (o: any): Order =>
  ({
    ...o,
    deliveryPartner:
      o.deliveryPartnerId && typeof o.deliveryPartnerId === 'object' ? o.deliveryPartnerId : null,
  }) as Order

const OrderTracking = () => {
  const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || '₹'
  const { id } = useParams()
  const navigate = useNavigate()

  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)
  const [paying, setPaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [liveLocation, setLiveLocation] = useState<{ lat: number; lng: number } | null>(null)

  const rawStatus = order?.status
  const isFinal = rawStatus === 'Delivered' || rawStatus === 'Cancelled'
  const hasOrder = Boolean(order)

  // load the order
  useEffect(() => {
    if (!id) return

    let cancelled = false
    setLoading(true)

    api
      .get(`/orders/${id}`)
      .then(({ data }) => {
        if (cancelled) return
        setOrder(normalizeOrder(data))
        setLiveLocation(data.liveLocation ?? null)
      })
      .catch(() => {
        // 404 or a bad id: the "Order not found" screen shows
        if (!cancelled) setOrder(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id])

  // refresh status and live location every few seconds until the order is finished
  useEffect(() => {
    if (!id || !hasOrder || isFinal) return

    const timer = setInterval(async () => {
      if (document.hidden) return // do not poll while the tab is in the background
      try {
        const { data } = await api.get(`/orders/${id}/track`)
        setLiveLocation(data.liveLocation ?? null)
        setOrder((prev) =>
          prev
            ? ({
                ...prev,
                status: data.status,
                statusHistory: data.statusHistory,
                deliveryPartner: data.deliveryPartner ?? prev.deliveryPartner,
              } as Order)
            : prev
        )
      } catch {
        // ignore one failed refresh, the next one will try again
      }
    }, POLL_MS)

    return () => clearInterval(timer)
  }, [id, hasOrder, isFinal])

  const handleCancel = async () => {
    if (!window.confirm('Cancel this order?')) return
    setCancelling(true)
    try {
      const { data } = await api.put(`/orders/${id}/cancel`)
      setOrder(normalizeOrder(data))
      setLiveLocation(null)
      toast.success('Order cancelled')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  // copy the partner's number (shown on computers)
  const handleCopyPhone = (phone: string) => {
    navigator.clipboard
      .writeText(phone)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => toast.error('Could not copy the number'))
  }

  // open the Razorpay window for an unpaid online order
  const handlePayNow = async () => {
    if (!id) return
    setPaying(true)
    try {
      const result = await payForOrder(id)
      if (result === 'paid') {
        toast.success('Payment successful!')
        const { data } = await api.get(`/orders/${id}`)
        setOrder(normalizeOrder(data))
      }
    } catch (err) {
      toast.error(getErrorMessage(err), { duration: 6000 })
    } finally {
      setPaying(false)
    }
  }

  // loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-app-green" />
      </div>
    )
  }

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
  const deliveryOtp = String((order as unknown as { deliveryOtp?: string }).deliveryOtp ?? '')
  const needsPayment =
    (order as any).paymentMethod === 'razorpay' && !(order as any).isPaid && order.status === 'Placed'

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

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            {needsPayment && (
              <button
                onClick={handlePayNow}
                disabled={paying}
                className="px-4 py-2 rounded-full text-sm font-semibold text-white bg-app-green hover:bg-app-green-dark disabled:opacity-50 transition-colors"
              >
                {paying ? 'Opening...' : 'Pay now'}
              </button>
            )}
            {order.status === 'Placed' && !(order as any).isPaid && (
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="px-4 py-2 rounded-full text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-50 transition-colors"
              >
                {cancelling ? 'Cancelling...' : 'Cancel order'}
              </button>
            )}
            <span
              className={`px-4 py-2 rounded-full text-sm sm:text-base text-white font-semibold ${STATUS_STYLE[status]}`}
            >
              {order.status}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* left side - timeline + map area */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            {/* otp card: only while the order is active */}
            {!isFinal && <OrderOTP order={{ ...order, deliveryOtp }} />}

            {/* live tracking map */}
            <LiveMap order={order} liveLocation={liveLocation} />

            {/* progress timeline */}
            <OrderTimeLine order={order} />

            {/* delivery partner info */}
            {partner && status !== 'delivered' && status !== 'cancelled' && (
              <div className="relative overflow-hidden bg-white rounded-2xl shadow-md ring-1 ring-gray-100 p-4 sm:p-5">
                {/* soft green glow */}
                <div className="pointer-events-none absolute -right-8 -top-8 size-28 rounded-full bg-app-green/10 blur-2xl" />

                <p className="relative mb-3 text-[11px] font-semibold uppercase tracking-wider text-app-green/70">
                  Your delivery partner
                </p>

                <div className="relative flex flex-wrap items-center justify-between gap-4">
                  {/* avatar + name */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative">
                      <div className="size-12 shrink-0 rounded-full bg-gradient-to-br from-app-green to-emerald-500 flex items-center justify-center shadow-md shadow-app-green/30">
                        <span className="text-white font-semibold text-lg">
                          {String(partner.name ?? '?').charAt(0).toUpperCase()}
                        </span>
                      </div>
                      {/* online dot */}
                      <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full bg-green-500 ring-2 ring-white" />
                    </div>

                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{partner.name}</p>
                      <p className="text-sm text-gray-500 capitalize truncate">
                        {partner.vehicleType} delivery partner
                      </p>
                    </div>
                  </div>

                  {partner.phone && (
                    <>
                      {/* computer: number + copy (no phone icon) */}
                      <div className="hidden md:flex items-center gap-1 rounded-full bg-app-cream pl-4 pr-1 py-1 ring-1 ring-gray-200">
                        <span className="text-sm font-semibold tracking-wide text-gray-800 tabular-nums">
                          {partner.phone}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyPhone(String(partner.phone))}
                          aria-label="Copy phone number"
                          className={`ml-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                            copied
                              ? 'bg-green-500 text-white'
                              : 'bg-white text-app-green shadow-sm hover:bg-app-green hover:text-white'
                          }`}
                        >
                          {copied ? (
                            <>
                              <CheckIcon className="size-3.5" /> Copied
                            </>
                          ) : (
                            <>
                              <CopyIcon className="size-3.5" /> Copy
                            </>
                          )}
                        </button>
                      </div>

                      {/* phone: a call button that opens the dialer */}
                      <a
                        href={`tel:${partner.phone}`}
                        className="md:hidden inline-flex items-center gap-2 rounded-full bg-app-green px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-app-green/30 active:scale-95 transition-transform"
                      >
                        <PhoneIcon className="size-4" /> Call
                      </a>
                    </>
                  )}
                </div>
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