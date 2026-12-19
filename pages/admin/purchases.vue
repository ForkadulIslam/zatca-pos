<script setup lang="ts">
import {
  Search,
  X,
  RefreshCw,
  AlertTriangle,
  ShoppingBag,
  Plus,
  SquarePen,
  RotateCcw,
  FilterX,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Printer,
  EllipsisVertical
} from 'lucide-vue-next'
import PurchasePreviewModal from '~/components/PurchasePreviewModal.vue'
import { useLanguage } from '~/composables/useLanguage'
import type { ZatcaPurchaseVerifyResult } from '~/composables/useZatcaVerify'
import type { Purchase } from '~/types/purchase'

definePageMeta({ layout: 'admin' })

const { t } = useLanguage()
const { get } = useApi()
const { verifyPurchase } = useZatcaVerify()

const purchases = ref<Purchase[]>([])
const isLoading = ref(false)
const errorMsg = ref('')
const zatcaError = ref('')
const zatcaBusyId = ref<number | null>(null)
const previewPurchase = ref<Purchase | null>(null)
const isPreviewOpen = ref(false)
const menuPurchase = ref<Purchase | null>(null)
const menuStyle = ref<{ top: string; left: string; width: string }>({ top: '0px', left: '0px', width: '180px' })

const filterText = ref('')
const filterFrom = ref('')
const filterTo = ref('')
const filterSupplier = ref('')
const filterPaid = ref('')
const filterPayment = ref('')

async function loadPurchases() {
  isLoading.value = true
  errorMsg.value = ''
  try {
    purchases.value = await get<Purchase[]>('/purchases')
  } catch (error) {
    errorMsg.value = apiErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadPurchases()
  window.addEventListener('keydown', onMenuKeydown)
  window.addEventListener('resize', closeMenu)
  window.addEventListener('scroll', closeMenu, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onMenuKeydown)
  window.removeEventListener('resize', closeMenu)
  window.removeEventListener('scroll', closeMenu, true)
})

function todayIso(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
}

const isToday = computed(
  () => filterFrom.value === todayIso() && filterTo.value === todayIso()
)

const hasActiveFilters = computed(() =>
  Boolean(
    filterText.value.trim() ||
    filterFrom.value ||
    filterTo.value ||
    filterSupplier.value ||
    filterPaid.value ||
    filterPayment.value
  )
)

function setToday() {
  filterFrom.value = todayIso()
  filterTo.value = todayIso()
}

function clearFilters() {
  filterText.value = ''
  filterFrom.value = ''
  filterTo.value = ''
  filterSupplier.value = ''
  filterPaid.value = ''
  filterPayment.value = ''
}

function localDay(iso: string): string {
  const date = new Date(iso)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')
}

const supplierOptions = computed(() => {
  const seen = new Map<number, { id: number; code: string; name: string }>()
  for (const purchase of purchases.value) {
    if (!seen.has(purchase.supplier_id)) {
      seen.set(purchase.supplier_id, {
        id: purchase.supplier_id,
        code: purchase.supplier_code,
        name: purchase.supplier_name
      })
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
})

const filtered = computed(() => {
  const q = filterText.value.trim().toLowerCase()
  return purchases.value.filter((purchase) => {
    if (q) {
      const haystack = [
        purchase.purchase_number,
        purchase.supplier_code,
        purchase.supplier_name,
        purchase.supplier_invoice_no ?? '',
        purchase.supplier_vat_number ?? '',
        purchase.notes ?? ''
      ].join(' ').toLowerCase()
      if (!haystack.includes(q)) return false
    }

    const day = localDay(purchase.created_at)
    if (filterFrom.value && day < filterFrom.value) return false
    if (filterTo.value && day > filterTo.value) return false
    if (filterSupplier.value && String(purchase.supplier_id) !== filterSupplier.value) return false
    if (filterPaid.value && purchase.paid_status !== filterPaid.value) return false
    if (filterPayment.value && purchase.payment_method !== filterPayment.value) return false

    return true
  })
})

const totals = computed(() => ({
  count: filtered.value.length,
  subtotal: filtered.value.reduce((sum, purchase) => sum + purchase.subtotal, 0),
  tax: filtered.value.reduce((sum, purchase) => sum + purchase.tax_amount, 0),
  discount: filtered.value.reduce((sum, purchase) => sum + purchase.discount_amount, 0),
  grandTotal: filtered.value.reduce((sum, purchase) => sum + purchase.grand_total, 0)
}))

function formatDate(value: string): string {
  return new Date(value).toLocaleString()
}

function paymentLabel(purchase: Purchase): string {
  return purchase.payment_method === 'bank' ? t('bankTransfer') : t(purchase.payment_method)
}

function openPreview(purchase: Purchase) {
  previewPurchase.value = purchase
  isPreviewOpen.value = true
}

function editPurchase(purchase: Purchase) {
  navigateTo({ path: '/admin/purchase', query: { edit: String(purchase.id) } })
}

function returnPurchase(purchase: Purchase) {
  navigateTo({ path: '/admin/purchase-return', query: { purchaseId: String(purchase.id) } })
}

function closeMenu() {
  menuPurchase.value = null
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

/** Opens the row options menu next to the three-dot button. */
function toggleMenu(purchase: Purchase, event: MouseEvent) {
  if (menuPurchase.value?.id === purchase.id) {
    closeMenu()
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const width = 180
  const notVerified = purchase.zatca_status !== 'VERIFIED'
  const canEdit = notVerified && !purchase.has_returns
  const count = 1 + (notVerified ? 2 : 0) + (canEdit ? 1 : 0)
  const height = 12 + count * 34 + (count - 1) * 2
  let left = rect.right - width
  if (left < 8) left = 8
  if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
  let top = rect.bottom + 4
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 4)
  menuStyle.value = { top: `${top}px`, left: `${left}px`, width: `${width}px` }
  menuPurchase.value = purchase
}

function runMenuAction(action: 'preview' | 'verify' | 'edit' | 'return') {
  const purchase = menuPurchase.value
  closeMenu()
  if (!purchase) return
  if (action === 'preview') openPreview(purchase)
  else if (action === 'verify') void verifyOne(purchase)
  else if (action === 'edit') editPurchase(purchase)
  else returnPurchase(purchase)
}

/** Copies the ZATCA answer onto the row, so the badge updates at once. */
function applyZatca(target: Purchase, result: ZatcaPurchaseVerifyResult) {
  target.zatca_status = result.status
  target.zatca_verified_at = result.verified_at
  target.zatca_invoice_hash = result.invoice_hash
  target.zatca_message = result.message
}

/** Sends one purchase to ZATCA. */
async function verifyOne(purchase: Purchase) {
  zatcaError.value = ''
  if (zatcaBusyId.value !== null) return
  zatcaBusyId.value = purchase.id
  try {
    const result = await verifyPurchase(purchase.id)
    applyZatca(purchase, result)
  } catch (error) {
    zatcaError.value = apiErrorMessage(error)
  } finally {
    zatcaBusyId.value = null
  }
}
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 space-y-3">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <ShoppingBag class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('purchaseListTitle') }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ filtered.length }} / {{ purchases.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="loadPurchases"
            :disabled="isLoading"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('refresh')"
          >
            <RefreshCw class="w-4 h-4" :class="isLoading ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">{{ t('refresh') }}</span>
          </button>
          <NuxtLink
            to="/admin/purchase"
            class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 transition-all flex items-center gap-2"
          >
            <Plus class="w-4 h-4" />
            <span>{{ t('newPurchaseMenu') }}</span>
          </NuxtLink>
        </div>
      </div>

      <!-- Filters -->
      <div class="grid grid-cols-2 md:grid-cols-12 gap-2">
        <div class="col-span-2 md:col-span-4 relative">
          <Search class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <input
            v-model="filterText"
            type="text"
            :placeholder="t('searchPurchases')"
            class="w-full h-10 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-medium focus:outline-none"
          />
          <button
            v-if="filterText"
            type="button"
            @click="filterText = ''"
            class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <div class="md:col-span-2">
          <input
            v-model="filterFrom"
            type="date"
            :title="t('filterFromDate')"
            class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div class="md:col-span-2">
          <input
            v-model="filterTo"
            type="date"
            :title="t('filterToDate')"
            class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <select
          v-model="filterSupplier"
          class="md:col-span-2 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
        >
          <option value="">{{ t('supplierLabel') }} — {{ t('all') }}</option>
          <option v-for="s in supplierOptions" :key="s.id" :value="String(s.id)">{{ s.code }} — {{ s.name }}</option>
        </select>

        <select
          v-model="filterPaid"
          :title="t('paid')"
          class="md:col-span-1 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
        >
          <option value="">{{ t('all') }}</option>
          <option value="Paid">{{ t('paid') }}</option>
          <option value="Due">{{ t('due') }}</option>
        </select>

        <select
          v-model="filterPayment"
          :title="t('paymentMethod')"
          class="md:col-span-1 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
        >
          <option value="">{{ t('all') }}</option>
          <option value="cash">{{ t('cash') }}</option>
          <option value="card">{{ t('card') }}</option>
          <option value="bank">{{ t('bankTransfer') }}</option>
        </select>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          @click="setToday"
          class="h-8 px-2.5 rounded-lg border text-[11px] font-bold transition-colors"
          :class="isToday ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'"
        >
          {{ t('today') }}
        </button>
        <button
          @click="filterFrom = ''; filterTo = ''"
          class="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50"
        >
          {{ t('allDates') }}
        </button>
        <button
          @click="clearFilters"
          class="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50 inline-flex items-center gap-1"
        >
          <FilterX class="w-3 h-3" />
          <span>{{ t('clearFilters') }}</span>
        </button>
      </div>
    </div>

    <!-- Alerts -->
    <div
      v-if="errorMsg"
      class="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
    >
      <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
      <div>
        <p>{{ t('catalogLoadError') }}</p>
        <p class="text-[10px] font-mono mt-0.5 opacity-80">{{ errorMsg }}</p>
      </div>
    </div>

    <div
      v-if="zatcaError"
      class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
    >
      <ShieldAlert class="w-4 h-4 shrink-0 mt-0.5" />
      <p class="break-words">{{ zatcaError }}</p>
    </div>

    <!-- Summary cards -->
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-3">
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('totalInvoices') }}</p>
        <p class="text-xl font-black text-slate-900 font-mono tabular-nums mt-1">{{ totals.count }}</p>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('subtotalExclTax') }}</p>
        <p class="text-xl font-black text-slate-900 font-mono tabular-nums mt-1">{{ totals.subtotal.toFixed(2) }}</p>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('vatRate') }}</p>
        <p class="text-xl font-black text-slate-900 font-mono tabular-nums mt-1">{{ totals.tax.toFixed(2) }}</p>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('discountTotal') }}</p>
        <p class="text-xl font-black text-rose-600 font-mono tabular-nums mt-1">{{ totals.discount.toFixed(2) }}</p>
      </div>
      <div class="col-span-2 lg:col-span-1 bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl shadow-md shadow-emerald-600/25 p-3 text-white">
        <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-100">{{ t('grandTotal') }}</p>
        <p class="text-xl font-black font-mono tabular-nums mt-1">
          {{ totals.grandTotal.toFixed(2) }}
          <span class="text-[11px] font-bold">{{ t('sar') }}</span>
        </p>
      </div>
    </div>

    <!-- Table -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="hidden lg:block overflow-x-auto">
        <table class="w-full min-w-[1180px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('purchaseNumberLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('purchaseDateLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('supplierLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('supplierInvoiceNo') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('purchaseStatusLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('paymentMethod') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('subtotalExclTax') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('vatRate') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('discountTotal') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('grandTotal') }}</th>
              <th class="text-end font-bold px-4 py-3">ZATCA</th>
              <th class="text-end font-bold px-4 py-3">{{ t('actionsLabel') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="purchase in filtered" :key="purchase.id" class="hover:bg-emerald-50/40 transition-colors">
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold font-mono text-[10px]" dir="ltr">
                  {{ purchase.purchase_number }}
                </span>
              </td>
              <td class="px-4 py-3 text-slate-600 font-semibold font-mono tabular-nums">{{ formatDate(purchase.created_at) }}</td>
              <td class="px-4 py-3">
                <div class="font-bold text-slate-800 leading-tight">{{ purchase.supplier_name }}</div>
                <div class="text-[10px] text-slate-400 font-mono mt-0.5" dir="ltr">{{ purchase.supplier_code }}</div>
              </td>
              <td class="px-4 py-3 font-mono text-slate-600" dir="ltr">{{ purchase.supplier_invoice_no || '—' }}</td>
              <td class="px-4 py-3">
                <span
                  class="inline-flex px-2 py-1 rounded-lg border font-bold text-[10px]"
                  :class="purchase.paid_status === 'Paid'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'"
                >
                  {{ purchase.paid_status === 'Paid' ? t('paid') : t('due') }}
                </span>
              </td>
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]">
                  {{ paymentLabel(purchase) }}
                </span>
              </td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ purchase.subtotal.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ purchase.tax_amount.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-rose-600 font-mono tabular-nums">{{ purchase.discount_amount.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-slate-900 font-black font-mono tabular-nums">{{ purchase.grand_total.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end">
                <PosPurchaseZatcaBadge :purchase="purchase" />
              </td>
              <td class="px-4 py-3 text-end">
                <button
                  type="button"
                  @click.stop="toggleMenu(purchase, $event)"
                  class="h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center justify-center align-middle"
                  :title="t('actionsLabel')"
                  aria-haspopup="menu"
                  :aria-expanded="menuPurchase?.id === purchase.id"
                >
                  <EllipsisVertical class="w-4 h-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile card list -->
      <div class="lg:hidden divide-y divide-slate-100">
        <div v-for="purchase in filtered" :key="purchase.id" class="p-4 space-y-2 active:bg-emerald-50/40 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-slate-800 text-sm leading-tight font-mono" dir="ltr">{{ purchase.purchase_number }}</p>
              <p class="text-[11px] text-slate-400 font-mono mt-0.5">{{ formatDate(purchase.created_at) }}</p>
            </div>
            <p class="shrink-0 font-black text-slate-900 font-mono tabular-nums">
              {{ purchase.grand_total.toFixed(2) }}
              <span class="text-[10px] font-bold text-slate-400">{{ t('sar') }}</span>
            </p>
          </div>
          <p class="text-xs font-bold text-slate-700">{{ purchase.supplier_name }}</p>
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
              <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-mono" dir="ltr">{{ purchase.supplier_code }}</span>
              <span
                class="inline-flex px-2 py-1 rounded-lg border"
                :class="purchase.paid_status === 'Paid'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'"
              >
                {{ purchase.paid_status === 'Paid' ? t('paid') : t('due') }}
              </span>
              <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600">
                {{ paymentLabel(purchase) }}
              </span>
              <PosPurchaseZatcaBadge :purchase="purchase" />
            </div>
            <button
              type="button"
              @click.stop="toggleMenu(purchase, $event)"
              class="h-8 w-8 shrink-0 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center justify-center"
              :title="t('actionsLabel')"
              aria-haspopup="menu"
              :aria-expanded="menuPurchase?.id === purchase.id"
            >
              <EllipsisVertical class="w-4 h-4" />
            </button>
          </div>
          <span v-if="purchase.supplier_invoice_no" class="block text-[10px] text-slate-400 font-mono" dir="ltr">
            {{ purchase.supplier_invoice_no }}
          </span>
        </div>
      </div>

      <div v-if="filtered.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <ShoppingBag class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">
          {{ isLoading ? t('loadingCatalog') : (hasActiveFilters ? t('noPurchaseResults') : t('emptyPurchases')) }}
        </p>
        <p v-if="!isLoading && !hasActiveFilters" class="text-xs text-slate-400 mt-1">{{ t('emptyPurchasesDesc') }}</p>
        <NuxtLink
          v-if="!isLoading && !hasActiveFilters"
          to="/admin/purchase"
          class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
        >
          <Plus class="w-4 h-4" />
          <span>{{ t('newPurchaseMenu') }}</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Row options menu -->
    <Teleport to="body">
      <div v-if="menuPurchase" class="fixed inset-0 z-40" @click="closeMenu"></div>
      <div
        v-if="menuPurchase"
        class="fixed z-50 w-[180px] bg-white rounded-xl border border-slate-200 shadow-lg shadow-slate-900/10 p-1.5 text-xs"
        :style="menuStyle"
        role="menu"
        @click.stop
      >
        <button
          type="button"
          role="menuitem"
          @click="runMenuAction('preview')"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 font-bold hover:bg-slate-50 transition-colors text-start"
        >
          <Printer class="w-3.5 h-3.5 shrink-0" />
          <span>{{ t('previewBtn') }}</span>
        </button>
        <button
          v-if="menuPurchase.zatca_status !== 'VERIFIED'"
          type="button"
          role="menuitem"
          @click="runMenuAction('verify')"
          :disabled="zatcaBusyId === menuPurchase.id"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-blue-700 font-bold hover:bg-blue-50 disabled:opacity-60 disabled:cursor-wait transition-colors text-start"
        >
          <Loader2 v-if="zatcaBusyId === menuPurchase.id" class="w-3.5 h-3.5 shrink-0 animate-spin" />
          <ShieldCheck v-else class="w-3.5 h-3.5 shrink-0" />
          <span>{{ zatcaBusyId === menuPurchase.id ? t('zatcaVerifying') : t('zatcaVerify') }}</span>
        </button>
        <button
          v-if="menuPurchase.zatca_status !== 'VERIFIED' && !menuPurchase.has_returns"
          type="button"
          role="menuitem"
          @click="runMenuAction('edit')"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 font-bold hover:bg-slate-50 transition-colors text-start"
        >
          <SquarePen class="w-3.5 h-3.5 shrink-0" />
          <span>{{ t('editBtn') }}</span>
        </button>
        <button
          v-if="menuPurchase.zatca_status !== 'VERIFIED'"
          type="button"
          role="menuitem"
          @click="runMenuAction('return')"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-rose-600 font-bold hover:bg-rose-50 transition-colors text-start"
        >
          <RotateCcw class="w-3.5 h-3.5 shrink-0" />
          <span>{{ t('purchaseReturnMenu') }}</span>
        </button>
      </div>
    </Teleport>

    <PurchasePreviewModal
      :is-open="isPreviewOpen"
      :purchase="previewPurchase"
      preview-mode="a4"
      @close="isPreviewOpen = false"
    />
  </div>
</template>
