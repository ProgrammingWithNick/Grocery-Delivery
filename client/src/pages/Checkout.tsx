import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useCart } from '../context/CartContext'
import type { Address } from '../types'
import api, { getErrorMessage } from '../lib/api'
import { ArrowLeft, CheckIcon, CreditCardIcon, Loader2Icon, MapPinIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import CheckoutAddress from '../components/Checkout/CheckoutAddress'
import CheckoutPayment from '../components/Checkout/CheckoutPayment'
import CheckoutReview from '../components/Checkout/CheckoutReview'
import { payForOrder } from '../lib/razorpay'

// These must match the backend (order.controller.ts).
// They are only used to SHOW the price. The server calculates the real total.
const FREE_DELIVERY_MIN = 500
const DELIVERY_FEE = 30
const TAX_RATE = 0.05

const EMPTY_ADDRESS: Address = {
  _id: '',
  label: '',
  address: '',
  city: '',
  state: '',
  zip: '',
  isDefault: false,
  lat: 0,
  lng: 0,
}

const steps: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'address', label: 'Address', icon: MapPinIcon },
  { key: 'payment', label: 'Payment', icon: CreditCardIcon },
  { key: 'review', label: 'Review', icon: CheckIcon },
]

const Checkout = () => {
  const navigate = useNavigate()
  const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || '₹'

  const { items, cartTotal } = useCart()

  const [addresses, setAddresses] = useState<Address[]>([])
  const [addressesLoading, setAddressesLoading] = useState(true)
  const [address, setAddress] = useState<Address>(EMPTY_ADDRESS)

  // "cod" = Cash on Delivery (online payment is not built yet)
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [step, setStep] = useState('address')
  const [loading, setLoading] = useState(false)

  // load the customer's saved addresses
  useEffect(() => {
    let cancelled = false

    api
      .get('/addresses')
      .then(({ data }) => {
        if (cancelled) return
        const list = data as Address[]
        setAddresses(list)
        // start with the default address (or the first one)
        const first = list.find((a) => a.isDefault) ?? list[0]
        if (first) setAddress((current) => (current._id ? current : { ...first }))
      })
      .catch((err) => {
        if (!cancelled) toast.error(getErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setAddressesLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const deliveryFee = cartTotal === 0 || cartTotal >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE
  const tax = Math.round(cartTotal * TAX_RATE * 100) / 100
  const total = cartTotal + deliveryFee + tax

  const stepIndex = steps.findIndex((s) => s.key === step)

    const handlePlaceOrder = async () => {
    if (loading) return

    if (!address._id) {
      toast.error('Please choose a delivery address')
      setStep('address')
      return
    }
    if (paymentMethod !== 'cod' && paymentMethod !== 'razorpay') {
      toast.error('Please choose a payment method')
      setStep('payment')
      return
    }

    setLoading(true)
    try {
      // prices are never sent: the server reads them from the database
      const { data: order } = await api.post('/orders', {
        addressId: address._id,
        paymentMethod,
        items: items.map(({ product, quantity }) => ({
          productId: product._id,
          quantity,
        })),
      })

      // online payment: open the Razorpay window for the saved order
      if (paymentMethod === 'razorpay') {
        try {
          const result = await payForOrder(order._id)
          if (result === 'paid') toast.success('Payment successful!')
          else toast('Payment not completed. You can pay from your order page.', { icon: '⚠️', duration: 6000 })
        } catch (err) {
          toast.error(getErrorMessage(err), { duration: 6000 })
        }
      }

      // the order exists either way, so the orders page empties the cart
      navigate('/orders?clearCart=true')
    } catch (err) {
      // for example "Not enough stock for Spinach"
      toast.error(getErrorMessage(err))
      setLoading(false)
    }
  }

  // empty cart
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-app-light flex flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-2xl font-bold">Your Cart is Empty</h1>
        <p className="text-gray-500">Looks like you haven&apos;t added anything to your cart yet.</p>
        <button
          onClick={() => navigate('/products')}
          className="mt-2 px-5 py-2.5 rounded-md bg-app-green text-white font-medium"
        >
          Continue Shopping
        </button>
      </div>
    )
  }

  // loading addresses
  if (addressesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-app-green" />
      </div>
    )
  }

  // no saved address: the backend needs one to deliver
  if (addresses.length === 0) {
    return (
      <div className="min-h-screen bg-app-cream flex flex-col items-center justify-center gap-3 px-4 text-center">
        <MapPinIcon className="size-10 text-app-orange" />
        <h1 className="text-2xl font-bold">Add a delivery address</h1>
        <p className="text-gray-500 max-w-sm">
          You need a saved address before you can place an order.
        </p>
        <Link
          to="/addresses"
          className="mt-2 px-5 py-2.5 rounded-md bg-app-green text-white font-medium"
        >
          Add address
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-app-cream p-4 sm:p-6">
      <div className="max-w-6xl mx-auto">
        {/* back button */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-app-dark font-semibold mb-4"
        >
          <ArrowLeft className="size-4" /> Back
        </button>

        <h1 className="text-app-green text-xl sm:text-2xl font-semibold">Checkout</h1>

        {/* steps */}
        <ol className="mt-5 mb-6 sm:mb-8 flex items-start" aria-label="Checkout progress">
          {steps.map((s, i) => {
            const reached = i <= stepIndex
            const Icon = s.icon

            return (
              <li key={s.key} className="flex-1 flex flex-col items-center relative">
                {/* line to the previous step */}
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-4 sm:top-5 right-1/2 w-full h-0.5 ${
                      reached ? 'bg-app-green' : 'bg-gray-300'
                    }`}
                  />
                )}

                {/* you can only go back to steps you already reached */}
                <button
                  type="button"
                  onClick={() => reached && setStep(s.key)}
                  disabled={!reached}
                  aria-current={step === s.key ? 'step' : undefined}
                  aria-label={s.label}
                  className={`relative z-10 size-8 sm:size-10 rounded-full flex items-center justify-center transition-colors ${
                    reached ? 'bg-app-green text-white' : 'bg-gray-300 text-gray-600 cursor-not-allowed'
                  }`}
                >
                  <Icon className="size-4 sm:size-5" />
                </button>
                <span
                  className={`mt-2 text-xs sm:text-sm ${
                    step === s.key ? 'font-semibold text-gray-900' : 'text-gray-500'
                  }`}
                >
                  {s.label}
                </span>
              </li>
            )
          })}
        </ol>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* main form */}
          <div className="lg:col-span-2">
            {step === 'address' && (
              <CheckoutAddress
                address={address}
                setAddress={setAddress}
                setStep={setStep}
                user={{ addresses }}
              />
            )}
            {step === 'payment' && (
              <CheckoutPayment
                paymentMethod={paymentMethod}
                setPaymentMethod={setPaymentMethod}
                setStep={setStep}
              />
            )}
            {step === 'review' && (
              <CheckoutReview
                address={address}
                items={items}
                handlePlaceOrder={handlePlaceOrder}
                loading={loading}
                total={total}
              />
            )}
          </div>

          {/* order summary sidebar */}
          <aside className="bg-white rounded-2xl p-4 sm:p-5 h-fit lg:sticky lg:top-4">
            <h3 className="text-lg font-semibold text-app-green">Order Summary</h3>

            <ul className="mt-4 space-y-3 max-h-64 overflow-y-auto pr-1">
              {items.map(({ product, quantity }) => (
                <li key={product._id} className="flex items-center gap-3">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="size-12 shrink-0 rounded-lg object-cover"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{product.name}</p>
                    <p className="text-xs text-gray-500">Qty: {quantity}</p>
                  </div>
                  <span className="text-sm font-semibold">
                    {currencySymbol}
                    {(product.price * quantity).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 pt-4 border-t border-gray-200 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>
                  {currencySymbol}
                  {cartTotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Delivery</span>
                <span className={deliveryFee === 0 ? 'font-medium text-app-green' : ''}>
                  {deliveryFee === 0 ? 'Free' : `${currencySymbol}${deliveryFee.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Tax</span>
                <span>
                  {currencySymbol}
                  {tax.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-dashed border-gray-200 text-base">
                <span className="font-semibold">Total</span>
                <span className="font-bold">
                  {currencySymbol}
                  {total.toFixed(2)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

export default Checkout