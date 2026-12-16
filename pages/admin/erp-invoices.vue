<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 space-y-3">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
            <Receipt class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('erpInvoiceListTitle') || 'ERP Invoices' }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ displayed.length }} / {{ invoices.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="verifyAllInvoices"
            :disabled="zatcaRunning || displayed.length === 0"
            class="h-10 px-3 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('zatcaVerifyAll')"
          >
            <ShieldCheck class="w-4 h-4" :class="zatcaRunning ? 'animate-pulse' : ''" />
            <span class="hidden sm:inline">
              {{ zatcaRunning ? `${t('zatcaVerifying')} ${zatcaDone}/${zatcaTotal}` : t('zatcaVerifyAll') }}
            </span>
          </button>
          <button
            @click="loadInvoices"
            :disabled="isLoading"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('refresh')"
          >
            <RefreshCw class="w-4 h-4" :class="isLoading ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">{{ t('refresh') }}</span>
          </button>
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
            class="w-full h-10 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-medium focus:outline-none"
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
            class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div class="md:col-span-2">
          <input
            v-model="filterTo"
            type="date"
            :title="t('filterToDate')"
            class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
          />
        </div>

        <select
          v-model="filterCashier"
          class="md:col-span-2 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
        >
          <option value="">{{ t('cashier') }} — {{ t('all') }}</option>
          <option v-for="s in cashierOptions" :key="s.id" :value="String(s.id)">{{ s.name }}</option>
        </select>

        <select
          v-model="filterPayment"
          :title="t('paymentMethod')"
          class="md:col-span-1 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
        >
          <option value="">{{ t('all') }}</option>
          <option value="cash">{{ t('cash') }}</option>
          <option value="card">{{ t('card') }}</option>
          <option value="split">{{ t('split') }}</option>
        </select>

        <select
          v-model="filterPaid"
          :title="t('paid')"
          class="md:col-span-1 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
        >
          <option value="">{{ t('all') }}</option>
          <option value="Paid">{{ t('paid') }}</option>
          <option value="Due">{{ t('due') }}</option>
        </select>

        <select
          v-model="filterZatca"
          :title="t('zatcaStatusTitle')"
          class="md:col-span-1 h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500"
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
          :class="isToday ? 'bg-blue-50 border-blue-200 text-blue-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'"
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
      <div class="col-span-2 lg:col-span-1 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl shadow-md shadow-blue-600/25 p-3 text-white">
        <p class="text-[10px] font-bold uppercase tracking-wider text-blue-100">{{ t('netPayable') }}</p>
        <p class="text-xl font-black font-mono tabular-nums mt-1">
          {{ totals.grandTotal.toFixed(2) }}
          <span class="text-[11px] font-bold">{{ t('sar') }}</span>
        </p>
      </div>
    </div>

    <!-- Table -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full min-w-[1060px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('invoiceNumber') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('invoiceDate') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('cashier') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('paymentMethod') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('subtotalExclTax') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('vatRate') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('discountTotal') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('netPayable') }}</th>
              <th class="text-end font-bold px-4 py-3">ZATCA</th>
              <th class="text-end font-bold px-4 py-3">{{ t('actionsLabel') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="invoice in displayed" :key="invoice.id" class="hover:bg-blue-50/40 transition-colors">
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono text-[10px]" dir="ltr">
                  {{ invoice.invoice_number }}
                </span>
              </td>
              <td class="px-4 py-3 text-slate-600 font-semibold font-mono tabular-nums">{{ formatDate(invoice.created_at) }}</td>
              <td class="px-4 py-3 text-slate-800 font-bold">{{ isRtl ? invoice.cashier_name_ar : invoice.cashier_name_en }}</td>
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70 font-bold text-[10px]">
                  {{ paymentLabel(invoice) }}
                </span>
              </td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ invoice.subtotal.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ invoice.tax_amount.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-rose-600 font-mono tabular-nums">{{ invoice.discount_amount.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-slate-900 font-black font-mono tabular-nums">{{ invoice.grand_total.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <PosZatcaBadge :invoice="invoice" />
                  <button
                    v-if="invoice.zatca_status !== 'VERIFIED'"
                    @click="verifyOne(invoice)"
                    :disabled="zatcaRunning || zatcaBusyId === invoice.id"
                    class="h-8 px-2.5 rounded-lg border border-blue-200 text-blue-700 text-[11px] font-bold hover:bg-blue-50 disabled:opacity-60 disabled:cursor-wait transition-colors inline-flex items-center gap-1.5"
                    :title="invoice.zatca_message ?? t('zatcaVerify')"
                  >
                    <Loader2 v-if="zatcaBusyId === invoice.id" class="w-3.5 h-3.5 animate-spin" />
                    <ShieldCheck v-else class="w-3.5 h-3.5" />
                    <span>{{ zatcaBusyId === invoice.id ? t('zatcaVerifying') : t('zatcaVerify') }}</span>
                  </button>
                </div>
              </td>
              <td class="px-4 py-3 text-end">
                <button
                  type="button"
                  @click.stop="toggleMenu(invoice, $event)"
                  class="h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center justify-center align-middle"
                  :title="t('actionsLabel')"
                  aria-haspopup="menu"
                  :aria-expanded="menuInvoice?.id === invoice.id"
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
        <div v-for="invoice in displayed" :key="invoice.id" class="p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-slate-800 text-sm leading-tight font-mono" dir="ltr">{{ invoice.invoice_number }}</p>
              <p class="text-[11px] text-slate-400 font-mono mt-0.5">{{ formatDate(invoice.created_at) }}</p>
            </div>
            <p class="shrink-0 font-black text-slate-900 font-mono tabular-nums">
              {{ invoice.grand_total.toFixed(2) }}
              <span class="text-[10px] font-bold text-slate-400">{{ t('sar') }}</span>
            </p>
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
              <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600">
                {{ isRtl ? invoice.cashier_name_ar : invoice.cashier_name_en }}
              </span>
              <span class="inline-flex px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70">
                {{ paymentLabel(invoice) }}
              </span>
              <PosZatcaBadge :invoice="invoice" />
            </div>
            <button
              type="button"
              @click.stop="toggleMenu(invoice, $event)"
              class="h-8 w-8 shrink-0 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center justify-center"
              :title="t('actionsLabel')"
              aria-haspopup="menu"
              :aria-expanded="menuInvoice?.id === invoice.id"
            >
              <EllipsisVertical class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div v-if="displayed.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <Receipt class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ isLoading ? t('loadingCatalog') : (t('noErpInvoices') || 'No ERP invoices found') }}</p>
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
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-blue-700 font-bold hover:bg-blue-50 disabled:opacity-60 disabled:cursor-wait transition-colors text-start"
        >
          <Loader2 v-if="zatcaBusyId === menuInvoice.id" class="w-3.5 h-3.5 shrink-0 animate-spin" />
          <ShieldCheck v-else class="w-3.5 h-3.5 shrink-0" />
          <span>{{ zatcaBusyId === menuInvoice.id ? t('zatcaVerifying') : t('zatcaVerify') }}</span>
        </button>
        <button
          v-if="menuInvoice.zatca_status !== 'VERIFIED' && !menuInvoice.has_returns"
          type="button"
          role="menuitem"
          @click="runMenuAction('edit')"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 font-bold hover:bg-slate-50 transition-colors text-start"
        >
          <SquarePen class="w-3.5 h-3.5 shrink-0" />
          <span>{{ t('editBtn') }}</span>
        </button>
        <button
          v-if="menuInvoice.zatca_status !== 'VERIFIED'"
          type="button"
          role="menuitem"
          @click="runMenuAction('return')"
          class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-rose-600 font-bold hover:bg-rose-50 transition-colors text-start"
        >
          <RotateCcw class="w-3.5 h-3.5 shrink-0" />
          <span>{{ t('returnBtn') }}</span>
        </button>
      </div>
    </Teleport>

    <InvoicePreviewModal
      :is-open="isPreviewOpen"
      :invoice="previewInvoice"
      preview-mode="a4"
      @close="isPreviewOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { Receipt, RefreshCw, AlertTriangle, SquarePen, RotateCcw, ShieldCheck, ShieldAlert, Loader2, Search, X, FilterX, Printer, EllipsisVertical } from 'lucide-vue-next'
import InvoicePreviewModal from '~/components/InvoicePreviewModal.vue'
import { useLanguage } from '~/composables/useLanguage'
import type { ZatcaVerifyResult } from '~/composables/useZatcaVerify'
import type { ServerInvoice } from '~/types/order'

definePageMeta({ layout: 'admin' })

const { t, isRtl } = useLanguage()
const { get } = useApi()
const {
  isRunning: zatcaRunning,
  doneCount: zatcaDone,
  totalCount: zatcaTotal,
  verifyInvoice,
  verifyMany
} = useZatcaVerify()

const invoices = ref<ServerInvoice[]>([])
const previewInvoice = ref<ServerInvoice | null>(null)
const isPreviewOpen = ref(false)
const isLoading = ref(false)
const errorMsg = ref('')
const zatcaError = ref('')
const zatcaSummary = ref('')
const zatcaBusyId = ref<number | null>(null)
const menuInvoice = ref<ServerInvoice | null>(null)
const menuStyle = ref<{ top: string; left: string; width: string }>({ top: '0px', left: '0px', width: '180px' })

function todayIso(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
}

const filterText = ref('')
const filterFrom = ref(todayIso())
const filterTo = ref(todayIso())
const filterCashier = ref('')
const filterPayment = ref('')
const filterPaid = ref('')
const filterZatca = ref('')

async function loadInvoices() {
  isLoading.value = true
  errorMsg.value = ''
  try {
    invoices.value = await get<ServerInvoice[]>('/invoices/erp')
  } catch (error) {
    errorMsg.value = apiErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadInvoices()
  window.addEventListener('keydown', onMenuKeydown)
  window.addEventListener('resize', closeMenu)
  window.addEventListener('scroll', closeMenu, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onMenuKeydown)
  window.removeEventListener('resize', closeMenu)
  window.removeEventListener('scroll', closeMenu, true)
})

function localDay(iso: string): string {
  const date = new Date(iso)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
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
  filterPayment.value = ''
  filterPaid.value = ''
  filterZatca.value = ''
}

const cashierOptions = computed(() => {
  const seen = new Map<number, { id: number; name: string }>()
  for (const invoice of invoices.value) {
    if (!seen.has(invoice.cashier_id)) {
      seen.set(invoice.cashier_id, {
        id: invoice.cashier_id,
        name: invoice.cashier_name_en || invoice.cashier_name_ar
      })
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
})

const displayed = computed(() => {
  const q = filterText.value.trim().toLowerCase()
  return invoices.value.filter((invoice) => {
    if (q) {
      const haystack = [
        invoice.invoice_number,
        invoice.cashier_name_en || '',
        invoice.cashier_name_ar || ''
      ].join(' ').toLowerCase()
      if (!haystack.includes(q)) return false
    }

    const day = localDay(invoice.created_at)
    if (filterFrom.value && day < filterFrom.value) return false
    if (filterTo.value && day > filterTo.value) return false

    if (filterCashier.value && String(invoice.cashier_id) !== filterCashier.value) return false
    if (filterPayment.value && invoice.payment.method !== filterPayment.value) return false
    if (filterPaid.value && (invoice.paid_status ?? 'Paid') !== filterPaid.value) return false

    if (filterZatca.value) {
      const status = invoice.zatca_status ?? 'NONE'
      if (status !== filterZatca.value) return false
    }

    return true
  })
})

const totals = computed(() => ({
  count: displayed.value.length,
  subtotal: displayed.value.reduce((sum, invoice) => sum + invoice.subtotal, 0),
  tax: displayed.value.reduce((sum, invoice) => sum + invoice.tax_amount, 0),
  discount: displayed.value.reduce((sum, invoice) => sum + invoice.discount_amount, 0),
  grandTotal: displayed.value.reduce((sum, invoice) => sum + invoice.grand_total, 0)
}))

function paymentLabel(invoice: ServerInvoice): string {
  return t(invoice.payment.method)
}

function openInvoice(invoice: ServerInvoice) {
  navigateTo({ path: '/admin/erp-invoice', query: { edit: String(invoice.id) } })
}

function openPreview(invoice: ServerInvoice) {
  previewInvoice.value = invoice
  isPreviewOpen.value = true
}

function closeMenu() {
  menuInvoice.value = null
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

/** Opens the row options menu next to the three-dot button. */
function toggleMenu(invoice: ServerInvoice, event: MouseEvent) {
  if (menuInvoice.value?.id === invoice.id) {
    closeMenu()
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const width = 180
  const notVerified = invoice.zatca_status !== 'VERIFIED'
  const count = 1 + (notVerified ? 3 : 0) + (notVerified && !invoice.has_returns ? 1 : 0)
  const height = 12 + count * 34 + (count - 1) * 2
  let left = rect.right - width
  if (left < 8) left = 8
  if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
  let top = rect.bottom + 4
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 4)
  menuStyle.value = { top: `${top}px`, left: `${left}px`, width: `${width}px` }
  menuInvoice.value = invoice
}

function runMenuAction(action: 'preview' | 'verify' | 'edit' | 'return') {
  const invoice = menuInvoice.value
  closeMenu()
  if (!invoice) return
  if (action === 'preview') openPreview(invoice)
  else if (action === 'verify') void verifyOne(invoice)
  else if (action === 'edit') openInvoice(invoice)
  else returnInvoice(invoice)
}

function returnInvoice(invoice: ServerInvoice) {
  navigateTo({ path: '/admin/return-invoice', query: { invoiceId: String(invoice.id) } })
}

/** Copies the ZATCA answer onto the row, so the label updates at once. */
function applyZatca(target: ServerInvoice, result: ZatcaVerifyResult) {
  target.zatca_status = result.status
  target.zatca_verified_at = result.verified_at
  target.zatca_invoice_hash = result.invoice_hash
  target.zatca_message = result.message
}

/** Sends one invoice to ZATCA. The row button shows a spinner meanwhile. */
async function verifyOne(invoice: ServerInvoice) {
  zatcaError.value = ''
  zatcaSummary.value = ''
  if (zatcaBusyId.value !== null) return
  zatcaBusyId.value = invoice.id
  try {
    const result = await verifyInvoice(invoice.id)
    applyZatca(invoice, result)
  } catch (error) {
    zatcaError.value = apiErrorMessage(error)
  } finally {
    zatcaBusyId.value = null
  }
}

/** Sends every listed invoice that ZATCA did not verify yet, one by one. */
async function verifyAllInvoices() {
  zatcaError.value = ''
  zatcaSummary.value = ''
  const pending = displayed.value.filter((invoice) => invoice.zatca_status !== 'VERIFIED')
  if (pending.length === 0) {
    zatcaSummary.value = t('zatcaNothingToSend')
    return
  }

  const outcome = await verifyMany(
    pending.map((invoice) => invoice.id),
    (result) => {
      const row = invoices.value.find((item) => item.id === result.invoice_id)
      if (row) applyZatca(row, result)
    },
    (_id, message) => {
      zatcaError.value = message
    }
  )

  zatcaSummary.value = `${t('zatcaVerifySummary')}: ${t('zatcaVerified')}: ${outcome.verified} - ${t('zatcaVerifyFailed')}: ${outcome.failed}`
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString()
}
</script>
