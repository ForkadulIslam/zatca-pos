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
import { useProductStore } from '~/stores/products'
import PurchaseReturnPreviewModal from '~/components/PurchaseReturnPreviewModal.vue'
import { useLanguage } from '~/composables/useLanguage'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import { fromCents, toCents } from '~/utils/money'
import type {
  Purchase,
  PurchaseReturn,
  ReturnablePurchase
} from '~/types/purchase'

definePageMeta({ layout: 'admin' })

const { t, isRtl } = useLanguage()
const productStore = useProductStore()
const { post, get } = useApi()
const route = useRoute()
const router = useRouter()

interface ReturnRow {
  original_detail_id: number
  line_number: number
  product_name_en: string
  product_name_ar: string
  sku: string
  barcode: string
  unit: string
  conversion_factor: number
  allow_fraction: boolean
  purchased_quantity: number
  already_returned: number
  remaining_quantity: number
  base_remaining_quantity: number
  return_quantity: number
  unit_cost: number
  vat_rate: number
  discount_amount: number
  net_amount: number
  tax_amount: number
  line_total: number
  already_refunded_net: number
  already_refunded_tax: number
  already_refunded_gross: number
}

const candidatePurchases = ref<Purchase[]>([])
const isLoadingList = ref(false)
const isLoadingPurchase = ref(false)
const selectedPurchase = ref<Purchase | null>(null)
const rows = ref<ReturnRow[]>([])
const purchaseQuery = ref('')
const showSuggestions = ref(false)
const searchContainerRef = ref<HTMLElement | null>(null)
const returnReason = ref('')
const isSubmitting = ref(false)
const submitError = ref('')
const successMessage = ref('')
const previewReturn = ref<PurchaseReturn | null>(null)
const isPreviewOpen = ref(false)

const toMilli = (qty: number): number => Math.round((Number.isFinite(qty) ? qty : 0) * 1000)

const purchaseSuggestions = computed(() => {
  const q = purchaseQuery.value.trim().toLowerCase()
  const pool = candidatePurchases.value
  if (!q) return pool.slice(0, 10)
  return pool
    .filter(p =>
      p.purchase_number.toLowerCase().includes(q) ||
      p.supplier_name.toLowerCase().includes(q) ||
      p.supplier_code.toLowerCase().includes(q) ||
      (p.supplier_invoice_no ?? '').toLowerCase().includes(q)
    )
    .slice(0, 12)
})

const hasAnyReturnable = computed(() => rows.value.some(r => r.remaining_quantity > 0))

const productName = (row: ReturnRow): string =>
  isRtl.value ? row.product_name_ar : row.product_name_en

async function loadPurchases() {
  isLoadingList.value = true
  try {
    candidatePurchases.value = await get<Purchase[]>('/purchases')
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isLoadingList.value = false
  }
}

async function selectPurchaseById(purchaseId: number) {
  isLoadingPurchase.value = true
  submitError.value = ''
  showSuggestions.value = false
  try {
    const data = await get<ReturnablePurchase>(`/purchases/${purchaseId}/returnable`)
    selectedPurchase.value = data.purchase
    purchaseQuery.value = data.purchase.purchase_number
    rows.value = data.lines.map(line => ({
      original_detail_id: line.original_detail_id,
      line_number: line.line_number,
      product_name_en: line.product_name_en,
      product_name_ar: line.product_name_ar,
      sku: line.sku,
      barcode: line.barcode,
      unit: line.unit,
      conversion_factor: line.conversion_factor,
      allow_fraction: line.allow_fraction,
      purchased_quantity: line.purchased_quantity,
      already_returned: line.already_returned,
      remaining_quantity: line.remaining_quantity,
      base_remaining_quantity: line.base_remaining_quantity,
      // Start at 0 so a full return is never submitted by accident.
      return_quantity: 0,
      unit_cost: line.unit_cost,
      vat_rate: line.vat_rate,
      discount_amount: line.discount_amount,
      net_amount: line.net_amount,
      tax_amount: line.tax_amount,
      line_total: line.line_total,
      already_refunded_net: line.already_refunded_net,
      already_refunded_tax: line.already_refunded_tax,
      already_refunded_gross: line.already_refunded_gross
    }))
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isLoadingPurchase.value = false
  }
}

function selectPurchase(purchase: Purchase) {
  void selectPurchaseById(purchase.id)
}

function clearPurchase() {
  selectedPurchase.value = null
  purchaseQuery.value = ''
  rows.value = []
  returnReason.value = ''
  submitError.value = ''
  if (route.query.purchaseId) {
    void router.replace({ path: route.path, query: {} })
  }
}

function clampReturn(row: ReturnRow) {
  const raw = Number(row.return_quantity)
  if (!Number.isFinite(raw) || raw < 0) {
    row.return_quantity = 0
    return
  }
  const normalized = row.allow_fraction ? Math.round(raw * 1000) / 1000 : Math.floor(raw)
  row.return_quantity = Math.min(normalized, Math.round(row.remaining_quantity * 1000) / 1000)
}

function setAllReturnZero() {
  for (const row of rows.value) {
    row.return_quantity = 0
  }
}

function setAllReturnMax() {
  for (const row of rows.value) {
    row.return_quantity = Math.round(row.remaining_quantity * 1000) / 1000
  }
}

/** Mirrors `PurchasesService.createReturn()` cents calculation. */
function lineRefund(row: ReturnRow): {
  netCents: number
  taxCents: number
  grossCents: number
} {
  const factor = row.conversion_factor > 0 ? row.conversion_factor : 1
  const purchasedBaseMilli = Math.round(toMilli(row.purchased_quantity) * factor)
  const remainingBaseMilli = Math.round(toMilli(row.base_remaining_quantity))
  const returnBaseMilli = Math.round(toMilli(row.return_quantity) * factor)

  if (returnBaseMilli <= 0 || purchasedBaseMilli <= 0) {
    return { netCents: 0, taxCents: 0, grossCents: 0 }
  }

  const origNetCents = toCents(row.net_amount)
  const origTaxCents = toCents(row.tax_amount)

  let netCents: number
  let taxCents: number
  if (returnBaseMilli >= remainingBaseMilli) {
    // Full remaining line settles the exact remaining cents.
    netCents = Math.max(0, origNetCents - toCents(row.already_refunded_net))
    taxCents = Math.max(0, origTaxCents - toCents(row.already_refunded_tax))
  } else {
    netCents = Math.round((origNetCents * returnBaseMilli) / purchasedBaseMilli)
    taxCents = Math.round((origTaxCents * returnBaseMilli) / purchasedBaseMilli)
  }

  return { netCents, taxCents, grossCents: netCents + taxCents }
}

const refundTotals = computed(() => {
  let netCents = 0
  let taxCents = 0
  let grossCents = 0
  for (const row of rows.value) {
    const calc = lineRefund(row)
    netCents += calc.netCents
    taxCents += calc.taxCents
    grossCents += calc.grossCents
  }
  return {
    net: fromCents(netCents),
    tax: fromCents(taxCents),
    gross: fromCents(grossCents)
  }
})

async function submitReturn() {
  if (isSubmitting.value) return
  submitError.value = ''
  successMessage.value = ''

  if (!selectedPurchase.value) {
    submitError.value = t('requiredFields')
    return
  }

  const validRows = rows.value.filter(row => row.return_quantity > 0)
  if (validRows.length === 0) {
    submitError.value = t('selectReturnItemsError')
    return
  }

  for (const row of validRows) {
    if (row.return_quantity > row.remaining_quantity + 1e-6) {
      submitError.value = `${t('returnExceedsRemaining')} (${productName(row)})`
      return
    }
  }

  isSubmitting.value = true
  try {
    const created = await post<PurchaseReturn>('/purchases/returns', {
      original_purchase_id: selectedPurchase.value.id,
      return_reason: returnReason.value.trim() || undefined,
      items: validRows.map(row => ({
        original_detail_id: row.original_detail_id,
        return_quantity: row.return_quantity
      }))
    })

    successMessage.value = `${created.return_number} — ${t('originalPurchaseLabel')}: ${created.purchase_number}`
    previewReturn.value = created
    isPreviewOpen.value = true
    returnReason.value = ''
    await Promise.all([
      loadPurchases(),
      productStore.fetchCatalog(),
      selectPurchaseById(selectedPurchase.value.id)
    ])
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}

function handleClickOutside(event: MouseEvent) {
  if (
    showSuggestions.value &&
    searchContainerRef.value &&
    !searchContainerRef.value.contains(event.target as Node)
  ) {
    showSuggestions.value = false
  }
}

onMounted(async () => {
  document.addEventListener('mousedown', handleClickOutside)
  await loadPurchases()
  const rawId = route.query.purchaseId
  const prefillId = Number(Array.isArray(rawId) ? rawId[0] : rawId)
  if (Number.isInteger(prefillId) && prefillId > 0) {
    await selectPurchaseById(prefillId)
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
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('purchaseReturnTitle') }}</h2>
          <p class="text-[11px] text-slate-500">
            {{ selectedPurchase ? `${t('originalPurchaseLabel')}: ${selectedPurchase.purchase_number}` : t('purchaseReturnSearchPlaceholder') }}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 flex-wrap w-full sm:w-auto">
        <NuxtLink
          to="/admin/purchase-returns"
          class="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5"
          :title="t('purchaseReturnListTitle')"
        >
          <ListOrdered class="w-4 h-4" />
          <span class="hidden sm:inline">{{ t('purchaseReturnListMenu') }}</span>
        </NuxtLink>

        <button
          @click="submitReturn"
          :disabled="isSubmitting || isLoadingPurchase || !selectedPurchase || !hasAnyReturnable || refundTotals.gross <= 0"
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

    <!-- Purchase search + supplier details -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 space-y-2">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-2">
        <div ref="searchContainerRef" class="md:col-span-5 relative">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">
            {{ t('purchaseNumberLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <Search class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              v-model="purchaseQuery"
              @focus="showSuggestions = true"
              @input="showSuggestions = true"
              type="text"
              :placeholder="t('purchaseReturnSearchPlaceholder')"
              class="w-full h-9 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-rose-500 rounded-lg text-xs font-medium focus:outline-none"
            />
            <button
              v-if="purchaseQuery"
              type="button"
              @click="clearPurchase"
              class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X class="w-3 h-3" />
            </button>
          </div>
          <div
            v-if="showSuggestions && purchaseSuggestions.length"
            class="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto"
          >
            <button
              v-for="purchase in purchaseSuggestions"
              :key="purchase.id"
              type="button"
              @click="selectPurchase(purchase)"
              class="w-full text-start px-3 py-2 hover:bg-rose-50/70 border-b border-slate-100 last:border-0 flex items-center justify-between gap-2"
            >
              <div class="min-w-0">
                <div class="text-xs font-bold text-slate-800 font-mono" dir="ltr">{{ purchase.purchase_number }}</div>
                <div class="text-[10px] text-slate-400 truncate">{{ purchase.supplier_name }}</div>
              </div>
              <div class="text-end shrink-0">
                <span class="text-xs font-bold font-mono text-slate-700">{{ purchase.grand_total.toFixed(2) }}</span>
              </div>
            </button>
            <div v-if="isLoadingList" class="px-3 py-2 text-[11px] text-slate-400">{{ t('loadingCatalog') }}</div>
          </div>
        </div>

        <div class="md:col-span-4">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('purchaseReturnReasonLabel') }}</label>
          <input
            v-model="returnReason"
            type="text"
            maxlength="255"
            :placeholder="t('purchaseReturnReasonPlaceholder')"
            class="w-full h-9 px-3 bg-slate-50 border border-slate-200 focus:bg-white focus:border-rose-500 rounded-lg text-xs font-medium focus:outline-none"
          />
        </div>

        <div class="md:col-span-3">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('codeLabel') }}</label>
          <input :value="selectedPurchase?.supplier_code ?? ''" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>

        <div class="md:col-span-4">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('supplierNameLabel') }}</label>
          <input :value="selectedPurchase?.supplier_name ?? ''" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px]" />
        </div>
        <div class="md:col-span-4">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('vatNumberLabel') }}</label>
          <input :value="selectedPurchase?.supplier_vat_number ?? ''" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
        <div class="md:col-span-4">
          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">{{ t('purchaseDateLabel') }}</label>
          <input :value="selectedPurchase ? new Date(selectedPurchase.created_at).toLocaleString() : ''" readonly class="w-full h-9 px-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono" />
        </div>
      </div>
    </div>

    <!-- Returnable lines -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50 flex-wrap">
        <h3 class="text-xs font-bold text-slate-700 uppercase tracking-wider">{{ t('purchaseLines') }}</h3>
        <div v-if="selectedPurchase && hasAnyReturnable" class="flex items-center gap-2">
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

      <div v-if="isLoadingPurchase" class="p-6 text-center text-xs font-bold text-slate-400">
        {{ t('loadingCatalog') }}
      </div>

      <div v-else-if="selectedPurchase && !hasAnyReturnable" class="p-6 text-center text-xs font-bold text-amber-700 bg-amber-50/70">
        {{ t('noReturnablePurchaseItems') }}
      </div>

      <!-- Mobile cards -->
      <div v-if="!isLoadingPurchase && rows.length > 0" class="md:hidden divide-y divide-slate-100">
        <div v-for="row in rows" :key="`m-${row.original_detail_id}`" class="p-3 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-xs font-bold text-slate-800">{{ productName(row) }}</p>
              <p class="text-[10px] font-mono text-slate-400">{{ row.sku || row.barcode || '—' }}</p>
            </div>
            <span class="shrink-0 inline-flex px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold font-mono">{{ row.unit }}</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <p class="text-slate-500">{{ t('purchasedQtyLabel') }}</p>
              <p class="font-mono font-bold text-slate-700">{{ row.purchased_quantity }}</p>
            </div>
            <div>
              <p class="text-slate-500">{{ t('returnedQtyLabel') }}</p>
              <p class="font-mono font-bold text-slate-700">{{ row.already_returned }}</p>
            </div>
            <div>
              <p class="text-slate-500">{{ t('remainingQtyLabel') }}</p>
              <p class="font-mono font-bold text-emerald-700">{{ row.remaining_quantity }}</p>
            </div>
          </div>
          <div class="flex items-center justify-between gap-2">
            <label class="text-[11px] font-bold text-slate-600">{{ t('returnQtyLabel') }}</label>
            <input
              v-model.number="row.return_quantity"
              @input="clampReturn(row)"
              type="number"
              min="0"
              :max="row.remaining_quantity"
              :step="row.allow_fraction ? '0.001' : '1'"
              :disabled="row.remaining_quantity <= 0"
              class="w-24 h-9 px-2 text-center bg-slate-50 border border-slate-200 focus:bg-white focus:border-rose-500 rounded-lg text-xs font-mono font-bold focus:outline-none disabled:opacity-50"
            />
          </div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-slate-500">{{ t('refundTotalLabel') }}</span>
            <span class="font-mono font-black text-rose-700">{{ (lineRefund(row).grossCents / 100).toFixed(2) }}</span>
          </div>
        </div>
      </div>

      <!-- Desktop table -->
      <div v-if="!isLoadingPurchase && rows.length > 0" class="hidden md:block overflow-x-auto">
        <table class="w-full min-w-[1000px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-3 py-2.5">{{ t('productLabel') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('unit') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('purchasedQtyLabel') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('returnedQtyLabel') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('remainingQtyLabel') }}</th>
              <th class="text-center font-bold px-3 py-2.5">{{ t('returnQtyLabel') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('unitCost') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('refundNetLabel') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('refundVatLabel') }}</th>
              <th class="text-end font-bold px-3 py-2.5">{{ t('refundTotalLabel') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="row in rows" :key="row.original_detail_id" class="hover:bg-rose-50/30">
              <td class="px-3 py-2.5">
                <div class="font-bold text-slate-800">{{ productName(row) }}</div>
                <div class="text-[10px] text-slate-400 font-mono">{{ row.sku || row.barcode || '—' }}</div>
              </td>
              <td class="px-3 py-2.5 text-center">
                <span class="inline-flex px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold font-mono">{{ row.unit }}</span>
              </td>
              <td class="px-3 py-2.5 text-end font-mono text-slate-700 tabular-nums">{{ row.purchased_quantity }}</td>
              <td class="px-3 py-2.5 text-end font-mono text-slate-500 tabular-nums">{{ row.already_returned }}</td>
              <td class="px-3 py-2.5 text-end font-mono font-bold text-emerald-700 tabular-nums">{{ row.remaining_quantity }}</td>
              <td class="px-3 py-2.5 text-center">
                <input
                  v-model.number="row.return_quantity"
                  @input="clampReturn(row)"
                  type="number"
                  min="0"
                  :max="row.remaining_quantity"
                  :step="row.allow_fraction ? '0.001' : '1'"
                  :disabled="row.remaining_quantity <= 0"
                  class="w-24 h-9 px-2 text-center bg-slate-50 border border-slate-200 focus:bg-white focus:border-rose-500 rounded-lg text-xs font-mono font-bold focus:outline-none disabled:opacity-50"
                />
              </td>
              <td class="px-3 py-2.5 text-end font-mono text-slate-600 tabular-nums">{{ row.unit_cost.toFixed(2) }}</td>
              <td class="px-3 py-2.5 text-end font-mono text-slate-700 tabular-nums">{{ (lineRefund(row).netCents / 100).toFixed(2) }}</td>
              <td class="px-3 py-2.5 text-end font-mono text-slate-600 tabular-nums">{{ (lineRefund(row).taxCents / 100).toFixed(2) }}</td>
              <td class="px-3 py-2.5 text-end font-mono font-black text-rose-700 tabular-nums">{{ (lineRefund(row).grossCents / 100).toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Empty state before a purchase is selected -->
      <div v-if="!isLoadingPurchase && !selectedPurchase" class="py-12 flex flex-col items-center text-center px-4">
        <div class="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <RotateCcw class="w-7 h-7 stroke-1 text-slate-300" />
        </div>
        <p class="text-xs font-bold text-slate-500">{{ t('purchaseReturnSearchPlaceholder') }}</p>
      </div>

      <!-- Totals -->
      <div v-if="selectedPurchase && rows.length > 0" class="border-t border-slate-200 bg-slate-50 p-4">
        <div class="max-w-sm ms-auto space-y-1.5 text-xs">
          <div class="flex justify-between">
            <span class="text-slate-600">{{ t('refundNetLabel') }}</span>
            <span class="font-mono font-semibold text-slate-800">{{ refundTotals.net.toFixed(2) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-600">{{ t('refundVatLabel') }}</span>
            <span class="font-mono font-semibold text-slate-800">{{ refundTotals.tax.toFixed(2) }}</span>
          </div>
          <div class="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold">
            <span>{{ t('refundTotalLabel') }} ({{ t('sar') }})</span>
            <span class="font-mono font-black text-rose-700">{{ refundTotals.gross.toFixed(2) }}</span>
          </div>
        </div>
      </div>
    </div>

    <PurchaseReturnPreviewModal
      :is-open="isPreviewOpen"
      :purchase-return="previewReturn"
      preview-mode="a4"
      @close="isPreviewOpen = false"
    />
  </div>
</template>
