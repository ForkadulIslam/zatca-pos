<script setup lang="ts">
import {
  Plus,
  Trash2,
  Search,
  X,
  Save,
  Pencil,
  Receipt,
  User,
  Package
} from 'lucide-vue-next'
import InvoicePreviewModal from '~/components/InvoicePreviewModal.vue'
import { useCustomerStore } from '~/stores/customers'
import { useProductStore } from '~/stores/products'
import { useAuthStore } from '~/stores/auth'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import { calculateCartTotals, fromCents } from '~/utils/money'
import { defaultSaleUnit, findSaleUnit, saleUnits, type SaleUnit } from '~/utils/units'
import type { Customer } from '~/types/customer'
import type { Product } from '~/types/product'
import type { PaymentDetails, ServerInvoice, ServerQuotation } from '~/types/order'

definePageMeta({ layout: 'admin' })

const customerStore = useCustomerStore()
const productStore = useProductStore()
const authStore = useAuthStore()
const tenancyStore = useTenancyStore()
const { t, isRtl } = useLanguage()
const { post, get, put } = useApi()
const route = useRoute()
const router = useRouter()

const editingInvoiceId = ref<number | null>(null)
const editingInvoiceNumber = ref<string | null>(null)
const originalCustomerId = ref<string | null>(null)
const isLoadingInvoice = ref(false)

async function loadEditingInvoice() {
  const raw = route.query.edit
  const editId = Number(Array.isArray(raw) ? raw[0] : raw)
  if (!Number.isInteger(editId) || editId <= 0) return
  isLoadingInvoice.value = true
  try {
    const invoice = await get<ServerInvoice>(`/invoices/${editId}`)
    if (invoice.invoice_type !== 'ERP') return
    editingInvoiceId.value = invoice.id
    editingInvoiceNumber.value = invoice.invoice_number
    originalCustomerId.value = invoice.customer_id

    const matched = customerStore.customers.find(c => String(c.id) === String(invoice.customer_id))
    if (matched) {
      selectedCustomer.value = matched
      customerQuery.value = matched.name
    } else {
      selectedCustomer.value = null
      customerQuery.value = invoice.customer_name || ''
    }

    selectedSalesmanId.value = invoice.cashier_id
    paidStatus.value = invoice.paid_status === 'Due' ? 'Due' : 'Paid'

    rowSeq = 0
    const mapped = invoice.items.map(line => {
      const productFromStore = productStore.products.find(p => p.id === line.product.id) || line.product
      return { id: ++rowSeq, product: productFromStore, query: productFromStore.name_en, showSuggestions: false, unit_id: line.unit_id ?? productFromStore.base_unit_id ?? defaultSaleUnit(productFromStore).unit_id, quantity: line.quantity, unit_price: line.unit_price, discount: line.discount_amount || 0 }
    })
    lines.value = mapped.length ? mapped : [{ id: ++rowSeq, product: null, query: '', showSuggestions: false, unit_id: null, quantity: 1, unit_price: null, discount: 0 }]
    orderDiscount.value = 0
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isLoadingInvoice.value = false
  }
}

onMounted(async () => {
  await customerStore.fetchCustomers()
  if (!productStore.isLoaded) await productStore.fetchCatalog()
  if (!tenancyStore.isLoaded) await tenancyStore.fetchAll()
  await loadQuotations()
  await loadEditingInvoice()
})

// ---------- Quotation reference search ----------
const quotations = ref<ServerQuotation[]>([])
const quotationQuery = ref('')
const showQuotationSuggestions = ref(false)

async function loadQuotations() {
  try {
    quotations.value = await get<ServerQuotation[]>('/quotations')
  } catch {
    quotations.value = []
  }
}

const quotationSuggestions = computed(() => {
  const q = quotationQuery.value.trim().toLowerCase()
  if (!q) return quotations.value.slice(0, 8)
  return quotations.value
    .filter(qu => {
      const haystack = [
        qu.quotation_number,
        qu.customer_name || '',
        qu.cashier_name_en || '',
        qu.cashier_name_ar || ''
      ].join(' ').toLowerCase()
      return haystack.includes(q)
    })
    .slice(0, 10)
})

const appliedQuotation = ref(false)

function resetInvoiceForm() {
  selectedCustomer.value = null
  customerQuery.value = ''
  paidStatus.value = 'Paid'
  orderDiscount.value = 0
  rowSeq = 0
  lines.value = [{ id: ++rowSeq, product: null, query: '', showSuggestions: false, unit_id: null, quantity: 1, unit_price: null, discount: 0 }]
  if (authStore.isSalesman) {
    selectedSalesmanId.value = authStore.user!.id
  } else if (companySalesmen.value.length) {
    selectedSalesmanId.value = companySalesmen.value[0].id
  } else {
    selectedSalesmanId.value = null
  }
}

function selectQuotation(quotation: ServerQuotation) {
  quotationQuery.value = quotation.quotation_number
  showQuotationSuggestions.value = false
  appliedQuotation.value = true

  const matched = customerStore.customers.find(c => String(c.id) === String(quotation.customer_id))
  if (matched) {
    selectedCustomer.value = matched
    customerQuery.value = matched.name
  } else {
    selectedCustomer.value = null
    customerQuery.value = quotation.customer_name || ''
  }

  if (quotation.cashier_id) selectedSalesmanId.value = quotation.cashier_id
  paidStatus.value = quotation.paid_status === 'Due' ? 'Due' : 'Paid'
  orderDiscount.value = quotation.discount_amount || 0

  rowSeq = 0
  const mapped = (quotation.items || []).map(line => {
    const productFromStore = productStore.products.find(p => p.id === line.product.id) || line.product
    return { id: ++rowSeq, product: productFromStore, query: productFromStore.name_en, showSuggestions: false, unit_id: line.unit_id ?? productFromStore.base_unit_id ?? defaultSaleUnit(productFromStore).unit_id, quantity: line.quantity, unit_price: line.unit_price, discount: line.discount_amount || 0 }
  })
  lines.value = mapped.length ? mapped : [{ id: ++rowSeq, product: null, query: '', showSuggestions: false, unit_id: null, quantity: 1, unit_price: null, discount: 0 }]
}

function clearQuotation() {
  quotationQuery.value = ''
  if (appliedQuotation.value) {
    resetInvoiceForm()
    appliedQuotation.value = false
  }
}

watch(quotationQuery, (val) => {
  if (!val.trim() && appliedQuotation.value) {
    resetInvoiceForm()
    appliedQuotation.value = false
  }
})

// ---------- Customer search ----------
const customerQuery = ref('')
const showCustomerSuggestions = ref(false)
const selectedCustomer = ref<Customer | null>(null)

const customerSuggestions = computed(() => {
  const q = customerQuery.value.trim().toLowerCase()
  if (!q) return customerStore.customers.slice(0, 8)
  return customerStore.customers
    .filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.vat_number.toLowerCase().includes(q) ||
      c.crn.toLowerCase().includes(q) ||
      (c.phone ?? '').toLowerCase().includes(q)
    )
    .slice(0, 10)
})

function selectCustomer(customer: Customer) {
  selectedCustomer.value = customer
  customerQuery.value = customer.name
  showCustomerSuggestions.value = false
}

function clearCustomer() {
  selectedCustomer.value = null
  customerQuery.value = ''
}

// Autofilled customer details
const customerCode = computed(() => selectedCustomer.value ? String(selectedCustomer.value.id) : '')
const customerName = computed(() => selectedCustomer.value?.name ?? customerQuery.value)
const customerVat = computed(() => selectedCustomer.value?.vat_number ?? '')
const customerCrn = computed(() => selectedCustomer.value?.crn ?? '')
const customerPhone = computed(() => selectedCustomer.value?.phone ?? '')
const customerAddress = computed(() =>
  selectedCustomer.value
    ? [selectedCustomer.value.street, selectedCustomer.value.building, selectedCustomer.value.city_subdivision, selectedCustomer.value.city, selectedCustomer.value.postal, selectedCustomer.value.plot]
        .filter(Boolean)
        .join(', ')
    : ''
)

// ---------- Line items ----------
interface InvoiceLineRow {
  id: number
  product: Product | null
  query: string
  showSuggestions: boolean
  unit_id: number | null
  quantity: number
  unit_price: number | null
  discount: number
}

let rowSeq = 0
const lines = ref<InvoiceLineRow[]>([{ id: ++rowSeq, product: null, query: '', showSuggestions: false, unit_id: null, quantity: 1, unit_price: null, discount: 0 }])

function addLine() {
  lines.value.unshift({ id: ++rowSeq, product: null, query: '', showSuggestions: false, unit_id: null, quantity: 1, unit_price: null, discount: 0 })
}

function removeLine(id: number) {
  if (lines.value.length <= 1) return
  lines.value = lines.value.filter(l => l.id !== id)
}

function productSuggestions(row: InvoiceLineRow): Product[] {
  const q = row.query.trim().toLowerCase()
  const pool = productStore.products
  const filtered = q
    ? pool.filter(p =>
        p.name_en.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.sku.toLowerCase().includes(q)
      )
    : pool
  return filtered.slice(0, 8)
}

function selectProduct(row: InvoiceLineRow, product: Product) {
  row.product = product
  row.query = product.name_en
  row.showSuggestions = false
  const unit = defaultSaleUnit(product)
  row.unit_id = unit.unit_id
  row.unit_price = unit.sale_price
  if (row.quantity <= 0) row.quantity = 1
  const idx = lines.value.findIndex(l => l.id === row.id)
  if (idx > 0) {
    lines.value.splice(idx, 1)
    lines.value.unshift(row)
  }
  activeRowId.value = null
}

// ---------- Product suggestion dropdown positioning ----------
const activeRowId = ref<number | null>(null)
const activeRow = computed(() => lines.value.find(l => l.id === activeRowId.value) ?? null)
const dropdownStyle = ref<{ top: string; left: string; width: string }>({ top: '0px', left: '0px', width: '260px' })
function updateDropdownRect(el: HTMLElement | null) {
  if (!el) return
  const rect = el.getBoundingClientRect()
  dropdownStyle.value = {
    top: `${rect.bottom + 4}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`
  }
}

function lineUnit(row: InvoiceLineRow): SaleUnit | null {
  if (!row.product) return null
  return findSaleUnit(row.product, row.unit_id)
}

function onSaleUnitChange(row: InvoiceLineRow) {
  const unit = lineUnit(row)
  if (unit) row.unit_price = unit.sale_price
}

function lineGross(row: InvoiceLineRow): number {
  const unit = lineUnit(row)
  if (!row.product || !unit) return 0
  const price = row.unit_price ?? unit.sale_price
  return Math.max(0, price * row.quantity - (row.discount || 0))
}

function lineVat(row: InvoiceLineRow): number {
  if (!row.product) return 0
  const gross = lineGross(row)
  const rate = row.product.vat_rate ?? 0.15
  return (gross * rate) / (1 + rate)
}

const orderDiscount = ref<number>(0)

const cartLines = computed(() =>
  lines.value
    .filter(l => l.product)
    .map(l => ({
      unit_price: l.unit_price ?? lineUnit(l)?.sale_price ?? l.product!.price,
      quantity: l.quantity,
      discount_amount: l.discount || 0,
      vat_rate: l.product!.vat_rate ?? 0.15
    }))
)

const totals = computed(() => calculateCartTotals(cartLines.value, orderDiscount.value))
const grossSubtotal = computed(() => fromCents(totals.value.grossCents))
const subtotal = computed(() => fromCents(totals.value.subtotalCents))
const taxTotal = computed(() => fromCents(totals.value.taxCents))
const grandTotal = computed(() => fromCents(totals.value.grandCents))
const totalDiscount = computed(() => fromCents(totals.value.discountCents))

// ---------- Salesman ----------
const selectedSalesmanId = ref<number | null>(null)
const companySalesmen = computed(() => {
  const companyId = authStore.user?.company_id
  if (!companyId) return tenancyStore.salesmen
  return tenancyStore.salesmen.filter(s => s.company_id === companyId)
})
watch(companySalesmen, (list) => {
  if (authStore.isSalesman) {
    if (!selectedSalesmanId.value) selectedSalesmanId.value = authStore.user!.id
    return
  }
  if (list.length === 0) { selectedSalesmanId.value = null; return }
  if (!selectedSalesmanId.value || !list.some(s => s.id === selectedSalesmanId.value)) {
    selectedSalesmanId.value = list[0].id
  }
}, { immediate: true })

// ---------- Paid status ----------
const paidStatus = ref<'Paid' | 'Due'>('Paid')

// ---------- Submit ----------
const isSubmitting = ref(false)
const submitError = ref('')
const successMessage = ref('')
const previewInvoice = ref<ServerInvoice | null>(null)
const isPreviewOpen = ref(false)

async function submitInvoice() {
  if (isSubmitting.value) return
  submitError.value = ''
  successMessage.value = ''

  const validLines = lines.value.filter(l => l.product && l.quantity > 0)
  if (validLines.length === 0) {
    submitError.value = t('requiredFields')
    return
  }
  if (!customerName.value.trim()) {
    submitError.value = t('requiredFields')
    return
  }
  const salesmanId = authStore.isSalesman ? authStore.user!.id : selectedSalesmanId.value
  if (!salesmanId) {
    submitError.value = t('salesmanRequired')
    return
  }

  isSubmitting.value = true
  try {
    const body = {
      paid_status: paidStatus.value,
      salesman_id: salesmanId,
      customer_id: selectedCustomer.value ? String(selectedCustomer.value.id) : originalCustomerId.value,
      customer_name: customerName.value || undefined,
      items: validLines.map(l => ({
        product_id: l.product!.id,
        unit_id: l.unit_id ?? undefined,
        quantity: l.quantity,
        unit_price: l.unit_price ?? undefined,
        discount_amount: l.discount || 0
      })),
      order_discount_amount: orderDiscount.value || 0,
      payment: paidStatus.value === 'Paid'
        ? { method: 'cash' as const, cash_tendered: grandTotal.value }
        : { method: 'cash' as const, cash_tendered: 0 }
    }
    let result: ServerInvoice
    if (editingInvoiceId.value) {
      result = await put<ServerInvoice>(`/invoices/${editingInvoiceId.value}`, body)
    } else {
      result = await post<ServerInvoice>('/invoices', { invoice_type: 'ERP' as const, ...body })
    }
    successMessage.value = `${result.invoice_number} ${t('saved')}`
    previewInvoice.value = result
    isPreviewOpen.value = true
    // reset
    lines.value = [{ id: ++rowSeq, product: null, query: '', showSuggestions: false, unit_id: null, quantity: 1, unit_price: null, discount: 0 }]
    orderDiscount.value = 0
    clearCustomer()
    editingInvoiceId.value = null
    editingInvoiceNumber.value = null
    originalCustomerId.value = null
    await router.replace({ path: route.path, query: {} })
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-4">
    <!-- Header -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap sticky top-0 z-20 -mt-3 sm:-mt-4 lg:-mt-5">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
          <Receipt class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('erpInvoiceTab') || 'Sales Invoice Entry' }}</h2>
          <p class="text-[11px] text-slate-500">{{ isRtl ? 'فاتورة مبيعات (ERP)' : 'ERP Sales Invoice' }}</p>
        </div>
      </div>
      <div class="flex items-center gap-2 flex-wrap w-full sm:w-auto">
        <select
          v-model.number="selectedSalesmanId"
          class="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
        >
          <option :value="null" disabled>{{ t('salesmanRequired') }}</option>
          <option v-for="s in companySalesmen" :key="s.id" :value="s.id">{{ s.code }} — {{ s.name }}</option>
        </select>
        <select
          v-model="paidStatus"
          class="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
        >
          <option value="Paid">{{ t('paid') || 'Paid' }}</option>
          <option value="Due">{{ t('due') || 'Due' }}</option>
        </select>
        <button
          @click="submitInvoice"
          :disabled="isSubmitting || isLoadingInvoice"
          class="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2 disabled:opacity-50 flex-1 sm:flex-none"
        >
          <Save class="w-4 h-4" />
          <span>{{ isSubmitting ? t('saving') : (editingInvoiceId ? (t('updateInvoice') || 'Update') : t('save')) }}</span>
        </button>
      </div>
    </div>

    <div v-if="editingInvoiceNumber" class="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
      <Pencil class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ t('editingInvoice') || 'Editing invoice' }} <span class="font-mono" dir="ltr">{{ editingInvoiceNumber }}</span></span>
    </div>
    <div v-if="submitError" class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
      <X class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ submitError }}</span>
    </div>
    <div v-if="successMessage" class="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
      <Receipt class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ successMessage }}</span>
    </div>

    <!-- Customer block (compact) -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 space-y-2">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-2">
        <!-- Quotation reference search -->
        <div class="md:col-span-12 relative">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('quotationTab') || 'Quotation Reference' }}</label>
          <div class="relative">
            <Search class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              v-model="quotationQuery"
              @focus="showQuotationSuggestions = true"
              @input="showQuotationSuggestions = true"
              @blur="setTimeout(() => { showQuotationSuggestions = false }, 150)"
              type="text"
              :placeholder="t('searchQuotations') || 'Search quotation number or customer...'"
              class="w-full h-9 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-lg text-xs font-medium focus:outline-none"
            />
            <button v-if="quotationQuery" @click="clearQuotation" class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700">
              <X class="w-3 h-3" />
            </button>
          </div>
          <div v-if="showQuotationSuggestions && quotationSuggestions.length" class="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto" @mousedown.prevent>
            <button
              v-for="q in quotationSuggestions"
              :key="q.id"
              @click="selectQuotation(q)"
              class="w-full text-start px-3 py-1.5 hover:bg-blue-50 border-b border-slate-100 last:border-0"
            >
              <div class="text-xs font-bold text-slate-800">{{ q.quotation_number }}</div>
              <div class="text-[10px] text-slate-400 font-mono">{{ q.customer_name }} · {{ new Date(q.created_at).toLocaleDateString() }}</div>
            </button>
          </div>
        </div>
        <!-- Customer search -->
        <div class="md:col-span-5 relative">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('customerNameLabel') || 'Customer Search' }} <span class="text-rose-600">*</span></label>
          <div class="relative">
            <Search class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              v-model="customerQuery"
              @focus="showCustomerSuggestions = true"
              @input="showCustomerSuggestions = true; if (selectedCustomer && customerQuery !== selectedCustomer.name) selectedCustomer = null"
              type="text"
              required
              :placeholder="t('searchCustomers')"
              class="w-full h-9 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-lg text-xs font-medium focus:outline-none"
            />
            <button v-if="customerQuery" @click="clearCustomer" class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700">
              <X class="w-3 h-3" />
            </button>
          </div>
          <div v-if="showCustomerSuggestions && customerSuggestions.length" class="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto">
            <button
              v-for="c in customerSuggestions"
              :key="c.id"
              @click="selectCustomer(c)"
              class="w-full text-start px-3 py-1.5 hover:bg-blue-50 border-b border-slate-100 last:border-0"
            >
              <div class="text-xs font-bold text-slate-800">{{ c.name }}</div>
              <div class="text-[10px] text-slate-400 font-mono">{{ c.vat_number }} · {{ c.crn }}</div>
            </button>
          </div>
        </div>

        <div class="md:col-span-2">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('codeLabel') }}</label>
          <input :value="customerCode" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-5">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('customerNameLabel') }}</label>
          <input :value="customerName" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px]" />
        </div>

        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('vatNumberLabel') }}</label>
          <input :value="customerVat" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('crnLabel') }}</label>
          <input :value="customerCrn" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('phoneLabel') }}</label>
          <input :value="customerPhone" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('streetLabel') }}</label>
          <input :value="customerAddress" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px]" />
        </div>
      </div>


    </div>

    <!-- Line items -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
        <h3 class="text-xs font-bold text-slate-700 uppercase tracking-wider">{{ t('invoiceLineItems') || 'Invoice Line Items' }}</h3>
        <button @click="addLine" class="h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5">
          <Plus class="w-3.5 h-3.5" /> {{ t('addRow') || 'Add Row' }}
        </button>
      </div>

      <!-- Mobile: one card per line -->
      <div class="md:hidden divide-y divide-slate-100">
        <div v-for="(row, idx) in lines" :key="`m-${row.id}`" class="p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">#{{ idx + 1 }}</span>
            <button @click="removeLine(row.id)" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">
              <Trash2 class="w-4 h-4" />
            </button>
          </div>

          <input
            v-model="row.query"
            @focus="(e) => { row.showSuggestions = true; activeRowId = row.id; updateDropdownRect(e.target as HTMLElement) }"
            @input="row.showSuggestions = true; if (row.product && row.query !== row.product.name_en) row.product = null; updateDropdownRect(($event.target as HTMLElement))"
            @blur="setTimeout(() => { row.showSuggestions = false; if (activeRowId === row.id) activeRowId = null }, 150)"
            type="text"
            placeholder="Search product..."
            class="w-full h-10 px-3 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-lg text-xs focus:outline-none"
          />

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('qty') }}</label>
              <input
                v-model.number="row.quantity"
                type="number"
                min="0.001"
                :step="lineUnit(row)?.allow_fraction ? '0.001' : '1'"
                class="w-full h-10 px-2 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('unit') }}</label>
              <select
                v-if="row.product"
                v-model="row.unit_id"
                @change="onSaleUnitChange(row)"
                class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold focus:outline-none focus:border-blue-500"
              >
                <option v-for="unit in saleUnits(row.product)" :key="unit.unit_id ?? 'base'" :value="unit.unit_id">
                  {{ unit.unit_code }}
                </option>
              </select>
              <div v-else class="flex items-center h-10 px-2 text-slate-300">—</div>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <p class="text-slate-500">{{ t('price') }}</p>
              <input
                v-model.number="row.unit_price"
                type="number"
                min="0"
                step="0.01"
                dir="ltr"
                :disabled="!row.product"
                class="w-full h-8 px-2 text-end bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-700 focus:outline-none focus:border-blue-500 disabled:opacity-50"
              />
            </div>
            <div>
              <p class="text-slate-500">Gross</p>
              <p class="font-mono font-bold text-slate-900">{{ lineGross(row).toFixed(2) }}</p>
            </div>
            <div>
              <p class="text-slate-500">VAT</p>
              <p class="font-mono text-rose-600">{{ lineVat(row).toFixed(2) }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="hidden md:block overflow-x-auto">
        <table class="w-full min-w-[900px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-3 py-2.5">ITEM CODE</th>
              <th class="text-start font-bold px-3 py-2.5">ITEM DESCRIPTION</th>
              <th class="text-center font-bold px-3 py-2.5">QTY</th>
              <th class="text-center font-bold px-3 py-2.5">UNIT</th>
              <th class="text-end font-bold px-3 py-2.5">UNIT PRICE</th>
              <th class="text-end font-bold px-3 py-2.5">GROSS TOTAL</th>
              <th class="text-end font-bold px-3 py-2.5">VAT (15%)</th>
              <th class="text-center font-bold px-3 py-2.5">ACTION</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="row in lines" :key="row.id">
              <td class="px-3 py-2 font-mono text-slate-600">{{ row.product?.sku || row.product?.barcode || '—' }}</td>
              <td class="px-3 py-2 relative min-w-[260px]">
                <input
                  v-model="row.query"
                  @focus="(e) => { row.showSuggestions = true; activeRowId = row.id; updateDropdownRect(e.target as HTMLElement) }"
                  @input="row.showSuggestions = true; if (row.product && row.query !== row.product.name_en) row.product = null; updateDropdownRect(($event.target as HTMLElement))"
                  @blur="setTimeout(() => { row.showSuggestions = false; if (activeRowId === row.id) activeRowId = null }, 150)"
                  type="text"
                  placeholder="Search product..."
                  class="w-full h-9 px-3 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-lg text-xs focus:outline-none"
                />
              </td>
              <td class="px-3 py-2">
                <input
                  v-model.number="row.quantity"
                  type="number"
                  min="0.001"
                  :step="lineUnit(row)?.allow_fraction ? '0.001' : '1'"
                  class="w-20 h-9 px-2 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                />
              </td>
              <td class="px-3 py-2">
                <select
                  v-if="row.product"
                  v-model="row.unit_id"
                  @change="onSaleUnitChange(row)"
                  class="w-24 h-9 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold focus:outline-none focus:border-blue-500"
                >
                  <option v-for="unit in saleUnits(row.product)" :key="unit.unit_id ?? 'base'" :value="unit.unit_id">
                    {{ unit.unit_code }}
                  </option>
                </select>
                <span v-else class="text-slate-300">—</span>
              </td>
              <td class="px-3 py-2 text-end">
                <input
                  v-model.number="row.unit_price"
                  type="number"
                  min="0"
                  step="0.01"
                  dir="ltr"
                  :disabled="!row.product"
                  class="w-24 h-9 px-2 text-end bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-700 focus:outline-none focus:border-blue-500 disabled:opacity-50"
                />
                <span class="block text-[10px] text-slate-400 font-sans">{{ lineUnit(row)?.unit_code }}</span>
              </td>
              <td class="px-3 py-2 text-end font-mono font-bold text-slate-900">
                {{ lineGross(row).toFixed(2) }}
              </td>
              <td class="px-3 py-2 text-end font-mono text-rose-600">
                {{ lineVat(row).toFixed(2) }}
              </td>
              <td class="px-3 py-2 text-center">
                <button @click="removeLine(row.id)" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">
                  <Trash2 class="w-4 h-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Totals panel -->
      <div class="border-t border-slate-200 bg-slate-50 p-4">
        <div class="max-w-sm ms-auto space-y-1.5 text-xs">
          <div class="flex justify-between"><span class="text-slate-600">Gross SubTotal</span><span class="font-mono font-semibold">{{ grossSubtotal.toFixed(2) }}</span></div>
          <div class="flex justify-between items-center gap-2">
            <span class="text-slate-600">Discount</span>
            <input
              v-model.number="orderDiscount"
              type="number"
              min="0"
              step="0.01"
              class="w-24 h-8 px-2 text-end bg-white border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
            />
          </div>
          <div class="flex justify-between"><span class="text-slate-600">Discount Deduction</span><span class="font-mono text-rose-600">-{{ totalDiscount.toFixed(2) }}</span></div>
          <div class="flex justify-between"><span class="text-slate-600">Net Total (After Discount)</span><span class="font-mono font-semibold">{{ subtotal.toFixed(2) }}</span></div>
          <div class="flex justify-between"><span class="text-slate-600">Total VAT (15%)</span><span class="font-mono text-rose-600">{{ taxTotal.toFixed(2) }}</span></div>
          <div class="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold"><span>Net With VAT (SAR)</span><span class="font-mono text-blue-700">{{ grandTotal.toFixed(2) }}</span></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Product suggestion dropdown (teleported to avoid clipping) -->
  <Teleport to="body">
    <div
      v-if="activeRow && activeRow.showSuggestions && productSuggestions(activeRow).length"
      :style="dropdownStyle"
      class="fixed z-[100] bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto"
      @mousedown.prevent
    >
      <button
        v-for="p in productSuggestions(activeRow)"
        :key="p.id"
        @click="selectProduct(activeRow, p)"
        class="w-full text-start px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-0"
      >
        <div class="text-xs font-bold text-slate-800">{{ p.name_en }}</div>
        <div class="text-[10px] text-slate-400 font-mono">{{ p.sku }} · {{ p.price.toFixed(2) }}</div>
      </button>
    </div>
  </Teleport>

  <InvoicePreviewModal
    :is-open="isPreviewOpen"
    :invoice="previewInvoice"
    preview-mode="a4"
    @close="isPreviewOpen = false"
  />
</template>
