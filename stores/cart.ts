import { defineStore } from 'pinia'
import type { Product } from '~/types/product'
import type { CartItem, CartSummary } from '~/types/cart'
import type { Customer } from '~/types/customer'
import type { ServerInvoice } from '~/types/order'
import { calculateCartTotals, formatVatRates, fromCents, toCents } from '~/utils/money'
import { cartLineKey, defaultSaleUnit, type SaleUnit } from '~/utils/units'

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const cartDiscount = ref<number>(0) // Overall order discount in SAR
  /** The saved POS invoice being edited, or null for a new sale. */
  const editingInvoice = ref<ServerInvoice | null>(null)
  /** Optional customer attached to this sale. Null means walk-in customer. */
  const customer = ref<Customer | null>(null)
  const heldCarts = ref<{ id: string; timestamp: string; items: CartItem[]; label: string; customer: Customer | null }[]>([])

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

  /** Base units (stock units) this product already has in the cart. */
  function baseQuantityInCart(productId: number): number {
    return items.value
      .filter(item => item.product.id === productId)
      .reduce((sum, item) => sum + item.quantity * item.conversion_factor, 0)
  }

  /** Base units still sellable for this product (stock minus the cart). */
  function availableBaseQuantity(product: Product): number {
    return Math.max(0, product.stock_quantity - baseQuantityInCart(product.id))
  }

  /** Maximum quantity of a given unit that can still be added. */
  function maxQuantityForUnit(product: Product, unit: SaleUnit): number {
    const factor = unit.conversion_factor > 0 ? unit.conversion_factor : 1
    const raw = availableBaseQuantity(product) / factor
    const capped = unit.allow_fraction ? Math.floor(raw * 1000) / 1000 : Math.floor(raw)
    return Number.isFinite(capped) ? Math.max(0, capped) : 0
  }

  /** Maximum editable quantity for an existing line (its own quantity included). */
  function maxQuantityForLine(item: CartItem): number {
    const unit: SaleUnit = {
      unit_id: item.unit_id,
      unit_code: item.unit_code,
      label_en: item.unit_code,
      label_ar: item.unit_code,
      conversion_factor: item.conversion_factor,
      sale_price: item.unit_price,
      allow_fraction: item.allow_fraction,
      is_default: false
    }
    const otherBase = baseQuantityInCart(item.product.id) - item.quantity * item.conversion_factor
    const factor = item.conversion_factor > 0 ? item.conversion_factor : 1
    const raw = Math.max(0, item.product.stock_quantity - otherBase) / factor
    return item.allow_fraction ? Math.floor(raw * 1000) / 1000 : Math.floor(raw)
  }

  /**
   * Adds a product sold in a specific unit. Pass the chosen unit (from the
   * product's sellable units); without one the default sale unit is used.
   */
  function addItem(
    product: Product,
    unit: SaleUnit | null = null,
    quantity = 1
  ): boolean {
    const resolved = unit ?? defaultSaleUnit(product)
    const qty = resolved.allow_fraction ? quantity : Math.trunc(quantity)
    if (qty <= 0) return false
    if (maxQuantityForUnit(product, resolved) < qty) return false

    const id = cartLineKey(product.id, resolved.unit_id)
    const existing = items.value.find(item => item.id === id)
    if (existing) {
      existing.quantity += qty
      clampItemDiscount(existing)
      return true
    }

    items.value.push({
      id,
      product,
      unit_id: resolved.unit_id,
      unit_code: resolved.unit_code,
      conversion_factor: resolved.conversion_factor > 0 ? resolved.conversion_factor : 1,
      allow_fraction: resolved.allow_fraction,
      quantity: qty,
      unit_price: resolved.sale_price,
      discount_amount: 0
    })
    return true
  }

  function updateQuantity(lineId: string, quantity: number) {
    const index = items.value.findIndex(item => item.id === lineId)
    if (index === -1) return
    const item = items.value[index]
    if (quantity <= 0) {
      removeItem(lineId)
      return
    }
    const max = maxQuantityForLine(item)
    const rounded = item.allow_fraction ? quantity : Math.trunc(quantity)
    item.quantity = Math.min(Math.max(0, rounded), Math.max(max, 1))
    clampItemDiscount(item)
  }

  function increment(lineId: string) {
    const item = items.value.find(i => i.id === lineId)
    if (!item) return
    const max = maxQuantityForLine(item)
    if (item.quantity + 1 > max) return
    item.quantity += 1
    clampItemDiscount(item)
  }

  function decrement(lineId: string) {
    const item = items.value.find(i => i.id === lineId)
    if (!item) return
    if (item.quantity > 1) {
      item.quantity -= 1
      clampItemDiscount(item)
    } else {
      removeItem(lineId)
    }
  }

  function removeItem(lineId: string) {
    items.value = items.value.filter(item => item.id !== lineId)
  }

  function setItemDiscount(lineId: string, discountSar: number) {
    const item = items.value.find(i => i.id === lineId)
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
    items.value = invoice.items.map(line => {
      const productUnit = (line.product.units ?? []).find(u => u.unit_id === line.unit_id)
      const conversionFactor =
        line.conversion_factor && line.conversion_factor > 0
          ? line.conversion_factor
          : (productUnit?.conversion_factor ?? 1)
      return {
        id: cartLineKey(line.product.id, line.unit_id ?? null),
        product: line.product,
        unit_id: line.unit_id ?? null,
        unit_code: line.unit_code || productUnit?.unit?.code || line.product.unit,
        conversion_factor: conversionFactor,
        allow_fraction: productUnit?.unit?.allow_fraction ?? !Number.isInteger(line.quantity),
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount_amount: line.discount_amount
      }
    })
    cartDiscount.value = 0
    editingInvoice.value = invoice
  }

  function setCustomer(value: Customer | null) {
    customer.value = value
  }

  function clearCart() {
    items.value = []
    cartDiscount.value = 0
    editingInvoice.value = null
    customer.value = null
  }

  function holdCart() {
    if (items.value.length === 0) return false
    const id = 'HOLD-' + Date.now().toString().slice(-4)
    heldCarts.value.push({
      id,
      timestamp: new Date().toLocaleTimeString(),
      items: JSON.parse(JSON.stringify(items.value)),
      label: `Order #${id} (${items.value.length} items)`,
      customer: customer.value
    })
    clearCart()
    return true
  }

  function recallCart(holdId: string) {
    const holdIndex = heldCarts.value.findIndex(h => h.id === holdId)
    if (holdIndex > -1) {
      const held = heldCarts.value[holdIndex]
      items.value = held.items
      customer.value = held.customer ?? null
      heldCarts.value.splice(holdIndex, 1)
      return true
    }
    return false
  }

  return {
    items,
    cartDiscount,
    editingInvoice,
    customer,
    heldCarts,
    summary,
    vatLabel,
    baseQuantityInCart,
    availableBaseQuantity,
    maxQuantityForUnit,
    maxQuantityForLine,
    addItem,
    updateQuantity,
    increment,
    decrement,
    removeItem,
    setCustomer,
    setItemDiscount,
    setOrderDiscount,
    clearCart,
    loadInvoiceForEdit,
    holdCart,
    recallCart
  }
})
