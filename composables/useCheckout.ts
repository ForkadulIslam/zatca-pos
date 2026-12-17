import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import { useTenancyStore } from '~/stores/tenancy'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import { useLanguage } from '~/composables/useLanguage'
import type { Invoice, PaymentDetails, ServerInvoice } from '~/types/order'

/** Maps a server-created invoice back into the receipt UI shape. */
export function toReceiptInvoice(row: ServerInvoice, useArabicName: boolean): Invoice {
  return {
    id: row.id,
    invoice_number: row.invoice_number,
    invoice_type: row.invoice_type,
    created_at: row.created_at,
    cashier_name: useArabicName ? row.cashier_name_ar : row.cashier_name_en,
    cashier_id: row.cashier_id,
    company_name: row.company_name,
    company_details: row.company_details,
    customer_details: row.customer_details,
    branch_name_en: row.branch_name_en,
    branch_name_ar: row.branch_name_ar,
    branch_location: row.branch_location,
    vat_number: row.vat_number,
    customer_id: row.customer_id,
    customer_name: row.customer_name,
    items: row.items.map(line => {
      const productUnit = (line.product.units ?? []).find(u => u.unit_id === line.unit_id)
      return {
        id: `${line.product.id}:${line.unit_id ?? 'base'}`,
        product: line.product,
        unit_id: line.unit_id ?? null,
        unit_code: line.unit_code || productUnit?.unit?.code || line.product.unit,
        conversion_factor:
          line.conversion_factor && line.conversion_factor > 0
            ? line.conversion_factor
            : (productUnit?.conversion_factor ?? 1),
        allow_fraction: productUnit?.unit?.allow_fraction ?? !Number.isInteger(line.quantity),
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount_amount: line.discount_amount
      }
    }),
    subtotal: row.subtotal,
    tax_amount: row.tax_amount,
    discount_amount: row.discount_amount,
    grand_total: row.grand_total,
    payment: row.payment,
    qr_code_data: row.qr_code_data
  }
}

/** Session storage slot for the request id of the sale being submitted. */
const PENDING_INVOICE_KEY = 'pos.pendingInvoice'

interface PendingInvoice {
  key: string
  fingerprint: string
}

/** A random request id that is stable enough for one sale. */
function newRequestId(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

/**
 * Request id for this sale. A retry of the same cart and payment reuses the
 * saved id, so the server returns the invoice it already saved instead of
 * making a second sale. It survives a page reload for the same reason.
 */
function requestIdFor(fingerprint: string): string {
  if (import.meta.client) {
    try {
      const raw = sessionStorage.getItem(PENDING_INVOICE_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as PendingInvoice
        if (saved.key && saved.fingerprint === fingerprint) return saved.key
      }
    } catch {
      // A broken storage entry only means a new request id is used.
    }
  }

  const key = newRequestId()
  if (import.meta.client) {
    try {
      sessionStorage.setItem(PENDING_INVOICE_KEY, JSON.stringify({ key, fingerprint }))
    } catch {
      // Without storage the key still guards retries in this tab.
    }
  }
  return key
}

/** The sale is saved, so the next sale must get a new request id. */
function clearRequestId(): void {
  if (!import.meta.client) return
  try {
    sessionStorage.removeItem(PENDING_INVOICE_KEY)
  } catch {
    // Storage is optional; nothing else changes.
  }
}

/**
 * Resolves `salesman_id` for both salesman logins (automatic) and company
 * admin logins (selectable from the company's salesmen) and submits POS invoices.
 */
export function useCheckout() {
  const authStore = useAuthStore()
  const cartStore = useCartStore()
  const tenancyStore = useTenancyStore()
  const { t } = useLanguage()
  const { post, put } = useApi()

  const selectedSalesmanId = ref<number | null>(null)
  const isSubmitting = ref(false)
  const submitError = ref<string | null>(null)

  const companySalesmen = computed(() => {
    const companyId = authStore.user?.company_id
    if (!companyId) return tenancyStore.salesmen
    return tenancyStore.salesmen.filter(salesman => salesman.company_id === companyId)
  })

  const resolvedSalesmanId = computed<number | null>(() => {
    // A salesman keeps the cashier recorded on the invoice when editing it.
    if (cartStore.editingInvoice && authStore.user?.role !== 'company') {
      return cartStore.editingInvoice.cashier_id
    }
    if (authStore.user?.role === 'salesman') {
      return authStore.user.id
    }
    if (authStore.user?.role === 'company') {
      return selectedSalesmanId.value
    }
    return null
  })

  watch(companySalesmen, (list) => {
    if (!authStore.isCompany) return
    if (list.length === 0) {
      selectedSalesmanId.value = null
      return
    }
    if (!selectedSalesmanId.value || !list.some(s => s.id === selectedSalesmanId.value)) {
      selectedSalesmanId.value = list[0].id
    }
  }, { immediate: true })

  function ensureSalesmenLoaded() {
    if (!authStore.isCompany) return
    if (!tenancyStore.isLoaded) {
      void tenancyStore.fetchAll()
    }
    if (!selectedSalesmanId.value && companySalesmen.value.length > 0) {
      selectedSalesmanId.value = companySalesmen.value[0].id
    }
  }

  async function submitInvoice(payment: PaymentDetails): Promise<ServerInvoice | null> {
    if (isSubmitting.value) return null

    const salesmanId = resolvedSalesmanId.value
    if (!salesmanId || salesmanId <= 0) {
      submitError.value = t('salesmanRequired')
      return null
    }

    isSubmitting.value = true
    submitError.value = null

    try {
      // Totals, VAT and stock are resolved server-side; the client only sends
      // the salesman attribution, cart items, order discount and payment method.
      const body = {
        salesman_id: salesmanId,
        customer_id: cartStore.customer ? String(cartStore.customer.id) : null,
        customer_name: cartStore.customer?.name,
        items: cartStore.items.map(item => ({
          product_id: item.product.id,
          unit_id: item.unit_id ?? undefined,
          quantity: item.quantity,
          discount_amount: item.discount_amount
        })),
        order_discount_amount: cartStore.cartDiscount,
        payment
      }
      const editingId = cartStore.editingInvoice?.id
      if (editingId) {
        return await put<ServerInvoice>(`/invoices/${editingId}`, body)
      }

      const requestBody = { invoice_type: 'POS', ...body }
      // The card reference changes on every modal open, so it stays out of the
      // fingerprint; the cart and the amounts identify the sale instead.
      const created = await post<ServerInvoice>('/invoices', {
        ...requestBody,
        idempotency_key: requestIdFor(JSON.stringify({
          salesman_id: body.salesman_id,
          customer_id: body.customer_id,
          items: body.items,
          order_discount_amount: body.order_discount_amount,
          payment: { ...body.payment, card_ref: undefined }
        }))
      })
      clearRequestId()
      return created
    } catch (error) {
      submitError.value = apiErrorMessage(error)
      return null
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    tenancyStore,
    selectedSalesmanId,
    companySalesmen,
    resolvedSalesmanId,
    isSubmitting,
    submitError,
    ensureSalesmenLoaded,
    submitInvoice
  }
}
