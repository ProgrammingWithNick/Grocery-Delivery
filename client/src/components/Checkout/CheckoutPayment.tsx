import { BanknoteIcon, CreditCardIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

type Props = {
  paymentMethod: string
  setPaymentMethod: (method: string) => void
  setStep: (step: string) => void
}

type Option = {
  value: string // "cod" must match what the backend accepts
  title: string
  description: string
  icon: LucideIcon
  disabled?: boolean
}

const OPTIONS: Option[] = [
  {
    value: 'cod',
    title: 'Cash on Delivery',
    description: 'Pay when you receive your order',
    icon: BanknoteIcon,
  },
    {
    value: 'razorpay',
    title: 'Credit / Debit Card',
    description: 'UPI, cards, netbanking and wallets',
    icon: CreditCardIcon,
  },
  
]

const CheckoutPayment = ({ paymentMethod, setPaymentMethod, setStep }: Props) => {
  return (
    <div className="bg-white rounded-2xl p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-app-green mb-4">Payment Method</h2>

      <div className="space-y-3" role="radiogroup" aria-label="Payment method">
        {OPTIONS.map(({ value, title, description, icon: Icon, disabled }) => {
          const selected = paymentMethod === value

          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => setPaymentMethod(value)}
              className={`w-full flex items-center gap-4 p-4 rounded-xl border text-left transition-colors ${
                disabled
                  ? 'border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed'
                  : selected
                    ? 'border-app-green bg-app-green/5'
                    : 'border-gray-200 hover:border-app-green/50'
              }`}
            >
              <div className="size-10 shrink-0 rounded-full bg-app-green/10 text-app-green flex items-center justify-center">
                <Icon className="size-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900">{title}</p>
                <p className="text-sm text-gray-500">{description}</p>
              </div>
              {disabled ? (
                <span className="text-xs font-semibold px-2 py-1 rounded-full bg-gray-200 text-gray-600">
                  Soon
                </span>
              ) : (
                <span
                  className={`size-5 shrink-0 rounded-full border-2 ${
                    selected ? 'border-app-green bg-app-green' : 'border-gray-300'
                  }`}
                />
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-between gap-3">
        <button
          type="button"
          onClick={() => setStep('address')}
          className="px-5 py-2.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
        >
          Back
        </button>
        <button
          type="button"
          onClick={() => setStep('review')}
          disabled={paymentMethod !== 'cod' && paymentMethod !== 'razorpay'}
          className="px-6 py-2.5 rounded-lg bg-app-green text-white text-sm font-semibold hover:bg-app-green-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue
        </button>
      </div>
    </div>
  )
}

export default CheckoutPayment