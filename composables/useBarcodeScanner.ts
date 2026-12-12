import type { Product } from '~/types/product'
import { findSaleUnit, formatQuantity } from '~/utils/units'

/**
 * Shared barcode handling for the POS.
 *
 * Hardware scanners act as keyboard wedges: they type the barcode very quickly
 * and finish with Enter. The scan box handles a focused input, while
 * `startListening` catches scans when no field has focus (e.g. right after a
 * cashier tapped a product card) so a connected scanner always reaches the cart.
 */

type ScanFeedback = { type: 'success' | 'error'; text: string }

const feedback = ref<ScanFeedback | null>(null)
let feedbackTimeout: ReturnType<typeof setTimeout> | null = null

/** Keystrokes closer together than this are treated as one scanner burst. */
const SCAN_KEY_GAP_MS = 120
/** Shortest burst accepted as a barcode (also filters the odd stray key). */
const MIN_SCAN_LENGTH = 4

function httpStatus(error: unknown): number | undefined {
  const candidate = error as { statusCode?: number; status?: number } | undefined
  return candidate?.statusCode ?? candidate?.status
}

export function useBarcodeScanner() {
  const productStore = useProductStore()
  const cartStore = useCartStore()
  const { isRtl } = useLanguage()

  function showFeedback(type: ScanFeedback['type'], text: string) {
    if (feedbackTimeout) clearTimeout(feedbackTimeout)
    feedback.value = { type, text }
    feedbackTimeout = setTimeout(() => {
      feedback.value = null
    }, 2400)
  }

  /** Cached catalog first, then the API so scans find products added elsewhere. */
  async function resolveProduct(code: string): Promise<Product | null> {
    const cached = productStore.findByBarcode(code)
    if (cached) return cached

    try {
      return await productStore.fetchByBarcode(code)
    } catch (error) {
      if (httpStatus(error) !== 404) {
        console.warn('[scanner] barcode lookup failed:', error)
      }
      return null
    }
  }

  async function submitBarcode(rawCode: string): Promise<boolean> {
    const code = rawCode.trim()
    if (!code) return false

    const product = await resolveProduct(code)
    if (!product) {
      showFeedback(
        'error',
        isRtl.value ? `لم يتم العثور على باركود: ${code}` : `Barcode not found: ${code}`,
      )
      return false
    }

    const name = isRtl.value ? product.name_ar : product.name_en

    // The scanned barcode may be a packaging barcode (e.g. the carton barcode).
    const matchedRow = (product.units ?? []).find(u => u.barcode && u.barcode === code)
    if (matchedRow && !matchedRow.can_sell) {
      const unitCode = matchedRow.unit?.code ?? matchedRow.unit_id
      showFeedback(
        'error',
        isRtl.value
          ? `المنتج (${name}) غير مخصص للبيع بوحدة ${unitCode}`
          : `(${name}) cannot be sold in ${unitCode}`,
      )
      return false
    }
    const unit =
      matchedRow != null
        ? findSaleUnit(product, matchedRow.unit_id)
        : findSaleUnit(product, product.matched_unit_id ?? null)

    const available = cartStore.availableBaseQuantity(product)
    const maxUnits = cartStore.maxQuantityForUnit(product, unit)

    if (available <= 0) {
      showFeedback(
        'error',
        isRtl.value ? `المنتج (${name}) نفد من المخزون` : `(${name}) is out of stock`,
      )
      return false
    }

    if (maxUnits < 1) {
      const baseCode = product.base_unit?.code ?? product.unit
      showFeedback(
        'error',
        isRtl.value
          ? `لا تكفي الكمية المتبقية من (${name}) لإضافة ${unit.unit_code} (المتوفر ${formatQuantity(available)} ${baseCode})`
          : `Not enough (${name}) left to add 1 ${unit.unit_code} (${formatQuantity(available)} ${baseCode} available)`,
      )
      return false
    }

    const added = cartStore.addItem(product, unit)
    if (!added) {
      showFeedback(
        'error',
        isRtl.value
          ? `تعذر إضافة (${name}) إلى السلة`
          : `Could not add (${name}) to the cart`,
      )
      return false
    }
    showFeedback(
      'success',
      isRtl.value
        ? `تمت إضافة: ${name} (1 ${unit.unit_code})`
        : `Added: ${name} (1 ${unit.unit_code})`,
    )
    return true
  }

  let buffer = ''
  let lastKeyAt = 0

  function isEditableTarget(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null
    return !!element?.closest('input, textarea, select, [contenteditable="true"]')
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    // Focused fields (search, quantity, cash tendered...) keep their own input.
    if (isEditableTarget(event.target)) return
    // Never add items while a payment/receipt/discount modal is open.
    if (document.querySelector('[data-scanner-ignore]')) return
    if (event.ctrlKey || event.altKey || event.metaKey) return

    if (event.key === 'Escape') {
      buffer = ''
      lastKeyAt = 0
      return
    }

    if (event.key === 'Enter') {
      const code = buffer
      buffer = ''
      lastKeyAt = 0
      if (code.length >= MIN_SCAN_LENGTH) {
        event.preventDefault()
        void submitBarcode(code)
      }
      return
    }

    if (event.key.length !== 1) return

    const now = Date.now()
    if (now - lastKeyAt > SCAN_KEY_GAP_MS) buffer = ''
    buffer += event.key
    lastKeyAt = now
  }

  function startListening() {
    window.addEventListener('keydown', handleGlobalKeydown)
  }

  function stopListening() {
    window.removeEventListener('keydown', handleGlobalKeydown)
  }

  return { feedback, submitBarcode, startListening, stopListening, showFeedback }
}
