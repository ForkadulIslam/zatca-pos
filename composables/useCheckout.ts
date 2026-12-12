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
    branch_name_en: row.branch_name_en,
    branch_name_ar: row.branch_name_ar,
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
      return await post<ServerInvoice>('/invoices', { invoice_type: 'POS', ...body })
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
