import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarIcon, ChevronRightIcon, PackageIcon } from 'lucide-react'
import type { Order } from '../types'
import { useCart } from '../context/CartContext'
import { dummyDashboardOrdersData, statusColors } from '../assets/assets'

type Status = 'placed' | 'out-for-delivery' | 'delivered'

// Reads any spelling: "Out for delivery", "out_for_delivery", "Delivered", "Order Placed"...
const getStatus = (value: unknown): Status => {
  const s = String(value ?? '').toLowerCase()
  if (['out', 'ship', 'transit', 'dispatch', 'on the way'].some((w) => s.includes(w))) {
    return 'out-for-delivery'
  }
  if (s.includes('deliver')) return 'delivered'
  return 'placed'
}

const STATUS_LABEL: Record<Status, string> = {
  placed: 'Placed',
  'out-for-delivery': 'Out for delivery',
  delivered: 'Delivered',
}

// const STATUS_STYLE: Record<Status, string> = {
//   placed: 'bg-app-yellow text-app-green',
//   'out-for-delivery': 'bg-app-blue text-white',
//   delivered: 'bg-app-green text-white',
// }

const MyOrders = () => {
  const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || "₹"

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('all')
  const [searchParam, setSearchParam] = useSearchParams()

  const tabs = ["all", "placed", "out-for-delivery", "delivered"]

  const { clearCart } = useCart()

  useEffect(() => {
    const fetchOrders = () => {
      setOrders(dummyDashboardOrdersData as unknown as Order[])
      setLoading(false)
    }

    // coming from checkout: empty the cart, clean the URL, then load orders
    if (searchParam.get('clearCart')) {
      clearCart()
      setSearchParam({}, { replace: true })
      const timer = setTimeout(fetchOrders, 2000)
      return () => clearTimeout(timer)
    }

    fetchOrders()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // tabs filter the list on the page (no need to reload orders on every tab click)
  const filteredOrders = orders.filter(
    (order) => activeTab === 'all' || getStatus(order.status) === activeTab
  )

  const countFor = (tab: string) =>
    tab === 'all' ? orders.length : orders.filter((o) => getStatus(o.status) === tab).length

  return (
    <div className='min-h-screen bg-app-cream mb-20'>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <h1 className="text-xl sm:text-2xl font-semibold text-app-green mb-4 sm:mb-6">My Orders</h1>

        {/* tabs */}
        <div className="flex flex-wrap gap-2 mb-5 sm:mb-6">
          {tabs.map((tab) => (
            <button
              key={tab}
              className={`inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-sm rounded-md transition-colors ${activeTab === tab ? 'bg-app-green text-white' : 'bg-app-light text-app-green'}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab === 'all' ? 'All Orders' : STATUS_LABEL[tab as Status]}
              {!loading && (
                <span className={`min-w-5 px-1.5 text-xs rounded-full ${activeTab === tab ? 'bg-white/25' : 'bg-white'}`}>
                  {countFor(tab)}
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
                      className={`px-2 py-1 rounded-md text-xs sm:text-sm font-medium ${statusColors[order.status] || 'bg-orange-100 text-orange-700'
                        }`}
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