<script setup lang="ts">
import {
  Search,
  X,
  Save,
  ListOrdered,
  RotateCcw,
  AlertCircle,
  CheckCircle2
} from 'lucide-vue-next'
import { useCustomerStore } from '~/stores/customers'
import { useProductStore } from '~/stores/products'
import { useAuthStore } from '~/stores/auth'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import InvoicePreviewModal from '~/components/InvoicePreviewModal.vue'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import { fromCents, splitInclusiveVat, toCents } from '~/utils/money'
import type { Customer } from '~/types/customer'
import type {
  PaidStatus,
  ReturnableInvoice,
  ReturnableInvoiceLine,
  ReturnUnitOption,
  ServerInvoice
} from '~/types/order'

definePageMeta({ layout: 'admin' })

const customerStore = useCustomerStore()
const productStore = useProductStore()
const authStore = useAuthStore()
const tenancyStore = useTenancyStore()
const { t, isRtl } = useLanguage()
const { post, get } = useApi()
const route = useRoute()
const router = useRouter()

interface ReturnLineRow {
  original_detail_id: number
  line_number: number
  product: ReturnableInvoiceLine['product']
  sold_quantity: number
  sold_factor: number
  already_returned: number
  remaining_quantity: number
  /** Stock is always counted in base units; returns are validated on these. */
  base_remaining_quantity: number
  return_units: ReturnUnitOption[]
  return_unit_id: number | null
  return_quantity: number
  unit_price: number
  vat_rate: number
  discount_amount: number
  line_total: number
  already_refunded_gross: number
}

const candidateInvoices = ref<ServerInvoice[]>([])
const isLoadingList = ref(false)
const isLoadingInvoice = ref(false)

const selectedInvoice = ref<ServerInvoice | null>(null)
const lines = ref<ReturnLineRow[]>([])
const invoiceQuery = ref('')
const showInvoiceSuggestions = ref(false)
const invoiceSearchContainerRef = ref<HTMLElement | null>(null)

const selectedSalesmanId = ref<number | null>(null)
const paidStatus = ref<PaidStatus>('Paid')
const returnReason = ref('')

const isSubmitting = ref(false)
const submitError = ref('')
const successMessage = ref('')
const previewInvoice = ref<ServerInvoice | null>(null)
const isPreviewOpen = ref(false)

const companySalesmen = computed(() => {
  const companyId = authStore.user?.company_id
  if (!companyId) return tenancyStore.salesmen
  return tenancyStore.salesmen.filter(s => s.company_id === companyId)
})

watch(
  companySalesmen,
  (list) => {
    if (authStore.isSalesman && authStore.user) {
      selectedSalesmanId.value = authStore.user.id
      return
    }
    if (list.length === 0) {
      selectedSalesmanId.value = null
      return
    }
    if (!selectedSalesmanId.value || !list.some(s => s.id === selectedSalesmanId.value)) {
      selectedSalesmanId.value = list[0].id
    }
  },
  { immediate: true }
)

const invoiceSuggestions = computed(() => {
  const q = invoiceQuery.value.trim().toLowerCase()
  const pool = candidateInvoices.value
  if (!q) return pool.slice(0, 10)
  return pool
    .filter(inv =>
      (inv.invoice_number || '').toLowerCase().includes(q) ||
      (inv.customer_name || '').toLowerCase().includes(q)
    )
    .slice(0, 12)
})

const selectedCustomer = computed<Customer | null>(() => {
  const cid = selectedInvoice.value?.customer_id
  if (!cid) return null
  return customerStore.customers.find(c => String(c.id) === String(cid)) ?? null
})

const customerCode = computed(() =>
  selectedCustomer.value
    ? String(selectedCustomer.value.id)
    : (selectedInvoice.value?.customer_id ?? '')
)
const customerName = computed(
  () => selectedCustomer.value?.name ?? selectedInvoice.value?.customer_name ?? ''
)
const customerVat = computed(() => selectedCustomer.value?.vat_number ?? '')
const customerCrn = computed(() => selectedCustomer.value?.crn ?? '')
const customerPhone = computed(() => selectedCustomer.value?.phone ?? '')
const customerAddress = computed(() =>
  selectedCustomer.value
    ? [
        selectedCustomer.value.street,
        selectedCustomer.value.building,
        selectedCustomer.value.city_subdivision,
        selectedCustomer.value.city,
        selectedCustomer.value.postal,
        selectedCustomer.value.plot
      ]
        .filter(Boolean)
        .join(', ')
    : ''
)

const hasAnyReturnable = computed(() => lines.value.some(l => l.remaining_quantity > 0))

const toMilli = (qty: number): number => Math.round((Number.isFinite(qty) ? qty : 0) * 1000)

function selectedUnit(row: ReturnLineRow): ReturnUnitOption | null {
  return (
    row.return_units.find(unit => unit.unit_id === row.return_unit_id) ??
    row.return_units[0] ??
    null
  )
}

function unitFactor(row: ReturnLineRow): number {
  return selectedUnit(row)?.conversion_factor ?? row.sold_factor ?? 1
}

function unitCode(row: ReturnLineRow): string {
  return selectedUnit(row)?.code ?? row.product.unit
}

function unitAllowsFraction(row: ReturnLineRow): boolean {
  return selectedUnit(row)?.allow_fraction ?? false
}

/** Code of the base unit that stock is counted in. */
function baseUnitCode(row: ReturnLineRow): string {
  return row.return_units[0]?.code ?? row.product.unit
}

/** Price of one selected unit, worked out from the sold price. */
function unitPriceFor(row: ReturnLineRow): number {
  return Math.round((row.unit_price * unitFactor(row) / (row.sold_factor || 1)) * 100) / 100
}

function maxReturnFor(row: ReturnLineRow): number {
  const base = Math.round(toMilli(row.base_remaining_quantity))
  const factor = unitFactor(row)
  if (base <= 0 || factor <= 0) return 0
  return base / 1000 / factor
}

function changeReturnUnit(row: ReturnLineRow) {
  // Keep the typed quantity valid in the newly selected unit.
  clampReturn(row)
}

function clampReturn(row: ReturnLineRow) {
  const raw = Number(row.return_quantity)
  if (!Number.isFinite(raw) || raw < 0) {
    row.return_quantity = 0
    return
  }
  const normalized = unitAllowsFraction(row)
    ? Math.round(raw * 1000) / 1000
    : Math.floor(raw)
  row.return_quantity = Math.min(normalized, Math.round(maxReturnFor(row) * 1000) / 1000)
}

/**
 * Mirrors `InvoicesService.createReturn()` cents calculation from the original
 * snapshotted line_total so UI totals always match the posted credit note.
 * Quantities are compared in base units, so 5 PCS can come back from 2 CTN.
 */
function lineRefundCents(row: ReturnLineRow): {
  grossCents: number
  netCents: number
  taxCents: number
  discountCents: number
} {
  const soldMilli = toMilli(row.sold_quantity)
  const soldBaseMilli = Math.round(soldMilli * (row.sold_factor || 1))
  const returnBaseMilli = Math.round(toMilli(row.return_quantity) * unitFactor(row))
  const remainingBaseMilli = Math.round(toMilli(row.base_remaining_quantity))

  if (returnBaseMilli <= 0 || soldBaseMilli <= 0) {
    return { grossCents: 0, netCents: 0, taxCents: 0, discountCents: 0 }
  }

  const origGrossCents = toCents(row.line_total)
  const alreadyRefundedCents = toCents(row.already_refunded_gross)
  // Same sold-unit figure the backend uses, so rounding matches exactly.
  const returnMilli = Math.round(returnBaseMilli / (row.sold_factor || 1))

  const grossCents =
    returnBaseMilli >= remainingBaseMilli
      ? Math.max(0, origGrossCents - alreadyRefundedCents)
      : Math.round((origGrossCents * returnMilli) / soldMilli)

  const discountCents = Math.round((toCents(row.discount_amount) * returnMilli) / soldMilli)
  const { netCents, taxCents } = splitInclusiveVat(grossCents, row.vat_rate)
  return { grossCents, netCents, taxCents, discountCents }
}

const refundTotals = computed(() => {
  let subtotalCents = 0
  let taxCents = 0
  let grandCents = 0
  let discountCents = 0

  for (const row of lines.value) {
    const calc = lineRefundCents(row)
    subtotalCents += calc.netCents
    taxCents += calc.taxCents
    grandCents += calc.grossCents
    discountCents += calc.discountCents
  }

  return {
    subtotal: fromCents(subtotalCents),
    tax: fromCents(taxCents),
    grandTotal: fromCents(grandCents),
    discount: fromCents(discountCents)
  }
})

async function loadInvoicesData() {
  isLoadingList.value = true
  try {
    const posInvoices = await get<ServerInvoice[]>('/invoices/pos')
    candidateInvoices.value = posInvoices.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isLoadingList.value = false
  }
}

async function selectInvoiceById(invoiceId: number) {
  isLoadingInvoice.value = true
  submitError.value = ''
  showInvoiceSuggestions.value = false

  try {
    const data = await get<ReturnableInvoice>(`/invoices/${invoiceId}/returnable`)
    if (data.invoice.invoice_type !== 'POS') {
      selectedInvoice.value = null
      lines.value = []
      submitError.value = t('posReturnOnlyError')
      return
    }
    selectedInvoice.value = data.invoice
    invoiceQuery.value = data.invoice.invoice_number
    if (authStore.isCompany) {
      selectedSalesmanId.value = data.invoice.cashier_id
    }
    paidStatus.value = data.invoice.paid_status === 'Due' ? 'Due' : 'Paid'

    lines.value = data.lines.map(line => {
      const returnUnits = line.return_units ?? []
      const soldFactor = line.conversion_factor || 1
      const soldUnit =
        returnUnits.find(unit => unit.conversion_factor === soldFactor) ?? returnUnits[0] ?? null
      return {
        original_detail_id: line.original_detail_id,
        line_number: line.line_number,
        product: line.product,
        sold_quantity: line.sold_quantity,
        sold_factor: soldFactor,
        already_returned: line.already_returned,
        remaining_quantity: line.remaining_quantity,
        base_remaining_quantity: line.base_remaining_quantity ?? line.remaining_quantity,
        return_units: returnUnits,
        return_unit_id: soldUnit?.unit_id ?? line.unit_id ?? null,
        // Start at 0 so a full return is never submitted by accident.
        return_quantity: 0,
        unit_price: line.unit_price,
        vat_rate: line.vat_rate,
        discount_amount: line.discount_amount,
        line_total: line.line_total,
        already_refunded_gross: line.already_refunded_gross
      }
    })
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isLoadingInvoice.value = false
  }
}

function selectInvoice(inv: ServerInvoice) {
  void selectInvoiceById(inv.id)
}

function clearInvoice() {
  selectedInvoice.value = null
  invoiceQuery.value = ''
  lines.value = []
  returnReason.value = ''
  submitError.value = ''
  if (route.query.invoiceId) {
    void router.replace({ path: route.path, query: {} })
  }
}

function setAllReturnZero() {
  for (const row of lines.value) {
    row.return_quantity = 0
  }
}

function setAllReturnMax() {
  for (const row of lines.value) {
    // Pick the smallest unit so the full remaining stock quantity goes back.
    const smallest = row.return_units[0]
    row.return_unit_id = smallest?.unit_id ?? row.return_unit_id
    row.return_quantity = Math.round(maxReturnFor(row) * 1000) / 1000
  }
}

async function submitReturn() {
  if (isSubmitting.value) return
  submitError.value = ''
  successMessage.value = ''

  if (!selectedInvoice.value) {
    submitError.value = t('requiredFields')
    return
  }

  const validLines = lines.value.filter(l => l.return_quantity > 0)
  if (validLines.length === 0) {
    submitError.value = t('selectReturnItemsError')
    return
  }

  for (const l of validLines) {
    const requestedBase = Math.round(toMilli(l.return_quantity) * unitFactor(l))
    const remainingBase = Math.round(toMilli(l.base_remaining_quantity))
    if (requestedBase > remainingBase) {
      submitError.value = `${t('returnExceedsRemaining')} (${isRtl.value ? l.product.name_ar : l.product.name_en})`
      return
    }
  }

  const salesmanId = authStore.isSalesman && authStore.user
    ? authStore.user.id
    : selectedSalesmanId.value
  if (!salesmanId) {
    submitError.value = t('salesmanRequired')
    return
  }

  isSubmitting.value = true
  try {
    const created = await post<ServerInvoice>('/invoices/returns', {
      original_invoice_id: selectedInvoice.value.id,
      salesman_id: salesmanId,
      paid_status: paidStatus.value,
      return_reason: returnReason.value.trim() || undefined,
      items: validLines.map(l => ({
        original_detail_id: l.original_detail_id,
        return_quantity: l.return_quantity,
        return_unit_id: l.return_unit_id ?? undefined
      }))
    })

    successMessage.value = `${created.invoice_number} — ${t('originalInvoiceLabel')}: ${created.invoice_reference ?? selectedInvoice.value.invoice_number}`
    previewInvoice.value = created
    isPreviewOpen.value = true
    await Promise.all([
      loadInvoicesData(),
      productStore.refreshCatalog(),
      selectInvoiceById(selectedInvoice.value.id)
    ])
    returnReason.value = ''
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}

function handleClickOutside(event: MouseEvent) {
  if (
    showInvoiceSuggestions.value &&
    invoiceSearchContainerRef.value &&
    !invoiceSearchContainerRef.value.contains(event.target as Node)
  ) {
    showInvoiceSuggestions.value = false
  }
}

onMounted(async () => {
  document.addEventListener('mousedown', handleClickOutside)
  await Promise.all([
    customerStore.fetchCustomers(),
    !tenancyStore.isLoaded ? tenancyStore.fetchAll() : Promise.resolve(),
    loadInvoicesData()
  ])

  const rawId = route.query.invoiceId
  const prefillId = Number(Array.isArray(rawId) ? rawId[0] : rawId)
  if (Number.isInteger(prefillId) && prefillId > 0) {
    await selectInvoiceById(prefillId)
  }
})

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside)
})
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-4">
    <!-- Header -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap sticky top-0 z-20 -mt-3 sm:-mt-4 lg:-mt-5">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center">
          <RotateCcw class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('posReturnInvoiceMenu') }}</h2>
          <p class="text-[11px] text-slate-500">
            {{ selectedInvoice ? `${t('originalInvoiceLabel')}: ${selectedInvoice.invoice_number}` : t('searchInvoicePlaceholder') }}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 flex-wrap w-full sm:w-auto">
        <select
          v-model.number="selectedSalesmanId"
          :disabled="authStore.isSalesman || isSubmitting"
          class="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white disabled:bg-slate-100"
        >
          <option :value="null" disabled>{{ t('salesmanRequired') }}</option>
          <option v-for="s in companySalesmen" :key="s.id" :value="s.id">{{ s.code }} — {{ s.name }}</option>
        </select>

        <select
          v-model="paidStatus"
          :disabled="isSubmitting"
          class="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
        >
          <option value="Paid">{{ t('paid') }}</option>
          <option value="Due">{{ t('due') }}</option>
        </select>

        <NuxtLink
          to="/admin/pos-return-invoices"
          class="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5"
          :title="t('posReturnInvoiceListMenu')"
        >
          <ListOrdered class="w-4 h-4" />
          <span class="hidden sm:inline">{{ t('posReturnInvoiceListMenu') }}</span>
        </NuxtLink>

        <button
          @click="submitReturn"
          :disabled="isSubmitting || isLoadingInvoice || !selectedInvoice || !hasAnyReturnable || refundTotals.grandTotal <= 0"
          class="h-10 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed flex-1 sm:flex-none"
        >
          <Save class="w-4 h-4" />
          <span>{{ isSubmitting ? t('saving') : t('save') }}</span>
        </button>
      </div>
    </div>

    <div v-if="submitError" class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
      <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ submitError }}</span>
    </div>

    <div v-if="successMessage" class="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
      <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ successMessage }}</span>
    </div>

    <!-- Invoice search + customer & reason block -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 space-y-2">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-2">
        <!-- Invoice No search -->
        <div ref="invoiceSearchContainerRef" class="md:col-span-5 relative">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">
            {{ t('invoiceNumber') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <Search class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              v-model="invoiceQuery"
              @focus="showInvoiceSuggestions = true"
              @input="showInvoiceSuggestions = true"
              type="text"
              :placeholder="t('searchInvoicePlaceholder')"
              class="w-full h-9 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-lg text-xs font-medium focus:outline-none"
            />
            <button
              v-if="invoiceQuery"
              type="button"
              @click="clearInvoice"
              class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X class="w-3 h-3" />
            </button>
          </div>
          <div
            v-if="showInvoiceSuggestions && invoiceSuggestions.length"
            class="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto"
          >
            <button
              v-for="inv in invoiceSuggestions"
              :key="inv.id"
              type="button"
              @click="selectInvoice(inv)"
              class="w-full text-start px-3 py-2 hover:bg-rose-50/70 border-b border-slate-100 last:border-0 flex items-center justify-between gap-2"
            >
              <div class="min-w-0">
                <div class="text-xs font-bold text-slate-800 font-mono" dir="ltr">{{ inv.invoice_number }}</div>
                <div class="text-[10px] text-slate-400 truncate">{{ inv.customer_name }}</div>
              </div>
              <div class="text-end shrink-0">
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold me-1">{{ inv.invoice_type }}</span>
                <span class="text-xs font-bold font-mono text-slate-700">{{ inv.grand_total.toFixed(2) }}</span>
              </div>
            </button>
          </div>
        </div>

        <div class="md:col-span-5">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('returnReasonLabel') }}</label>
          <input
            v-model="returnReason"
            type="text"
            maxlength="255"
            :placeholder="t('returnReasonPlaceholder')"
            class="w-full h-9 px-3 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-lg text-xs font-medium focus:outline-none"
          />
        </div>

        <div class="md:col-span-2">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('codeLabel') }}</label>
          <input :value="customerCode" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>

        <div class="md:col-span-4">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('customerNameLabel') }}</label>
          <input :value="customerName" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px]" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('vatNumberLabel') }}</label>
          <input :value="customerVat" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('crnLabel') }}</label>
          <input :value="customerCrn" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('phoneLabel') }}</label>
          <input :value="customerPhone" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-2">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('streetLabel') }}</label>
          <input :value="customerAddress" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px]" />
        </div>
      </div>
    </div>

    <!-- Returnable Line Items -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50 flex-wrap">
        <h3 class="text-xs font-bold text-slate-700 uppercase tracking-wider">{{ t('invoiceLineItems') }}</h3>
        <div v-if="selectedInvoice && hasAnyReturnable" class="flex items-center gap-2">
          <button
            type="button"
            @click="setAllReturnMax"
            class="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-100"
          >
            {{ isRtl ? 'إرجاع المتبقي بالكامل' : 'Fill Remaining' }}
          </button>
          <button
            type="button"
            @click="setAllReturnZero"
            class="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-500 hover:bg-slate-100"
          >
            {{ isRtl ? 'تصفير' : 'Zero All' }}
          </button>
        </div>
      </div>

      <div v-if="selectedInvoice && !hasAnyReturnable" class="p-6 text-center text-xs font-bold text-amber-700 bg-amber-50/70">
        {{ t('noReturnableItems') }}
      </div>

      <!-- Mobile: one card per line -->
      <div v-if="lines.length > 0" class="md:hidden divide-y divide-slate-100">
        <div v-for="row in lines" :key="`m-${row.original_detail_id}`" class="p-3 space-y-2">
          <div class="min-w-0">
            <p class="text-xs font-bold text-slate-800">{{ isRtl ? row.product.name_ar : row.product.name_en }}</p>
            <p class="text-[10px] font-mono text-slate-400">{{ row.product.sku || row.product.barcode || '—' }}</p>
          </div>

          <div class="grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <p class="text-slate-500">{{ t('soldQtyLabel') }}</p>
              <p class="font-mono font-bold text-slate-700">{{ row.sold_quantity }}</p>
            </div>
            <div>
              <p class="text-slate-500">{{ t('returnedQtyLabel') }}</p>
              <p class="font-mono font-bold text-amber-700">{{ row.already_returned }}</p>
            </div>
            <div>
              <p class="text-slate-500">{{ t('remainingQtyLabel') }}</p>
              <p class="font-mono font-bold text-slate-800">{{ row.remaining_quantity }}</p>
              <p class="text-[10px] text-slate-400 font-mono">{{ row.base_remaining_quantity }} {{ baseUnitCode(row) }}</p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('returnUnitLabel') }}</label>
              <select
                v-model.number="row.return_unit_id"
                :disabled="row.base_remaining_quantity <= 0 || isSubmitting"
                @change="changeReturnUnit(row)"
                class="w-full h-10 px-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500 disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option v-for="unit in row.return_units" :key="unit.unit_id" :value="unit.unit_id">
                  {{ unit.code }}
                </option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('returnQtyLabel') }}</label>
              <input
                v-model.number="row.return_quantity"
                type="number"
                min="0"
                :max="maxReturnFor(row)"
                :step="unitAllowsFraction(row) ? 'any' : '1'"
                :disabled="row.base_remaining_quantity <= 0 || isSubmitting"
                @input="clampReturn(row)"
                class="w-full h-10 px-2 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-rose-500 disabled:bg-slate-100 disabled:text-slate-400"
              />
              <p class="text-[10px] text-slate-400 mt-0.5">
                {{ isRtl ? 'الحد' : 'Max' }} {{ Math.round(maxReturnFor(row) * 1000) / 1000 }} {{ unitCode(row) }}
              </p>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <p class="text-slate-500">{{ t('price') }}</p>
              <p class="font-mono font-bold text-slate-700">{{ unitPriceFor(row).toFixed(2) }}</p>
            </div>
            <div>
              <p class="text-slate-500">{{ t('vatRate') }}</p>
              <p class="font-mono text-rose-600">{{ fromCents(lineRefundCents(row).taxCents).toFixed(2) }}</p>
            </div>
            <div>
              <p class="text-slate-500">{{ t('total') }}</p>
              <p class="font-mono font-bold text-slate-900">{{ fromCents(lineRefundCents(row).grossCents).toFixed(2) }}</p>
            </div>
          </div>
        </div>
      </div>

      <div v-if="lines.length > 0" class="hidden md:block overflow-x-auto">
        <table class="w-full min-w-[1040px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-3 py-2.5">SKU</th>
              <th class="text-start font-bold px-3 py-2.5">{{ t('item') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('soldQtyLabel') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('returnedQtyLabel') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('remainingQtyLabel') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('returnUnitLabel') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('returnQtyLabel') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('price') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('vatRate') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('total') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="row in lines" :key="row.original_detail_id">
              <td class="px-3 py-2 font-mono text-slate-600">{{ row.product.sku || row.product.barcode || '—' }}</td>
              <td class="px-3 py-2 font-bold text-slate-800">
                {{ isRtl ? row.product.name_ar : row.product.name_en }}
              </td>
              <td class="px-3 py-2 text-center font-mono text-slate-600">{{ row.sold_quantity }}</td>
              <td class="px-3 py-2 text-center font-mono text-amber-700">{{ row.already_returned }}</td>
              <td class="px-3 py-2 text-center">
                <div class="font-mono font-bold text-slate-800">{{ row.remaining_quantity }}</div>
                <div class="text-[10px] text-slate-400 font-mono">
                  {{ row.base_remaining_quantity }} {{ baseUnitCode(row) }}
                </div>
              </td>
              <td class="px-3 py-2 text-center">
                <select
                  v-model.number="row.return_unit_id"
                  :disabled="row.base_remaining_quantity <= 0 || isSubmitting"
                  @change="changeReturnUnit(row)"
                  class="h-9 px-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 focus:outline-none focus:border-rose-500 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option v-for="unit in row.return_units" :key="unit.unit_id" :value="unit.unit_id">
                    {{ unit.code }}
                  </option>
                </select>
              </td>
              <td class="px-3 py-2 text-center">
                <input
                  v-model.number="row.return_quantity"
                  type="number"
                  min="0"
                  :max="maxReturnFor(row)"
                  :step="unitAllowsFraction(row) ? 'any' : '1'"
                  :disabled="row.base_remaining_quantity <= 0 || isSubmitting"
                  @input="clampReturn(row)"
                  class="w-24 h-9 px-2 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-rose-500 disabled:bg-slate-100 disabled:text-slate-400"
                />
                <div class="text-[10px] text-slate-400 mt-0.5">
                  {{ isRtl ? 'الحد' : 'Max' }} {{ Math.round(maxReturnFor(row) * 1000) / 1000 }} {{ unitCode(row) }}
                </div>
              </td>
              <td class="px-3 py-2 text-end font-mono text-slate-700">
                {{ unitPriceFor(row).toFixed(2) }}
                <div class="text-[10px] text-slate-400">/ {{ unitCode(row) }}</div>
              </td>
              <td class="px-3 py-2 text-end font-mono text-rose-600">{{ fromCents(lineRefundCents(row).taxCents).toFixed(2) }}</td>
              <td class="px-3 py-2 text-end font-mono font-bold text-slate-900">{{ fromCents(lineRefundCents(row).grossCents).toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="py-12 text-center text-xs text-slate-400">
        {{ isLoadingInvoice ? t('loadingCatalog') : t('searchInvoicePlaceholder') }}
      </div>

      <!-- Refund Totals -->
      <div class="border-t border-slate-200 bg-slate-50 p-4">
        <div class="max-w-sm ms-auto space-y-1.5 text-xs">
          <div class="flex justify-between">
            <span class="text-slate-600">{{ t('discountTotal') }}</span>
            <span class="font-mono text-rose-600">-{{ refundTotals.discount.toFixed(2) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-600">{{ t('refundNetLabel') }}</span>
            <span class="font-mono font-semibold">{{ refundTotals.subtotal.toFixed(2) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-600">{{ t('refundVatLabel') }}</span>
            <span class="font-mono text-rose-600">{{ refundTotals.tax.toFixed(2) }}</span>
          </div>
          <div class="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold">
            <span>{{ t('refundTotalLabel') }} ({{ t('sar') }})</span>
            <span class="font-mono text-rose-700">{{ refundTotals.grandTotal.toFixed(2) }}</span>
          </div>
        </div>
      </div>
    </div>

    <InvoicePreviewModal
      :is-open="isPreviewOpen"
      :invoice="previewInvoice"
      preview-mode="pos"
      @close="isPreviewOpen = false"
    />
  </div>
</template>
