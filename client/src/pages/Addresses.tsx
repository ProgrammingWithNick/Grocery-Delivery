import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import type { Address } from '../types'
import { dummyAddressData } from '../assets/assets'
import {
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  MapPinIcon,
  HomeIcon,
  BriefcaseIcon,
  XIcon,
  CheckCircle2Icon,
} from 'lucide-react'

type AddressForm = {
  label: string
  address: string
  city: string
  state: string
  zip: string
  isDefault: boolean
}

const emptyForm: AddressForm = {
  label: '',
  address: '',
  city: '',
  state: '',
  zip: '',
  isDefault: false,
}

const quickLabels = ['Home', 'Office', 'Other']

const LabelIcon = ({ label }: { label: string }) => {
  const l = label.toLowerCase()
  if (l.includes('home')) return <HomeIcon className="size-5" />
  if (l.includes('office') || l.includes('work')) return <BriefcaseIcon className="size-5" />
  return <MapPinIcon className="size-5" />
}

const Addresses = () => {
  const [addresses, setAddresses] = useState<Address[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<AddressForm>(emptyForm)

  const resetForm = () => {
    setForm(emptyForm)
    setShowForm(false)
    setEditingId(null)
  }

  const openAddForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(true)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()

    if (editingId) {
      setAddresses((prev) =>
        prev.map((a) => {
          if (a._id === editingId) return { ...a, ...form }
          return form.isDefault ? { ...a, isDefault: false } : a
        })
      )
    } else {
      const newAddress = { ...form, _id: Date.now().toString() } as Address
      setAddresses((prev) => [
        ...(form.isDefault ? prev.map((a) => ({ ...a, isDefault: false })) : prev),
        newAddress,
      ])
    }

    resetForm()
  }

  const onEditHandler = (address: Address) => {
    setForm({
      label: address.label,
      address: address.address,
      city: address.city,
      state: address.state,
      zip: address.zip,
      isDefault: address.isDefault,
    })
    setShowForm(true)
    setEditingId(address._id)
  }

  const onDeleteHandler = (id: string) => {
    if (!window.confirm('Delete this address?')) return
    setAddresses((prev) => prev.filter((a) => a._id !== id))
  }

  const onSetDefault = (id: string) => {
    setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a._id === id })))
  }

  useEffect(() => {
    const data = Array.isArray(dummyAddressData)
      ? dummyAddressData
      : dummyAddressData
        ? [dummyAddressData]
        : []
    setAddresses(data as Address[])

    const timer = setTimeout(() => setLoading(false), 1000)
    return () => clearTimeout(timer)
  }, [])

  const inputClass =
    'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 transition focus:border-[#2E7D32] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#2E7D32]/15'

  return (
    <div className="min-h-screen bg-[#F6F8F2]">
      {/* hero header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#1B3022] via-[#245C2E] to-[#2E7D32]">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-[#F97316]/25 blur-2xl" />
        <div className="absolute -bottom-16 left-10 size-52 rounded-full bg-white/10 blur-2xl" />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-20 pt-24 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:pb-24">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur">
              <MapPinIcon className="size-3.5" /> Delivery Locations
            </p>
            <h1 className="text-3xl font-bold text-white sm:text-4xl">My Addresses</h1>
            <p className="mt-1 text-sm text-green-100">
              {loading
                ? 'Loading your saved places...'
                : `${addresses.length} saved ${addresses.length === 1 ? 'address' : 'addresses'} for fresh deliveries`}
            </p>
          </div>

          <button
            onClick={openAddForm}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-900/30 transition hover:-translate-y-0.5 hover:bg-[#EA580C] active:translate-y-0 sm:w-auto"
          >
            <PlusIcon className="size-4" /> Add New Address
          </button>
        </div>
      </div>

      {/* content */}
      <div className="relative mx-auto -mt-10 max-w-6xl px-4 pb-16 sm:px-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="animate-pulse rounded-2xl bg-white p-5 shadow-md">
                <div className="mb-4 flex items-center gap-3">
                  <div className="size-11 rounded-xl bg-gray-200" />
                  <div className="h-4 w-24 rounded bg-gray-200" />
                </div>
                <div className="mb-2 h-3 w-full rounded bg-gray-200" />
                <div className="h-3 w-2/3 rounded bg-gray-200" />
              </div>
            ))}
          </div>
        ) : addresses.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl bg-white px-6 py-14 text-center shadow-md">
            <div className="mb-4 flex size-20 items-center justify-center rounded-full bg-[#F97316]/10 text-[#F97316]">
              <MapPinIcon className="size-9" />
            </div>
            <h2 className="text-xl font-semibold text-[#1B3022]">No addresses yet</h2>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Add your first delivery address so we can bring groceries right to your door.
            </p>
            <button
              onClick={openAddForm}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#2E7D32] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1B5E20]"
            >
              <PlusIcon className="size-4" /> Add Address
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {addresses.map((item) => (
              <div
                key={item._id}
                className={`group relative overflow-hidden rounded-2xl bg-white p-5 shadow-md transition hover:-translate-y-1 hover:shadow-xl ${
                  item.isDefault ? 'ring-2 ring-[#F97316]' : 'ring-1 ring-gray-100'
                }`}
              >
                <div
                  className={`absolute left-0 top-0 h-full w-1.5 ${
                    item.isDefault ? 'bg-[#F97316]' : 'bg-[#2E7D32]'
                  }`}
                />

                <div className="mb-4 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex size-11 items-center justify-center rounded-xl ${
                        item.isDefault
                          ? 'bg-[#F97316]/10 text-[#F97316]'
                          : 'bg-[#2E7D32]/10 text-[#2E7D32]'
                      }`}
                    >
                      <LabelIcon label={item.label} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#1B3022]">{item.label}</h3>
                      {item.isDefault && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#F97316]">
                          <CheckCircle2Icon className="size-3.5" /> Default
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-1">
                    <button
                      onClick={() => onEditHandler(item)}
                      aria-label="Edit address"
                      className="rounded-lg p-2 text-gray-400 transition hover:bg-[#2E7D32]/10 hover:text-[#2E7D32]"
                    >
                      <PencilIcon className="size-4" />
                    </button>
                    <button
                      onClick={() => onDeleteHandler(item._id)}
                      aria-label="Delete address"
                      className="rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2Icon className="size-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-gray-600">{item.address}</p>
                <p className="text-sm text-gray-600">
                  {item.city}, {item.state} - {item.zip}
                </p>

                {!item.isDefault && (
                  <button
                    onClick={() => onSetDefault(item._id)}
                    className="mt-4 w-full rounded-lg border border-[#2E7D32]/30 py-2 text-xs font-semibold text-[#2E7D32] transition hover:bg-[#2E7D32] hover:text-white"
                  >
                    Set as default
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* floating add button (mobile) */}
      {!showForm && !loading && addresses.length > 0 && (
        <button
          onClick={openAddForm}
          aria-label="Add new address"
          className="fixed bottom-6 right-5 z-40 flex size-14 items-center justify-center rounded-full bg-[#F97316] text-white shadow-xl shadow-orange-900/30 transition hover:scale-105 active:scale-95 sm:hidden"
        >
          <PlusIcon className="size-6" />
        </button>
      )}

      {/* modal form */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={resetForm}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-lg sm:rounded-3xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#1B3022]">
                  {editingId ? 'Edit Address' : 'Add New Address'}
                </h2>
                <p className="text-xs text-gray-500">Where should we deliver your groceries?</p>
              </div>
              <button
                type="button"
                onClick={resetForm}
                aria-label="Close"
                className="rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              >
                <XIcon className="size-5" />
              </button>
            </div>

            {/* quick label chips */}
            <div className="mb-4 flex flex-wrap gap-2">
              {quickLabels.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, label: l }))}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                    form.label === l
                      ? 'border-[#F97316] bg-[#F97316] text-white'
                      : 'border-gray-200 text-gray-600 hover:border-[#F97316] hover:text-[#F97316]'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                name="label"
                value={form.label}
                onChange={handleChange}
                placeholder="Label (Home, Office...)"
                className={`${inputClass} sm:col-span-2`}
                required
              />
              <input
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Street address"
                className={`${inputClass} sm:col-span-2`}
                required
              />
              <input
                name="city"
                value={form.city}
                onChange={handleChange}
                placeholder="City"
                className={inputClass}
                required
              />
              <input
                name="state"
                value={form.state}
                onChange={handleChange}
                placeholder="State"
                className={inputClass}
                required
              />
              <input
                name="zip"
                value={form.zip}
                onChange={handleChange}
                placeholder="ZIP / Postal code"
                className={`${inputClass} sm:col-span-2`}
                required
              />
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl bg-[#F6F8F2] px-4 py-3 text-sm text-gray-700">
              <input
                type="checkbox"
                name="isDefault"
                checked={form.isDefault}
                onChange={handleChange}
                className="size-4 accent-[#F97316]"
              />
              Set as default address
            </label>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#2E7D32] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-green-900/20 transition hover:bg-[#1B5E20]"
              >
                {editingId ? 'Update Address' : 'Save Address'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Addresses