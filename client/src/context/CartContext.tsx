import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react"
import type { ReactNode } from "react"
import toast from "react-hot-toast"
import type { CartItem, Product } from "../types"
import api from "../lib/api"
import { useAuth } from "../hooks/useAuth"

interface CartContextType {
    items: CartItem[]
    addToCart: (product: Product, quantity?: number) => void
    removeFromCart: (productId: string) => void
    updateQuantity: (productId: string, quantity: number) => void
    clearCart: () => void
    cartCount: number
    cartTotal: number
    isCartOpen: boolean
    setIsCartOpen: (isOpen: boolean) => void
}

const STORAGE_KEY = "freshkart_cart"
const MAX_PER_ITEM = 20

export const CartContext = createContext<CartContextType | undefined>(undefined)

// Load saved cart (safe if storage is blocked or data is corrupted)
const loadCart = (): CartItem[] => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY)
        const parsed = saved ? JSON.parse(saved) : []
        return Array.isArray(parsed) ? parsed : []
    } catch {
        return []
    }
}

// the most a customer can add: 20, or less if the stock is lower
const maxFor = (product: Product) => {
    const stock = (product as { stock?: number }).stock
    return stock !== undefined && stock >= 0 ? Math.min(stock, MAX_PER_ITEM) : MAX_PER_ITEM
}

export const CartProvider = ({ children }: { children: ReactNode }) => {
    const { user, loading: authLoading } = useAuth()

    const [items, setItems] = useState<CartItem[]>(loadCart)
    const [isCartOpen, setIsCartOpen] = useState(false)
    const prevUserId = useRef<string | null>(null)

    // Keep cart after page refresh
    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
        } catch {
            // storage not available, ignore
        }
    }, [items])

    // On first load: refresh every saved item from the backend.
    // Updates price and stock, and removes items that no longer exist or are sold out.
    useEffect(() => {
        const ids = items.map((item) => item.product._id)
        if (ids.length === 0) return

        let cancelled = false

        Promise.allSettled(ids.map((id) => api.get(`/products/${id}`))).then((results) => {
            if (cancelled) return

            let removed = 0

            setItems((prev) =>
                prev.flatMap((item) => {
                    const result = results[ids.indexOf(item.product._id)]
                    if (!result) return [item]

                    if (result.status === "rejected") {
                        const status = (result.reason as { response?: { status?: number } })?.response?.status
                        // product is gone (404): remove it. Network error: keep it.
                        if (status === 404) {
                            removed++
                            return []
                        }
                        return [item]
                    }

                    const fresh = result.value.data
                    if (fresh.stock !== undefined && fresh.stock <= 0) {
                        removed++
                        return []
                    }

                    const product = {
                        ...item.product,
                        ...fresh,
                        id: fresh._id,
                        discount:
                            fresh.originalPrice > fresh.price
                                ? Math.round(((fresh.originalPrice - fresh.price) / fresh.originalPrice) * 100)
                                : 0,
                    } as Product

                    return [{ ...item, product, quantity: Math.min(item.quantity, maxFor(product)) }]
                })
            )

            if (removed > 0) {
                toast.error(`${removed} unavailable item${removed > 1 ? "s were" : " was"} removed from your cart`)
            }
        })

        return () => {
            cancelled = true
        }
        // run once when the app opens
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // When the customer logs out, empty the cart so the next person does not see it
    useEffect(() => {
        if (authLoading) return
        const currentId = user?.id ?? null
        if (prevUserId.current && !currentId) {
            setItems([])
            setIsCartOpen(false)
        }
        prevUserId.current = currentId
    }, [user, authLoading])

    const addToCart = useCallback((product: Product, quantity = 1) => {
        if (quantity <= 0) return

        const max = maxFor(product)
        if (max <= 0) {
            toast.error("This product is out of stock")
            return
        }

        setItems((prevItems) => {
            const existingItem = prevItems.find(
                (item) => item.product._id === product._id
            )

            if (existingItem) {
                const wanted = existingItem.quantity + quantity
                if (wanted > max) toast.error(`Only ${max} available`)
                return prevItems.map((item) =>
                    item.product._id === product._id
                        ? { ...item, product, quantity: Math.min(wanted, max) }
                        : item
                )
            }
            return [...prevItems, { product, quantity: Math.min(quantity, max) }]
        })
        setIsCartOpen(true) // open the cart drawer after adding
    }, [])

    const removeFromCart = useCallback((productId: string) => {
        setItems((prevItems) =>
            prevItems.filter((item) => item.product._id !== productId)
        )
    }, [])

    const updateQuantity = useCallback((productId: string, quantity: number) => {
        setItems((prevItems) =>
            quantity <= 0
                ? // quantity 0 (or less) removes the item instead of leaving it in the cart
                prevItems.filter((item) => item.product._id !== productId)
                : prevItems.map((item) =>
                    item.product._id === productId
                        ? { ...item, quantity: Math.min(quantity, maxFor(item.product)) }
                        : item
                )
        )
    }, [])

    const clearCart = useCallback(() => {
        setItems([])
        setIsCartOpen(false)
    }, [])

    const cartCount = useMemo(
        () => items.reduce((count, item) => count + item.quantity, 0),
        [items]
    )

    const cartTotal = useMemo(
        () =>
            items.reduce(
                (total, item) => total + item.product.price * item.quantity,
                0
            ),
        [items]
    )

    const value = useMemo(
        () => ({
            items,
            addToCart,
            removeFromCart,
            updateQuantity,
            clearCart,
            cartCount,
            cartTotal,
            isCartOpen,
            setIsCartOpen,
        }),
        [
            items,
            addToCart,
            removeFromCart,
            updateQuantity,
            clearCart,
            cartCount,
            cartTotal,
            isCartOpen,
        ]
    )

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = () => {
    const context = useContext(CartContext)
    if (!context) {
        throw new Error("useCart must be used within a CartProvider")
    }
    return context
}