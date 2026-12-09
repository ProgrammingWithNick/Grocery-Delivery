import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CalendarIcon, ChevronRightIcon, PackageIcon } from 'lucide-react'
import type { Order } from '../types'
import { useCart } from '../context/CartContext'
import api, { getErrorMessage } from '../lib/api'

type Tab = 'all' | 'in-progress' | 'out-for-delivery' | 'delivered' | 'cancelled'

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'All Orders' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'out-for-delivery', label: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
]

// Backend statuses: Placed, Confirmed, Preparing, Out for Delivery, Delivered, Cancelled
const getTab = (status: unknown): Exclude<Tab, 'all'> => {
  const s = String(status ?? '').toLowerCase()
  if (s === 'out for delivery') return 'out-for-delivery'
  if (s === 'delivered') return 'delivered'
  if (s === 'cancelled') return 'cancelled'
  return 'in-progress' // Placed, Confirmed, Preparing
}

const STATUS_STYLE: Record<string, string> = {
  Placed: 'bg-yellow-100 text-yellow-800',
  Confirmed: 'bg-blue-100 text-blue-700',
  Preparing: 'bg-orange-100 text-orange-700',
  'Out for Delivery': 'bg-sky-100 text-sky-700',
  Delivered: 'bg-green-100 text-green-700',
  Cancelled: 'bg-red-100 text-red-700',
}

const MyOrders = () => {
  const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || '₹'

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('all')
  const [searchParam, setSearchParam] = useSearchParams()

  const { clearCart } = useCart()

  useEffect(() => {
    let cancelled = false

    // coming from checkout: the order is already saved, so empty the cart and clean the URL
    if (searchParam.get('clearCart')) {
      clearCart()
      setSearchParam({}, { replace: true })
      toast.success('Order placed! Check your email for the delivery code.')
    }

    api
      .get('/orders')
      .then(({ data }) => {
        if (!cancelled) setOrders(data as Order[])
      })
      .catch((err) => {
        if (!cancelled) toast.error(getErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // tabs filter the list on the page (no need to reload orders on every tab click)
  const filteredOrders = orders.filter(
    (order) => activeTab === 'all' || getTab(order.status) === activeTab
  )

  const countFor = (tab: Tab) =>
    tab === 'all' ? orders.length : orders.filter((o) => getTab(o.status) === tab).length

  return (
    <div className='min-h-screen bg-app-cream mb-20'>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <h1 className="text-xl sm:text-2xl font-semibold text-app-green mb-4 sm:mb-6">My Orders</h1>

        {/* tabs */}
        <div className="flex flex-wrap gap-2 mb-5 sm:mb-6">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              className={`inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-sm rounded-md transition-colors ${activeTab === key ? 'bg-app-green text-white' : 'bg-app-light text-app-green'}`}
              onClick={() => setActiveTab(key)}
            >
              {label}
              {!loading && (
                <span className={`min-w-5 px-1.5 text-xs rounded-full ${activeTab === key ? 'bg-white/25' : 'bg-white'}`}>
                  {countFor(key)}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* order list */}
        {loading ? (
          <div className="mt-4">Loading orders...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center">
            <PackageIcon className="mx-auto mb-2 text-app-green size-16" />
            <h2 className="text-lg font-semibold text-app-green">No orders found</h2>
            <p className="text-sm text-app-text">Start shopping to place your order</p>
            <Link to="/products" className="mt-4 inline-block px-4 py-2 bg-app-green text-white rounded-md">
              Shop Now
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredOrders.map((order) => (
              <Link
                to={`/orders/${order._id}`}
                key={order._id}
                className="block bg-white border border-app-light rounded-md p-4 hover:shadow-md transition-shadow"
              >
                {/* order id date status */}
                <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
                  {/* left */}
                  <div>
                    <p className="text-sm font-medium text-app-green">
                      Order #{order._id.slice(-8).toUpperCase()}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <CalendarIcon className="size-3 text-app-text-light" />
                      <span className="text-sm text-app-text-light">
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* right */}
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-1 rounded-md text-xs sm:text-sm font-medium ${STATUS_STYLE[order.status] || 'bg-orange-100 text-orange-700'}`}
                    >
                      {order.status}
                    </span>
                    <ChevronRightIcon className="size-4 text-app-text-light" />
                  </div>
                </div>

                {/* item thumbnails */}
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  {order.items.slice(0, 4).map((item, i) => (
                    <img
                      key={i}
                      src={item.image}
                      alt={item.name}
                      className="w-12 h-12 object-cover rounded-md"
                    />
                  ))}
                  {order.items.length > 4 && (
                    <span className="text-sm text-app-text">+{order.items.length - 4} more</span>
                  )}
                </div>

                {/* total items & price */}
                <div className="flex justify-between items-center">
                  <span className="text-sm text-app-text">Total items: {order.items.length}</span>
                  <span className="text-sm font-semibold text-app-green">
                    Total: {currencySymbol}{order.total.toFixed(2)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default MyOrders