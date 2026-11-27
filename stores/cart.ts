import { defineStore } from 'pinia'
import type { Product } from '~/types/product'
import type { CartItem, CartSummary } from '~/types/cart'

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const cartDiscount = ref<number>(0) // Overall order discount in SAR
  const heldCarts = ref<{ id: string; timestamp: string; items: CartItem[]; label: string }[]>([])

  // Summary calculations
  const summary = computed<CartSummary>(() => {
    let itemCount = 0
    let totalGross = 0 // Sum of (item price * qty - item discount)

    for (const item of items.value) {
      itemCount += item.quantity
      const lineTotal = (item.unit_price * item.quantity) - item.discount_amount
      totalGross += Math.max(0, lineTotal)
    }

    // Apply cart-level discount
    const totalPayable = Math.max(0, totalGross - cartDiscount.value)

    // Calculate 15% VAT breakdown from inclusive total:
    // Subtotal = Payable / 1.15
    // Tax = Payable - Subtotal
    const subtotal = totalPayable / 1.15
    const taxAmount = totalPayable - subtotal

    return {
      itemCount,
      subtotal: Math.round(subtotal * 100) / 100,
      taxAmount: Math.round(taxAmount * 100) / 100,
      discountTotal: Math.round((items.value.reduce((acc, it) => acc + it.discount_amount, 0) + cartDiscount.value) * 100) / 100,
      grandTotal: Math.round(totalPayable * 100) / 100
    }
  })

  function addItem(product: Product, quantity = 1) {
    const existingIndex = items.value.findIndex(item => item.product.id === product.id)
    if (existingIndex > -1) {
      items.value[existingIndex].quantity += quantity
    } else {
      items.value.push({
        id: product.id,
        product,
        quantity,
        unit_price: product.price,
        discount_amount: 0
      })
    }
  }

  function updateQuantity(productId: string, quantity: number) {
    const index = items.value.findIndex(item => item.product.id === productId)
    if (index > -1) {
      if (quantity <= 0) {
        removeItem(productId)
      } else {
        items.value[index].quantity = quantity
      }
    }
  }

  function increment(productId: string) {
    const item = items.value.find(i => i.product.id === productId)
    if (item) {
      item.quantity++
    }
  }

  function decrement(productId: string) {
    const item = items.value.find(i => i.product.id === productId)
    if (item) {
      if (item.quantity > 1) {
        item.quantity--
      } else {
        removeItem(productId)
      }
    }
  }

  function removeItem(productId: string) {
    items.value = items.value.filter(item => item.product.id !== productId)
  }

  function setItemDiscount(productId: string, discountSar: number) {
    const item = items.value.find(i => i.product.id === productId)
    if (item) {
      item.discount_amount = Math.max(0, discountSar)
    }
  }

  function setOrderDiscount(discountSar: number) {
    cartDiscount.value = Math.max(0, discountSar)
  }

  function clearCart() {
    items.value = []
    cartDiscount.value = 0
  }

  function holdCart() {
    if (items.value.length === 0) return false
    const id = 'HOLD-' + Date.now().toString().slice(-4)
    heldCarts.value.push({
      id,
      timestamp: new Date().toLocaleTimeString(),
      items: JSON.parse(JSON.stringify(items.value)),
      label: `Order #${id} (${items.value.length} items)`
    })
    clearCart()
    return true
  }

  function recallCart(holdId: string) {
    const holdIndex = heldCarts.value.findIndex(h => h.id === holdId)
    if (holdIndex > -1) {
      const held = heldCarts.value[holdIndex]
      items.value = held.items
      heldCarts.value.splice(holdIndex, 1)
      return true
    }
    return false
  }

  return {
    items,
    cartDiscount,
    heldCarts,
    summary,
    addItem,
    updateQuantity,
    increment,
    decrement,
    removeItem,
    setItemDiscount,
    setOrderDiscount,
    clearCart,
    holdCart,
    recallCart
  }
})
