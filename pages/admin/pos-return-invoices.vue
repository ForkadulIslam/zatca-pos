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
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('posReturnInvoiceListTitle') }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ displayed.length }} / {{ returns.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="verifyAllReturns"
            :disabled="zatcaRunning || displayed.length === 0"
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
            to="/admin/pos-return-invoice"
            class="h-10 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 text-white text-xs font-bold shadow-md flex items-center gap-1.5"
          >
            <Plus class="w-4 h-4" />
            <span class="hidden sm:inline">{{ t('posReturnInvoiceMenu') }}</span>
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
            :placeholder="t('filterSearchPlaceholder')"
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
          v-model="filterCashier"
          class="md:col-span-2 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
        >
          <option value="">{{ t('cashier') }} — {{ t('all') }}</option>
          <option v-for="s in cashierOptions" :key="s.id" :value="String(s.id)">{{ s.code }} — {{ s.name }}</option>
        </select>

        <select
          v-model="filterPaid"
          class="md:col-span-1 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
        >
          <option value="">{{ t('all') }}</option>
          <option value="Paid">{{ t('paid') }}</option>
          <option value="Due">{{ t('due') }}</option>
        </select>

        <select
          v-model="filterZatca"
          :title="t('zatcaStatusTitle')"
          class="md:col-span-1 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-500"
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

    <!-- Totals -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('totalInvoices') }}</p>
        <p class="text-xl font-black text-slate-900 font-mono tabular-nums mt-1">{{ totals.count }}</p>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('vatRate') }}</p>
        <p class="text-xl font-black text-slate-900 font-mono tabular-nums mt-1">{{ totals.tax.toFixed(2) }}</p>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('zatcaVerified') }}</p>
        <p class="text-xl font-black text-emerald-600 font-mono tabular-nums mt-1">{{ totals.verified }}</p>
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
      <div class="overflow-x-auto">
        <table class="w-full min-w-[980px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('invoiceNumber') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('originalInvoiceLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('invoiceDate') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('customerNameLabel') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('cashier') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('paymentMethod') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('vatRate') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('netPayable') }}</th>
              <th class="text-end font-bold px-4 py-3">ZATCA</th>
              <th class="text-end font-bold px-4 py-3">{{ t('actionsLabel') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="ret in displayed" :key="ret.id" class="hover:bg-rose-50/40 transition-colors">
              <td class="px-4 py-2.5">
                <span class="inline-flex px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold font-mono text-[10px]" dir="ltr">
                  {{ ret.invoice_number }}
                </span>
              </td>
              <td class="px-4 py-2.5 font-mono text-slate-600" dir="ltr">{{ ret.invoice_reference || '—' }}</td>
              <td class="px-4 py-2.5 font-mono text-slate-500 tabular-nums">{{ formatDate(ret.created_at) }}</td>
              <td class="px-4 py-2.5 font-semibold text-slate-700">{{ ret.customer_name || '—' }}</td>
              <td class="px-4 py-2.5 font-semibold text-slate-700">{{ isRtl ? ret.cashier_name_ar : ret.cashier_name_en }}</td>
              <td class="px-4 py-2.5">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]">
                  {{ t(ret.payment.method) }}
                </span>
              </td>
              <td class="px-4 py-2.5 text-end font-mono text-slate-600 tabular-nums">{{ ret.tax_amount.toFixed(2) }}</td>
              <td class="px-4 py-2.5 text-end font-mono font-black text-rose-700 tabular-nums">{{ ret.grand_total.toFixed(2) }}</td>
              <td class="px-4 py-2.5 text-end">
                <PosZatcaBadge :invoice="ret" />
              </td>
              <td class="px-4 py-2.5 text-end">
                <button
                  type="button"
                  @click.stop="toggleMenu(ret, $event)"
                  class="h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center justify-center align-middle"
                  :title="t('actionsLabel')"
                  aria-haspopup="menu"
                  :aria-expanded="menuInvoice?.id === ret.id"
                >
                  <EllipsisVertical class="w-4 h-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="displayed.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <RotateCcw class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ isLoading ? t('loadingCatalog') : t('noReturnInvoices') }}</p>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="menuInvoice" class="fixed inset-0 z-40" @click="closeMenu"></div>
      <div
        v-if="menuInvoice"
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
          v-if="menuInvoice.zatca_status !== 'VERIFIED'"
          type="button"
          role="menuitem"
          @click="runMenuAction('verify')"
          :disabled="zatcaRunning || zatcaBusyId === menuInvoice.id"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-emerald-700 font-bold hover:bg-emerald-50 disabled:opacity-60 disabled:cursor-wait transition-colors text-start"
        >
          <Loader2 v-if="zatcaBusyId === menuInvoice.id" class="w-3.5 h-3.5 shrink-0 animate-spin" />
          <ShieldCheck v-else class="w-3.5 h-3.5 shrink-0" />
          <span>{{ zatcaBusyId === menuInvoice.id ? t('zatcaVerifying') : t('zatcaVerify') }}</span>
        </button>
      </div>
    </Teleport>

    <InvoicePreviewModal
      :is-open="isPreviewOpen"
      :invoice="previewInvoice"
      preview-mode="pos"
      @close="isPreviewOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { RotateCcw, RefreshCw, Search, X, Plus, FilterX, AlertTriangle, ShieldCheck, ShieldAlert, Loader2, Printer, EllipsisVertical } from 'lucide-vue-next'
import InvoicePreviewModal from '~/components/InvoicePreviewModal.vue'
import { useLanguage } from '~/composables/useLanguage'
import { useTenancyStore } from '~/stores/tenancy'
import type { ZatcaVerifyResult } from '~/composables/useZatcaVerify'
import type { ServerInvoice } from '~/types/order'

definePageMeta({ layout: 'admin' })

const { t, isRtl } = useLanguage()
const { get } = useApi()
const tenancyStore = useTenancyStore()
const {
  isRunning: zatcaRunning,
  doneCount: zatcaDone,
  totalCount: zatcaTotal,
  verifyInvoice,
  verifyMany
} = useZatcaVerify()

const returns = ref<ServerInvoice[]>([])
const previewInvoice = ref<ServerInvoice | null>(null)
const isPreviewOpen = ref(false)
const menuInvoice = ref<ServerInvoice | null>(null)
const menuStyle = ref<{ top: string; left: string; width: string }>({ top: '0px', left: '0px', width: '180px' })
const isLoading = ref(false)
const errorMsg = ref('')
const zatcaError = ref('')
const zatcaSummary = ref('')
const zatcaBusyId = ref<number | null>(null)

const filterText = ref('')
const filterFrom = ref('')
const filterTo = ref('')
const filterCashier = ref('')
const filterPaid = ref('')
const filterZatca = ref('')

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
  filterCashier.value = ''
  filterPaid.value = ''
  filterZatca.value = ''
}

function localDay(iso: string): string {
  const date = new Date(iso)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')
}

async function loadReturns() {
  isLoading.value = true
  errorMsg.value = ''
  try {
    const [allReturns, posInvoices] = await Promise.all([
      get<ServerInvoice[]>('/invoices/returns'),
      get<ServerInvoice[]>('/invoices/pos')
    ])
    const posIds = new Set(posInvoices.map(inv => inv.id))
    returns.value = allReturns.filter(ret =>
      ret.original_invoice_id != null && posIds.has(ret.original_invoice_id)
    )
  } catch (error) {
    errorMsg.value = apiErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  if (!tenancyStore.isLoaded) void tenancyStore.fetchAll()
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

const cashierOptions = computed(() => {
  const seen = new Map<number, { id: number; code: string; name: string }>()
  for (const ret of returns.value) {
    if (!seen.has(ret.cashier_id)) {
      seen.set(ret.cashier_id, {
        id: ret.cashier_id,
        code: String(ret.cashier_id),
        name: ret.cashier_name_en || ret.cashier_name_ar
      })
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
})

const displayed = computed(() => {
  const q = filterText.value.trim().toLowerCase()
  return returns.value.filter((ret) => {
    if (q) {
      const haystack = [
        ret.invoice_number,
        ret.invoice_reference ?? '',
        ret.customer_name ?? ''
      ].join(' ').toLowerCase()
      if (!haystack.includes(q)) return false
    }

    const day = localDay(ret.created_at)
    if (filterFrom.value && day < filterFrom.value) return false
    if (filterTo.value && day > filterTo.value) return false

    if (filterCashier.value && String(ret.cashier_id) !== filterCashier.value) return false
    if (filterPaid.value && (ret.paid_status ?? 'Paid') !== filterPaid.value) return false

    if (filterZatca.value) {
      const status = ret.zatca_status ?? 'NONE'
      if (status !== filterZatca.value) return false
    }

    return true
  })
})

const totals = computed(() => ({
  count: displayed.value.length,
  tax: displayed.value.reduce((sum, ret) => sum + ret.tax_amount, 0),
  grandTotal: displayed.value.reduce((sum, ret) => sum + ret.grand_total, 0),
  verified: displayed.value.filter((ret) => ret.zatca_status === 'VERIFIED').length
}))

function formatDate(value: string): string {
  return new Date(value).toLocaleString()
}

function openPreview(ret: ServerInvoice) {
  previewInvoice.value = ret
  isPreviewOpen.value = true
}

function closeMenu() {
  menuInvoice.value = null
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

/** Opens the row options menu next to the three-dot button. */
function toggleMenu(ret: ServerInvoice, event: MouseEvent) {
  if (menuInvoice.value?.id === ret.id) {
    closeMenu()
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const width = 180
  const count = ret.zatca_status !== 'VERIFIED' ? 2 : 1
  const height = 12 + count * 34 + (count - 1) * 2
  let left = rect.right - width
  if (left < 8) left = 8
  if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
  let top = rect.bottom + 4
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 4)
  menuStyle.value = { top: `${top}px`, left: `${left}px`, width: `${width}px` }
  menuInvoice.value = ret
}

function runMenuAction(action: 'preview' | 'verify') {
  const ret = menuInvoice.value
  closeMenu()
  if (!ret) return
  if (action === 'preview') openPreview(ret)
  else void verifyOne(ret)
}

/** Copies the ZATCA answer onto the row, so the badge updates at once. */
function applyZatca(target: ServerInvoice, result: ZatcaVerifyResult) {
  target.zatca_status = result.status
  target.zatca_verified_at = result.verified_at
  target.zatca_invoice_hash = result.invoice_hash
  target.zatca_message = result.message
}

/** Sends one return invoice to ZATCA as a credit note. */
async function verifyOne(ret: ServerInvoice) {
  zatcaError.value = ''
  zatcaSummary.value = ''
  if (zatcaBusyId.value !== null) return
  zatcaBusyId.value = ret.id
  try {
    const result = await verifyInvoice(ret.id)
    applyZatca(ret, result)
  } catch (error) {
    zatcaError.value = apiErrorMessage(error)
  } finally {
    zatcaBusyId.value = null
  }
}

/** Sends every listed return that ZATCA did not verify yet, one by one. */
async function verifyAllReturns() {
  zatcaError.value = ''
  zatcaSummary.value = ''
  const pending = displayed.value.filter((ret) => ret.zatca_status !== 'VERIFIED')
  if (pending.length === 0) {
    zatcaSummary.value = t('zatcaNothingToSend')
    return
  }

  const outcome = await verifyMany(
    pending.map((ret) => ret.id),
    (result) => {
      const row = returns.value.find((item) => item.id === result.invoice_id)
      if (row) applyZatca(row, result)
    },
    (_id, message) => {
      zatcaError.value = message
    }
  )

  zatcaSummary.value = `${t('zatcaVerifySummary')}: ${t('zatcaVerified')}: ${outcome.verified} - ${t('zatcaVerifyFailed')}: ${outcome.failed}`
}
</script>
