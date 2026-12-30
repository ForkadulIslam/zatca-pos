<script setup lang="ts">
import {
  Plus,
  Trash2,
  Search,
  X,
  Save,
  Truck,
  PackagePlus,
  AlertTriangle,
  CheckCircle2,
  Pencil
} from 'lucide-vue-next'
import { useSupplierStore } from '~/stores/suppliers'
import { useProductStore } from '~/stores/products'
import { useAuthStore } from '~/stores/auth'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import { defaultPurchaseUnit, findPurchaseUnit, purchaseUnits, conversionHint, formatQuantity } from '~/utils/units'
import type { Product } from '~/types/product'
import type { Purchase } from '~/types/purchase'

definePageMeta({ layout: 'admin' })

const supplierStore = useSupplierStore()
const productStore = useProductStore()
const authStore = useAuthStore()
const tenancyStore = useTenancyStore()
const { t } = useLanguage()
const { post, get, put } = useApi()
const route = useRoute()
const router = useRouter()

onMounted(async () => {
  if (!supplierStore.isLoaded) await supplierStore.fetchSuppliers()
  if (!productStore.isLoaded) await productStore.fetchCatalog()
  if (!tenancyStore.isLoaded) await tenancyStore.fetchAll()
  await loadEditingPurchase()
})

// ---------- Edit mode ----------
const editingPurchaseId = ref<number | null>(null)
const editingPurchaseNumber = ref<string | null>(null)
const isLoadingPurchase = ref(false)

// ---------- Document ----------
const supplierId = ref<number | null>(null)
const supplierInvoiceNo = ref('')
const paidStatus = ref<'Paid' | 'Due'>('Paid')
const paymentMethod = ref<'cash' | 'card' | 'bank'>('cash')
const notes = ref('')

const selectedSupplier = computed(() =>
  supplierStore.suppliers.find(s => s.id === supplierId.value) ?? null
)

const supplierAddress = computed(() => {
  const s = selectedSupplier.value
  if (!s) return ''
  return [s.street, s.building, s.city_subdivision, s.city, s.postal, s.plot].filter(Boolean).join(', ')
})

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

// ---------- Lines ----------
interface PurchaseRow {
  id: number
  product: Product | null
  query: string
  showSuggestions: boolean
  unit_id: number | null
  quantity: number
  unit_cost: number
  discount: number
}

let rowSeq = 0
function emptyRow(): PurchaseRow {
  return {
    id: ++rowSeq,
    product: null,
    query: '',
    showSuggestions: false,
    unit_id: null,
    quantity: 1,
    unit_cost: 0,
    discount: 0
  }
}

const lines = ref<PurchaseRow[]>([emptyRow()])

function productFromLine(line: Purchase['items'][number]): Product {
  const fromStore = productStore.products.find(p => p.id === line.product_id)
  if (fromStore) return fromStore
  return {
    id: line.product_id,
    name_en: line.product_name_en,
    name_ar: line.product_name_ar,
    barcode: line.barcode,
    sku: line.sku,
    vat_rate: line.vat_rate,
    stock_quantity: 0,
    cost_price: line.base_unit_cost,
    unit: line.unit,
    base_unit_id: null,
    units: []
  } as unknown as Product
}

async function loadEditingPurchase() {
  const raw = route.query.edit
  const editId = Number(Array.isArray(raw) ? raw[0] : raw)
  if (!Number.isInteger(editId) || editId <= 0) return
  isLoadingPurchase.value = true
  submitError.value = ''
  try {
    const purchase = await get<Purchase>(`/purchases/${editId}`)
    if (purchase.zatca_status === 'VERIFIED') {
      submitError.value = t('purchaseEditBlockedVerified')
      return
    }
    if (purchase.has_returns) {
      submitError.value = t('purchaseEditBlockedReturned')
      return
    }
    editingPurchaseId.value = purchase.id
    editingPurchaseNumber.value = purchase.purchase_number
    supplierId.value = purchase.supplier_id
    supplierInvoiceNo.value = purchase.supplier_invoice_no ?? ''
        paidStatus.value = purchase.paid_status
    paymentMethod.value = purchase.payment_method
    notes.value = purchase.notes ?? ''
    selectedSalesmanId.value = purchase.salesman_id ?? null

    rowSeq = 0
    const mapped: PurchaseRow[] = purchase.items.map(line => {
      const product = productFromLine(line)
      return {
        id: ++rowSeq,
        product,
        query: product.name_en,
        showSuggestions: false,
        unit_id: line.unit_id,
        quantity: line.quantity,
        unit_cost: line.unit_cost,
        discount: line.discount_amount || 0
      }
    })
    lines.value = mapped.length ? mapped : [emptyRow()]
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isLoadingPurchase.value = false
  }
}

function cancelEdit() {
  editingPurchaseId.value = null
  editingPurchaseNumber.value = null
  submitError.value = ''
  successMessage.value = ''
  supplierId.value = null
  supplierInvoiceNo.value = ''
    paidStatus.value = 'Paid'
  paymentMethod.value = 'cash'
  notes.value = ''
  lines.value = [emptyRow()]
  if (authStore.isSalesman) selectedSalesmanId.value = authStore.user!.id
  else if (companySalesmen.value.length) selectedSalesmanId.value = companySalesmen.value[0].id
  else selectedSalesmanId.value = null
  void router.replace({ path: route.path, query: {} })
}

function addLine() {
  lines.value.unshift(emptyRow())
}

function removeLine(id: number) {
  if (lines.value.length <= 1) return
  lines.value = lines.value.filter(l => l.id !== id)
}

function productSuggestions(row: PurchaseRow): Product[] {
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

function selectProduct(row: PurchaseRow, product: Product) {
  row.product = product
  row.query = product.name_en
  row.showSuggestions = false
  const unit = defaultPurchaseUnit(product)
  row.unit_id = unit.unit_id
  row.unit_cost = unit.cost_price > 0 ? unit.cost_price : product.cost_price
  if (row.quantity <= 0) row.quantity = 1
  const idx = lines.value.findIndex(l => l.id === row.id)
  if (idx > 0) {
    lines.value.splice(idx, 1)
    lines.value.unshift(row)
  }
  activeRowId.value = null
}

function onUnitChange(row: PurchaseRow) {
  const unit = lineUnit(row)
  if (unit && unit.cost_price > 0) row.unit_cost = unit.cost_price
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

// ---------- Prices ----------
function lineUnit(row: PurchaseRow) {
  if (!row.product) return null
  return findPurchaseUnit(row.product, row.unit_id)
}

function lineNet(row: PurchaseRow): number {
  if (!row.product) return 0
  const gross = Math.max(0, (row.quantity || 0) * (row.unit_cost || 0))
  return Math.max(0, gross - (row.discount || 0))
}

function lineVat(row: PurchaseRow): number {
  if (!row.product) return 0
  return lineNet(row) * (row.product.vat_rate ?? 0.15)
}

function lineTotal(row: PurchaseRow): number {
  return lineNet(row) + lineVat(row)
}

const filledLines = computed(() => lines.value.filter(l => l.product))
const subtotal = computed(() => filledLines.value.reduce((sum, l) => sum + lineNet(l), 0))
const taxTotal = computed(() => filledLines.value.reduce((sum, l) => sum + lineVat(l), 0))
const discountTotal = computed(() => filledLines.value.reduce((sum, l) => sum + (l.discount || 0), 0))
const grandTotal = computed(() => subtotal.value + taxTotal.value)
const stockAdded = computed(() =>
  filledLines.value.reduce((sum, l) => {
    const unit = lineUnit(l)
    return sum + (l.quantity || 0) * (unit?.conversion_factor ?? 1)
  }, 0)
)

// ---------- Submit ----------
const isSubmitting = ref(false)
const submitError = ref('')
const successMessage = ref('')

function validate(): string {
  if (!supplierId.value) return t('supplierRequired')
  const salesmanId = authStore.isSalesman ? authStore.user!.id : selectedSalesmanId.value
  if (!salesmanId) return t('salesmanRequired')
  if (filledLines.value.length === 0) return t('requiredFields')
  for (const line of filledLines.value) {
    const unit = lineUnit(line)
    if (!line.quantity || line.quantity <= 0) return t('requiredFields')
    if (unit && !unit.allow_fraction && Math.abs(line.quantity - Math.round(line.quantity)) > 1e-6) {
      return `${t('wholeNumberOnly')} (${unit.unit_code})`
    }
    if (line.unit_cost < 0 || line.discount < 0) return t('requiredFields')
  }
  return ''
}

async function submitPurchase() {
  if (isSubmitting.value) return
  submitError.value = ''
  successMessage.value = ''
  const problem = validate()
  if (problem) {
    submitError.value = problem
    return
  }

  isSubmitting.value = true
    const payload = {
    supplier_id: supplierId.value,
    salesman_id: authStore.isSalesman ? authStore.user!.id : selectedSalesmanId.value,
    supplier_invoice_no: supplierInvoiceNo.value.trim() || null,
    paid_status: paidStatus.value,
    payment_method: paymentMethod.value,
    notes: notes.value.trim() || null,
    items: filledLines.value.map(l => ({
      product_id: l.product!.id,
      unit_id: l.unit_id ?? undefined,
      quantity: l.quantity,
      unit_cost: l.unit_cost,
      discount_amount: l.discount || 0
    }))
  }
  try {
    if (editingPurchaseId.value) {
      const result = await put<Purchase>(`/purchases/${editingPurchaseId.value}`, payload)
      successMessage.value = `${result.purchase_number} — ${t('purchaseUpdated')}`
      editingPurchaseId.value = null
      editingPurchaseNumber.value = null
            lines.value = [emptyRow()]
      supplierInvoiceNo.value = ''
      notes.value = ''
      paidStatus.value = 'Paid'
      paymentMethod.value = 'cash'
      if (authStore.isSalesman) selectedSalesmanId.value = authStore.user!.id
      else if (companySalesmen.value.length) selectedSalesmanId.value = companySalesmen.value[0].id
      void router.replace({ path: route.path, query: {} })
    } else {
      const result = await post<Purchase>('/purchases', payload)
      successMessage.value = `${result.purchase_number} — ${t('purchaseSaved')} (+${formatQuantity(stockAdded.value)} ${t('stockQty').toLowerCase()})`
            lines.value = [emptyRow()]
      supplierInvoiceNo.value = ''
      notes.value = ''
      paidStatus.value = 'Paid'
      if (authStore.isSalesman) selectedSalesmanId.value = authStore.user!.id
      else if (companySalesmen.value.length) selectedSalesmanId.value = companySalesmen.value[0].id
    }
    await productStore.fetchCatalog()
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
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
          <PackagePlus class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">
            {{ editingPurchaseId ? t('editPurchaseTitle') : t('newPurchaseTitle') }}
          </h2>
          <p class="text-[11px] text-slate-500">{{ t('purchaseHint') }}</p>
        </div>
      </div>
            <div class="flex items-center gap-2 flex-wrap">
        <select
          v-model.number="selectedSalesmanId"
          class="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
        >
          <option :value="null" disabled>{{ t('salesmanRequired') }}</option>
          <option v-for="s in companySalesmen" :key="s.id" :value="s.id">{{ s.code }} — {{ s.name }}</option>
        </select>
        <button
          v-if="editingPurchaseId"
          type="button"
          @click="cancelEdit"
          :disabled="isSubmitting"
          class="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-50"
        >
          {{ t('cancel') }}
        </button>
        <select
          v-model="paidStatus"
          class="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
        >
          <option value="Paid">{{ t('paid') }}</option>
          <option value="Due">{{ t('due') }}</option>
        </select>
        <select
          v-model="paymentMethod"
          class="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
        >
          <option value="cash">{{ t('cash') }}</option>
          <option value="card">{{ t('card') }}</option>
          <option value="bank">{{ t('bankTransfer') }}</option>
        </select>
        <button
          @click="submitPurchase"
          :disabled="isSubmitting"
          class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md flex items-center gap-2 disabled:opacity-50"
        >
          <Save class="w-4 h-4" />
          <span>{{ isSubmitting ? t('saving') : t('save') }}</span>
        </button>
      </div>
    </div>

    <div
      v-if="editingPurchaseNumber"
      class="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold"
    >
      <Pencil class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ t('editingPurchase') }} <span class="font-mono" dir="ltr">{{ editingPurchaseNumber }}</span></span>
    </div>
    <div v-if="submitError" class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
      <X class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ submitError }}</span>
    </div>
    <div v-if="successMessage" class="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
      <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ successMessage }}</span>
    </div>

    <!-- No suppliers yet -->
    <div
      v-if="supplierStore.isLoaded && supplierStore.suppliers.length === 0"
      class="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold"
    >
      <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>
        {{ t('noSuppliersYet') }}
        <NuxtLink to="/admin/suppliers?new=1" class="underline font-bold">{{ t('addSupplier') }}</NuxtLink>
      </span>
    </div>

    <!-- Supplier + document -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 space-y-2">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-2">
        <div class="md:col-span-5">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('supplierLabel') }} <span class="text-rose-600">*</span></label>
          <select
            v-model.number="supplierId"
            class="w-full h-9 px-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-lg text-xs font-medium focus:outline-none"
          >
            <option :value="null" disabled>{{ t('selectSupplier') }}</option>
            <option v-for="s in supplierStore.suppliers" :key="s.id" :value="s.id">
              {{ s.supplier_code }} — {{ s.name }}
            </option>
          </select>
        </div>
        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('supplierInvoiceNo') }}</label>
          <input
            v-model="supplierInvoiceNo"
            type="text"
            :placeholder="t('optional')"
            class="w-full h-9 px-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-lg text-xs focus:outline-none"
          />
        </div>
        <div class="md:col-span-4">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('notes') }}</label>
          <input
            v-model="notes"
            type="text"
            :placeholder="t('optional')"
            class="w-full h-9 px-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-lg text-xs focus:outline-none"
          />
        </div>

        <div class="md:col-span-2">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('codeLabel') }}</label>
          <input :value="selectedSupplier?.supplier_code ?? ''" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-4">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('supplierNameLabel') }}</label>
          <input :value="selectedSupplier?.name ?? ''" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px]" />
        </div>
        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('vatNumberLabel') }}</label>
          <input :value="selectedSupplier?.vat_number ?? ''" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('streetLabel') }}</label>
          <input :value="supplierAddress" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px]" />
        </div>
      </div>
    </div>

    <!-- Line items -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
        <h3 class="text-xs font-bold text-slate-700 uppercase tracking-wider">{{ t('purchaseLines') }}</h3>
        <button @click="addLine" class="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5">
          <Plus class="w-3.5 h-3.5" /> {{ t('addRow') }}
        </button>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[980px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-3 py-2.5">{{ t('itemCode') }}</th>
              <th class="text-start font-bold px-3 py-2.5">{{ t('productLabel') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('qty') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('unit') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('unitCost') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('discount') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('netExclVat') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('vatRate') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('total') }}</th>
              <th class="text-center font-bold px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="row in lines" :key="row.id">
              <td class="px-3 py-2 font-mono text-slate-600">{{ row.product?.sku || row.product?.barcode || '—' }}</td>
              <td class="px-3 py-2 relative min-w-[240px]">
                <input
                  v-model="row.query"
                  @focus="(e) => { row.showSuggestions = true; activeRowId = row.id; updateDropdownRect(e.target as HTMLElement) }"
                  @input="row.showSuggestions = true; if (row.product && row.query !== row.product.name_en) row.product = null; updateDropdownRect(($event.target as HTMLElement))"
                  @blur="setTimeout(() => { row.showSuggestions = false; if (activeRowId === row.id) activeRowId = null }, 150)"
                  type="text"
                  :placeholder="t('searchProducts')"
                  class="w-full h-9 px-3 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-lg text-xs focus:outline-none"
                />
                <p v-if="row.product" class="mt-1 text-[10px] text-slate-400 font-mono">
                  {{ t('stockQty') }}: {{ formatQuantity(row.product.stock_quantity) }}
                  <span v-if="lineUnit(row)">{{ conversionHint(lineUnit(row)!, row.product.base_unit?.code ?? row.product.unit) }}</span>
                </p>
              </td>
              <td class="px-3 py-2">
                <input
                  v-model.number="row.quantity"
                  type="number"
                  min="0.001"
                  :step="lineUnit(row)?.allow_fraction ? '0.001' : '1'"
                  class="w-20 h-9 px-2 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-emerald-500"
                />
              </td>
              <td class="px-3 py-2">
                <select
                  v-if="row.product"
                  v-model="row.unit_id"
                  @change="onUnitChange(row)"
                  class="w-24 h-9 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold focus:outline-none focus:border-emerald-500"
                >
                  <option v-for="u in purchaseUnits(row.product)" :key="u.unit_id ?? 'base'" :value="u.unit_id">
                    {{ u.unit_code }}
                  </option>
                </select>
                <span v-else class="text-slate-300">—</span>
              </td>
              <td class="px-3 py-2">
                <input
                  v-model.number="row.unit_cost"
                  type="number"
                  min="0"
                  step="0.01"
                  :disabled="!row.product"
                  class="w-24 h-9 px-2 text-end bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                />
              </td>
              <td class="px-3 py-2">
                <input
                  v-model.number="row.discount"
                  type="number"
                  min="0"
                  step="0.01"
                  :disabled="!row.product"
                  class="w-20 h-9 px-2 text-end bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                />
              </td>
              <td class="px-3 py-2 text-end font-mono text-slate-700">{{ lineNet(row).toFixed(2) }}</td>
              <td class="px-3 py-2 text-end font-mono text-rose-600">{{ lineVat(row).toFixed(2) }}</td>
              <td class="px-3 py-2 text-end font-mono font-bold text-slate-900">{{ lineTotal(row).toFixed(2) }}</td>
              <td class="px-3 py-2 text-center">
                <button @click="removeLine(row.id)" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50">
                  <Trash2 class="w-4 h-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Totals -->
      <div class="border-t border-slate-200 bg-slate-50 p-4">
        <div class="max-w-sm ms-auto space-y-1.5 text-xs">
          <div class="flex justify-between"><span class="text-slate-600">{{ t('subtotalExclTax') }}</span><span class="font-mono font-semibold">{{ subtotal.toFixed(2) }}</span></div>
          <div class="flex justify-between"><span class="text-slate-600">{{ t('discountTotal') }}</span><span class="font-mono text-rose-600">-{{ discountTotal.toFixed(2) }}</span></div>
          <div class="flex justify-between"><span class="text-slate-600">{{ t('vatRate') }}</span><span class="font-mono text-rose-600">{{ taxTotal.toFixed(2) }}</span></div>
          <div class="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold"><span>{{ t('grandTotal') }} ({{ t('sar') }})</span><span class="font-mono text-emerald-700">{{ grandTotal.toFixed(2) }}</span></div>
          <div class="flex justify-between pt-1.5 text-[11px] text-slate-500">
            <span class="inline-flex items-center gap-1"><Truck class="w-3.5 h-3.5" /> {{ t('stockWillIncrease') }}</span>
            <span class="font-mono font-bold text-slate-700">+{{ formatQuantity(stockAdded) }}</span>
          </div>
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
        class="w-full text-start px-3 py-2 hover:bg-emerald-50 border-b border-slate-100 last:border-0"
      >
        <div class="text-xs font-bold text-slate-800">{{ p.name_en }}</div>
        <div class="text-[10px] text-slate-400 font-mono">
          {{ p.sku }} · {{ t('stockQty') }} {{ formatQuantity(p.stock_quantity) }} {{ p.base_unit?.code ?? p.unit }}
        </div>
      </button>
    </div>
  </Teleport>
</template>
