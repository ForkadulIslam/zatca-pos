<script setup lang="ts">
import {
  Search,
  X,
  RefreshCw,
  AlertTriangle,
  Plus,
  FilterX,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Printer,
  EllipsisVertical
} from 'lucide-vue-next'
import PurchaseReturnPreviewModal from '~/components/PurchaseReturnPreviewModal.vue'
import { useLanguage } from '~/composables/useLanguage'
import type { PurchaseReturn } from '~/types/purchase'
import type { ZatcaPurchaseReturnVerifyResult } from '~/composables/useZatcaVerify'

definePageMeta({ layout: 'admin' })

const { t } = useLanguage()
const { get } = useApi()
const {
  isRunning: zatcaRunning,
  doneCount: zatcaDone,
  totalCount: zatcaTotal,
  verifyPurchaseReturn,
  verifyManyPurchaseReturns
} = useZatcaVerify()

const returns = ref<PurchaseReturn[]>([])
const previewReturn = ref<PurchaseReturn | null>(null)
const isPreviewOpen = ref(false)
const menuReturn = ref<PurchaseReturn | null>(null)
const menuStyle = ref<{ top: string; left: string; width: string }>({ top: '0px', left: '0px', width: '180px' })
const isLoading = ref(false)
const errorMsg = ref('')
const zatcaError = ref('')
const zatcaSummary = ref('')
const zatcaBusyId = ref<number | null>(null)

const filterText = ref('')
const filterFrom = ref('')
const filterTo = ref('')
const filterSupplier = ref('')
const filterZatca = ref('')

async function loadReturns() {
  isLoading.value = true
  errorMsg.value = ''
  try {
    returns.value = await get<PurchaseReturn[]>('/purchases/returns')
  } catch (error) {
    errorMsg.value = apiErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadReturns()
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

function setToday() {
  filterFrom.value = todayIso()
  filterTo.value = todayIso()
}

function clearFilters() {
  filterText.value = ''
  filterFrom.value = ''
  filterTo.value = ''
  filterSupplier.value = ''
  filterZatca.value = ''
}

const hasActiveFilters = computed(() =>
  Boolean(
    filterText.value.trim() ||
    filterFrom.value ||
    filterTo.value ||
    filterSupplier.value ||
    filterZatca.value
  )
)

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
  for (const item of returns.value) {
    if (!seen.has(item.supplier_id)) {
      seen.set(item.supplier_id, {
        id: item.supplier_id,
        code: item.supplier_code,
        name: item.supplier_name
      })
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
})

const filtered = computed(() => {
  const q = filterText.value.trim().toLowerCase()
  return returns.value.filter((item) => {
    if (q) {
      const haystack = [
        item.return_number,
        item.purchase_number,
        item.supplier_code,
        item.supplier_name,
        item.return_reason ?? ''
      ].join(' ').toLowerCase()
      if (!haystack.includes(q)) return false
    }

    const day = localDay(item.created_at)
    if (filterFrom.value && day < filterFrom.value) return false
    if (filterTo.value && day > filterTo.value) return false
    if (filterSupplier.value && String(item.supplier_id) !== filterSupplier.value) return false

    if (filterZatca.value) {
      const status = item.zatca_status ?? 'NONE'
      if (status !== filterZatca.value) return false
    }

    return true
  })
})

const totals = computed(() => ({
  count: filtered.value.length,
  verified: filtered.value.filter((item) => item.zatca_status === 'VERIFIED').length,
  tax: filtered.value.reduce((sum, item) => sum + item.tax_amount, 0),
  grandTotal: filtered.value.reduce((sum, item) => sum + item.grand_total, 0)
}))

function formatDate(value: string): string {
  return new Date(value).toLocaleString()
}

function openPreview(item: PurchaseReturn) {
  previewReturn.value = item
  isPreviewOpen.value = true
}

function closeMenu() {
  menuReturn.value = null
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

/** Opens the row options menu next to the three-dot button. */
function toggleMenu(item: PurchaseReturn, event: MouseEvent) {
  if (menuReturn.value?.id === item.id) {
    closeMenu()
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const width = 180
  const count = item.zatca_status !== 'VERIFIED' ? 2 : 1
  const height = 12 + count * 34 + (count - 1) * 2
  let left = rect.right - width
  if (left < 8) left = 8
  if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
  let top = rect.bottom + 4
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 4)
  menuStyle.value = { top: `${top}px`, left: `${left}px`, width: `${width}px` }
  menuReturn.value = item
}

function runMenuAction(action: 'preview' | 'verify') {
  const item = menuReturn.value
  closeMenu()
  if (!item) return
  if (action === 'preview') openPreview(item)
  else void verifyOne(item)
}

/** Copies the ZATCA answer onto the row, so the badge updates at once. */
function applyZatca(target: PurchaseReturn, result: ZatcaPurchaseReturnVerifyResult) {
  target.zatca_status = result.status
  target.zatca_verified_at = result.verified_at
  target.zatca_invoice_hash = result.invoice_hash
  target.zatca_message = result.message
}

/** Sends one purchase return to ZATCA as a credit note. */
async function verifyOne(item: PurchaseReturn) {
  zatcaError.value = ''
  zatcaSummary.value = ''
  if (zatcaBusyId.value !== null) return
  zatcaBusyId.value = item.id
  try {
    const result = await verifyPurchaseReturn(item.id)
    applyZatca(item, result)
  } catch (error) {
    zatcaError.value = apiErrorMessage(error)
  } finally {
    zatcaBusyId.value = null
  }
}

/** Sends every listed purchase return that ZATCA did not verify yet, one by one. */
async function verifyAllReturns() {
  zatcaError.value = ''
  zatcaSummary.value = ''
  const pending = filtered.value.filter((item) => item.zatca_status !== 'VERIFIED')
  if (pending.length === 0) {
    zatcaSummary.value = t('zatcaNothingToSend')
    return
  }

  const outcome = await verifyManyPurchaseReturns(
    pending.map((item) => item.id),
    (result) => {
      const row = returns.value.find((item) => item.id === result.purchase_return_id)
      if (row) applyZatca(row, result)
    },
    (_id, message) => {
      zatcaError.value = message
    }
  )

  zatcaSummary.value = `${t('zatcaVerifySummary')}: ${t('zatcaVerified')}: ${outcome.verified} - ${t('zatcaVerifyFailed')}: ${outcome.failed}`
}
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 space-y-3">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center">
            <RotateCcw class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('purchaseReturnListTitle') }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ filtered.length }} / {{ returns.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <button
            @click="verifyAllReturns"
            :disabled="zatcaRunning || filtered.length === 0"
            class="h-10 px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('zatcaVerifyAll')"
          >
            <ShieldCheck class="w-4 h-4" :class="zatcaRunning ? 'animate-pulse' : ''" />
            <span class="hidden sm:inline">
              {{ zatcaRunning ? `${t('zatcaVerifying')} ${zatcaDone}/${zatcaTotal}` : t('zatcaVerifyAll') }}
            </span>
          </button>
          <button
            @click="loadReturns"
            :disabled="isLoading"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('refresh')"
          >
            <RefreshCw class="w-4 h-4" :class="isLoading ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">{{ t('refresh') }}</span>
          </button>
          <NuxtLink
            to="/admin/purchase-return"
            class="h-10 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xs font-bold shadow-md shadow-rose-600/25 hover:from-rose-700 hover:to-pink-700 transition-all flex items-center gap-2"
          >
            <Plus class="w-4 h-4" />
            <span>{{ t('purchaseReturnMenu') }}</span>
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
            :placeholder="t('purchaseReturnListSearch')"
            class="w-full h-10 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-rose-500 rounded-xl text-xs font-medium focus:outline-none"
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
            class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
          />
        </div>
        <div class="md:col-span-2">
          <input
            v-model="filterTo"
            type="date"
            :title="t('filterToDate')"
            class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
          />
        </div>

        <select
          v-model="filterSupplier"
          class="col-span-2 md:col-span-2 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
        >
          <option value="">{{ t('supplierLabel') }} — {{ t('all') }}</option>
          <option v-for="s in supplierOptions" :key="s.id" :value="String(s.id)">{{ s.code }} — {{ s.name }}</option>
        </select>

        <select
          v-model="filterZatca"
          :title="t('zatcaStatusTitle')"
          class="col-span-2 md:col-span-2 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
        >
          <option value="">{{ t('allStatuses') }}</option>
          <option value="VERIFIED">{{ t('zatcaVerified') }}</option>
          <option value="FAILED">{{ t('zatcaVerifyFailed') }}</option>
          <option value="NONE">{{ t('zatcaNotSent') }}</option>
        </select>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          @click="setToday"
          class="h-8 px-2.5 rounded-lg border text-[11px] font-bold transition-colors"
          :class="isToday ? 'bg-rose-50 border-rose-200 text-rose-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'"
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

    <div
      v-if="zatcaSummary"
      class="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
    >
      <ShieldCheck class="w-4 h-4 shrink-0" />
      <p>{{ zatcaSummary }}</p>
    </div>

    <!-- Summary cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('totalInvoices') }}</p>
        <p class="text-xl font-black text-slate-900 font-mono tabular-nums mt-1">{{ totals.count }}</p>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('zatcaVerified') }}</p>
        <p class="text-xl font-black text-emerald-600 font-mono tabular-nums mt-1">{{ totals.verified }}</p>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('vatRate') }}</p>
        <p class="text-xl font-black text-slate-900 font-mono tabular-nums mt-1">{{ totals.tax.toFixed(2) }}</p>
      </div>
      <div class="bg-gradient-to-br from-rose-600 to-pink-700 rounded-2xl shadow-md shadow-rose-600/25 p-3 text-white">
        <p class="text-[10px] font-bold uppercase tracking-wider text-rose-100">{{ t('refundTotalLabel') }}</p>
        <p class="text-xl font-black font-mono tabular-nums mt-1">
          {{ totals.grandTotal.toFixed(2) }}
          <span class="text-[11px] font-bold">{{ t('sar') }}</span>
        </p>
      </div>
    </div>

    <!-- Table -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full min-w-[1120px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('returnNumberLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('originalPurchaseLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('purchaseDateLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('supplierLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('returnReasonPrintLabel') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('refundNetLabel') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('refundVatLabel') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('refundTotalLabel') }}</th>
              <th class="text-end font-bold px-4 py-3">ZATCA</th>
              <th class="text-end font-bold px-4 py-3">{{ t('actionsLabel') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="item in filtered" :key="item.id" class="hover:bg-rose-50/40 transition-colors">
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold font-mono text-[10px]" dir="ltr">
                  {{ item.return_number }}
                </span>
              </td>
              <td class="px-4 py-3 font-mono text-slate-600" dir="ltr">{{ item.purchase_number }}</td>
              <td class="px-4 py-3 text-slate-600 font-semibold font-mono tabular-nums">{{ formatDate(item.created_at) }}</td>
              <td class="px-4 py-3">
                <div class="font-bold text-slate-800 leading-tight">{{ item.supplier_name }}</div>
                <div class="text-[10px] text-slate-400 font-mono mt-0.5" dir="ltr">{{ item.supplier_code }}</div>
              </td>
              <td class="px-4 py-3 text-slate-600">{{ item.return_reason || '—' }}</td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ item.subtotal.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ item.tax_amount.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-rose-700 font-black font-mono tabular-nums">{{ item.grand_total.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end">
                <PosPurchaseReturnZatcaBadge :purchase-return="item" />
              </td>
              <td class="px-4 py-3 text-end">
                <button
                  type="button"
                  @click.stop="toggleMenu(item, $event)"
                  class="h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center justify-center align-middle"
                  :title="t('actionsLabel')"
                  aria-haspopup="menu"
                  :aria-expanded="menuReturn?.id === item.id"
                >
                  <EllipsisVertical class="w-4 h-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile card list -->
      <div class="md:hidden divide-y divide-slate-100">
        <div v-for="item in filtered" :key="item.id" class="p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-rose-700 text-sm leading-tight font-mono" dir="ltr">{{ item.return_number }}</p>
              <p class="text-[11px] text-slate-400 font-mono mt-0.5">{{ formatDate(item.created_at) }}</p>
            </div>
            <div class="shrink-0 flex items-center gap-2">
              <p class="font-black text-rose-700 font-mono tabular-nums">
                {{ item.grand_total.toFixed(2) }}
                <span class="text-[10px] font-bold text-slate-400">{{ t('sar') }}</span>
              </p>
              <button
                type="button"
                @click.stop="toggleMenu(item, $event)"
                class="h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center justify-center"
                :title="t('actionsLabel')"
                aria-haspopup="menu"
                :aria-expanded="menuReturn?.id === item.id"
              >
                <EllipsisVertical class="w-4 h-4" />
              </button>
            </div>
          </div>
          <p class="text-xs font-bold text-slate-700">{{ item.supplier_name }}</p>
          <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
            <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-mono" dir="ltr">
              {{ t('originalPurchaseLabel') }}: {{ item.purchase_number }}
            </span>
            <span v-if="item.return_reason" class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600">
              {{ item.return_reason }}
            </span>
            <PosPurchaseReturnZatcaBadge :purchase-return="item" />
          </div>
        </div>
      </div>

      <div v-if="filtered.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <RotateCcw class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">
          {{ isLoading ? t('loadingCatalog') : (hasActiveFilters ? t('noPurchaseResults') : t('noPurchaseReturns')) }}
        </p>
        <NuxtLink
          v-if="!isLoading && !hasActiveFilters"
          to="/admin/purchase-return"
          class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xs font-bold shadow-md shadow-rose-600/25 flex items-center gap-2"
        >
          <Plus class="w-4 h-4" />
          <span>{{ t('purchaseReturnMenu') }}</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Row options menu -->
    <Teleport to="body">
      <div v-if="menuReturn" class="fixed inset-0 z-40" @click="closeMenu"></div>
      <div
        v-if="menuReturn"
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
          v-if="menuReturn.zatca_status !== 'VERIFIED'"
          type="button"
          role="menuitem"
          @click="runMenuAction('verify')"
          :disabled="zatcaRunning || zatcaBusyId === menuReturn.id"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-emerald-700 font-bold hover:bg-emerald-50 disabled:opacity-60 disabled:cursor-wait transition-colors text-start"
        >
          <Loader2 v-if="zatcaBusyId === menuReturn.id" class="w-3.5 h-3.5 shrink-0 animate-spin" />
          <ShieldCheck v-else class="w-3.5 h-3.5 shrink-0" />
          <span>{{ zatcaBusyId === menuReturn.id ? t('zatcaVerifying') : t('zatcaVerify') }}</span>
        </button>
      </div>
    </Teleport>

    <PurchaseReturnPreviewModal
      :is-open="isPreviewOpen"
      :purchase-return="previewReturn"
      preview-mode="a4"
      @close="isPreviewOpen = false"
    />
  </div>
</template>
