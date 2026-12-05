import { defineStore } from 'pinia'
import type { Product } from '~/types/product'
import type { CartItem, CartSummary } from '~/types/cart'
import type { ServerInvoice } from '~/types/order'
import { calculateCartTotals, formatVatRates, fromCents, toCents } from '~/utils/money'

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const cartDiscount = ref<number>(0) // Overall order discount in SAR
  /** The saved POS invoice being edited, or null for a new sale. */
  const editingInvoice = ref<ServerInvoice | null>(null)
  const heldCarts = ref<{ id: string; timestamp: string; items: CartItem[]; label: string }[]>([])

  // Summary calculations
  const summary = computed<CartSummary>(() => {
    const totals = calculateCartTotals(
      items.value.map(item => ({
        unit_price: item.unit_price,
        quantity: item.quantity,
        discount_amount: item.discount_amount,
        vat_rate: item.product.vat_rate ?? 0
      })),
      cartDiscount.value
    )

    return {
      itemCount: totals.itemCount,
      grossTotal: fromCents(totals.grossCents),
      subtotal: fromCents(totals.subtotalCents),
      taxAmount: fromCents(totals.taxCents),
      discountTotal: fromCents(totals.discountCents),
      grandTotal: fromCents(totals.grandCents),
      vatRates: totals.vatRates
    }
  })

  /** "15%" (or "0% / 15%" for mixed baskets) for the totals labels. */
  const vatLabel = computed(() => formatVatRates(summary.value.vatRates))

  /** Keeps a line discount within the value of that line. */
  function clampItemDiscount(item: CartItem) {
    const lineCents = Math.max(0, Math.round(item.unit_price * item.quantity * 100))
    item.discount_amount = fromCents(Math.min(Math.max(0, toCents(item.discount_amount)), lineCents))
  }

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

  function updateQuantity(productId: number, quantity: number) {
    const index = items.value.findIndex(item => item.product.id === productId)
    if (index > -1) {
      if (quantity <= 0) {
        removeItem(productId)
      } else {
        items.value[index].quantity = quantity
        clampItemDiscount(items.value[index])
      }
    }
  }

  function increment(productId: number) {
    const item = items.value.find(i => i.product.id === productId)
    if (item) {
      item.quantity++
    }
  }

  function decrement(productId: number) {
    const item = items.value.find(i => i.product.id === productId)
    if (item) {
      if (item.quantity > 1) {
        item.quantity--
        clampItemDiscount(item)
      } else {
        removeItem(productId)
      }
    }
  }

  function removeItem(productId: number) {
    items.value = items.value.filter(item => item.product.id !== productId)
  }

  function setItemDiscount(productId: number, discountSar: number) {
    const item = items.value.find(i => i.product.id === productId)
    if (item) {
      item.discount_amount = Number.isFinite(discountSar) ? discountSar : 0
      clampItemDiscount(item)
    }
  }

  function setOrderDiscount(discountSar: number) {
    // An order discount can never exceed what is actually in the cart.
    const requested = Number.isFinite(discountSar) ? Math.max(0, discountSar) : 0
    cartDiscount.value = Math.min(requested, summary.value.grossTotal)
  }

  /**
   * Loads a saved POS invoice into the cart so the POS screen edits it in
   * place. Each stored line discount already includes its share of the order
   * discount, so leaving the order discount at zero keeps every total intact.
   */
  function loadInvoiceForEdit(invoice: ServerInvoice) {
    items.value = invoice.items.map(line => ({
      id: line.product.id,
      product: line.product,
      quantity: line.quantity,
      unit_price: line.unit_price,
      discount_amount: line.discount_amount
    }))
    cartDiscount.value = 0
    editingInvoice.value = invoice
  }

  function clearCart() {
    items.value = []
    cartDiscount.value = 0
    editingInvoice.value = null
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
    editingInvoice,
    heldCarts,
    summary,
    vatLabel,
    addItem,
    updateQuantity,
    increment,
    decrement,
    removeItem,
    setItemDiscount,
    setOrderDiscount,
    clearCart,
    loadInvoiceForEdit,
    holdCart,
    recallCart
  }
})
