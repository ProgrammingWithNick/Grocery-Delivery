import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import toast from 'react-hot-toast'
import type { Address } from '../types'
import api, { getErrorMessage } from '../lib/api'
import {
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  MapPinIcon,
  HomeIcon,
  BriefcaseIcon,
  XIcon,
  CheckCircle2Icon,
  Loader2Icon,
  LocateFixedIcon,
} from 'lucide-react'

// the backend may also send lat/lng, which the shared Address type may not declare
type AddressItem = Address & { lat?: number | null; lng?: number | null }

type AddressForm = {
  label: string
  address: string
  city: string
  state: string
  zip: string
  isDefault: boolean
  lat: number | null
  lng: number | null
}

const emptyForm: AddressForm = {
  label: '',
  address: '',
  city: '',
  state: '',
  zip: '',
  isDefault: false,
  lat: null,
  lng: null,
}

const quickLabels = ['Home', 'Office', 'Other']

const LabelIcon = ({ label }: { label: string }) => {
  const l = label.toLowerCase()
  if (l.includes('home')) return <HomeIcon className="size-5" />
  if (l.includes('office') || l.includes('work')) return <BriefcaseIcon className="size-5" />
  return <MapPinIcon className="size-5" />
}

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 transition focus:border-[#2E7D32] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#2E7D32]/15'

const Addresses = () => {
  const [addresses, setAddresses] = useState<AddressItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<AddressForm>(emptyForm)

  // load (or reload) the list from the backend
  const fetchAddresses = useCallback(async () => {
    try {
      const { data } = await api.get('/addresses')
      // accept both [..] and { addresses: [..] }
      const list = Array.isArray(data) ? data : data?.addresses
      setAddresses(Array.isArray(list) ? (list as AddressItem[]) : [])
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAddresses()
  }, [fetchAddresses])

  const resetForm = () => {
    setForm(emptyForm)
    setShowForm(false)
    setEditingId(null)
  }

  // close the modal with Escape and lock page scroll while it is open
  useEffect(() => {
    if (!showForm) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') resetForm()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [showForm])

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

  // ask the browser for the customer's location (used to track the delivery)
  // FIX: renamed from "useMyLocation" - names starting with "use" look like hooks to React/ESLint
  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Your browser does not support location')
      return
    }
    setLocating(true)

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude

        // always keep the coordinates, even if the address lookup fails
        setForm((prev) => ({ ...prev, lat, lng }))

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=en&lat=${lat}&lon=${lng}`
          )
          if (!res.ok) throw new Error('Lookup failed')
          const data = await res.json()
          const a = data.address ?? {}

          const street = [a.house_number, a.road, a.neighbourhood || a.suburb]
            .filter(Boolean)
            .join(', ')

          setForm((prev) => ({
            ...prev,
            lat,
            lng,
            address: street || prev.address,
            city: a.city || a.town || a.village || a.county || prev.city,
            state: a.state || prev.state,
            zip: a.postcode || prev.zip,
          }))
          toast.success('Location added. Please check the address below.')
        } catch {
          toast.success('Location added. Please type your address.')
        } finally {
          setLocating(false)
        }
      },
      () => {
        setLocating(false)
        toast.error('Could not get your location. Allow location access, or type the address.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)

    const payload: Record<string, unknown> = {
      label: form.label.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      zip: form.zip.trim(),
      isDefault: form.isDefault,
    }
    if (form.lat !== null && form.lng !== null) {
      payload.lat = form.lat
      payload.lng = form.lng
    }

    try {
      if (editingId) {
        await api.put(`/addresses/${editingId}`, payload)
        toast.success('Address updated')
      } else {
        await api.post('/addresses', payload)
        toast.success('Address saved')
      }
      resetForm()
      await fetchAddresses() // the backend may change which address is default
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const onEditHandler = (a: AddressItem) => {
    setForm({
      label: a.label,
      address: a.address,
      city: a.city,
      state: a.state,
      zip: a.zip,
      isDefault: a.isDefault,
      lat: a.lat ?? null,
      lng: a.lng ?? null,
    })
    setEditingId(a._id)
    setShowForm(true)
  }

  const onDeleteHandler = async (id: string) => {
    if (!window.confirm('Delete this address?')) return
    try {
      setDeletingId(id)
      await api.delete(`/addresses/${id}`)
      toast.success('Address deleted')
      await fetchAddresses()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  const onSetDefault = async (id: string) => {
    try {
      await api.put(`/addresses/${id}/default`)
      toast.success('Default address updated')
      await fetchAddresses()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const hasLocation = form.lat !== null && form.lng !== null

  return (
    <div className="min-h-screen bg-[#F6F8F2]">
      {/* hero header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#1B3022] via-[#245C2E] to-[#2E7D32]">
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-[#F97316]/25 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-10 size-52 rounded-full bg-white/10 blur-2xl" />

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
            type="button"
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
              type="button"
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
                className={`relative flex flex-col overflow-hidden rounded-2xl bg-white p-5 shadow-md transition hover:-translate-y-1 hover:shadow-xl ${
                  item.isDefault ? 'ring-2 ring-[#F97316]' : 'ring-1 ring-gray-100'
                }`}
              >
                {/* colored edge */}
                <div
                  className={`pointer-events-none absolute left-0 top-0 h-full w-1.5 ${
                    item.isDefault ? 'bg-[#F97316]' : 'bg-[#2E7D32]'
                  }`}
                />

                {/* header */}
                <div className="mb-4 flex items-center gap-3">
                  <div
                    className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                      item.isDefault
                        ? 'bg-[#F97316]/10 text-[#F97316]'
                        : 'bg-[#2E7D32]/10 text-[#2E7D32]'
                    }`}
                  >
                    <LabelIcon label={item.label} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-[#1B3022]">{item.label}</h3>
                    {item.isDefault && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#F97316]">
                        <CheckCircle2Icon className="size-3.5" /> Default
                      </span>
                    )}
                  </div>
                </div>

                {/* address text */}
                <div className="flex-1">
                  <p className="text-sm leading-relaxed text-gray-600">{item.address}</p>
                  <p className="text-sm text-gray-600">
                    {item.city}, {item.state} - {item.zip}
                  </p>
                </div>

                {/* FIX: Edit / Delete are now clearly visible buttons (icon + text) in their own row */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
                  <button
                    type="button"
                    onClick={() => onEditHandler(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E7D32] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1B5E20]"
                  >
                    <PencilIcon className="size-4 shrink-0" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteHandler(item._id)}
                    disabled={deletingId === item._id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                  >
                    {deletingId === item._id ? (
                      <Loader2Icon className="size-4 shrink-0 animate-spin" />
                    ) : (
                      <Trash2Icon className="size-4 shrink-0" />
                    )}
                    Delete
                  </button>

                  {!item.isDefault && (
                    <button
                      type="button"
                      onClick={() => onSetDefault(item._id)}
                      className="ml-auto rounded-lg border border-[#2E7D32]/40 px-3 py-2 text-xs font-semibold text-[#2E7D32] transition hover:bg-[#2E7D32] hover:text-white"
                    >
                      Set as default
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* floating add button (mobile) */}
      {!showForm && !loading && addresses.length > 0 && (
        <button
          type="button"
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
                inputMode="numeric"
                className={`${inputClass} sm:col-span-2`}
                required
              />
            </div>

            {/* optional location, used for delivery tracking */}
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[#F6F8F2] px-4 py-3">
              <p className="text-xs text-gray-600">
                {hasLocation
                  ? 'Location added. It helps the delivery partner find you.'
                  : 'Optional: use your location to fill the address and help delivery tracking.'}
              </p>
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={locating}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2E7D32]/30 px-3 py-1.5 text-xs font-semibold text-[#2E7D32] transition hover:bg-[#2E7D32] hover:text-white disabled:opacity-50"
              >
                {locating ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <LocateFixedIcon className="size-3.5" />
                )}
                {hasLocation ? 'Update' : 'Use my location'}
              </button>
            </div>

            <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl bg-[#F6F8F2] px-4 py-3 text-sm text-gray-700">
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
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-green-900/20 transition hover:bg-[#1B5E20] disabled:opacity-50"
              >
                {saving && <Loader2Icon className="size-4 animate-spin" />}
                {saving ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Addresses