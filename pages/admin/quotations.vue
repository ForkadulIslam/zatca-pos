<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 space-y-3">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
            <FileText class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('quotationListTitle') || 'Quotations' }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ displayed.length }} / {{ quotations.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="loadQuotations"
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
        <table class="w-full min-w-[980px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('quotationNumber') || 'Quotation No.' }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('invoiceDate') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('cashier') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('paymentMethod') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('subtotalExclTax') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('vatRate') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('discountTotal') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('netPayable') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('actionsLabel') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="quotation in displayed" :key="quotation.id" class="hover:bg-blue-50/40 transition-colors">
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono text-[10px]" dir="ltr">
                  {{ quotation.quotation_number }}
                </span>
              </td>
              <td class="px-4 py-3 text-slate-600 font-semibold font-mono tabular-nums">{{ formatDate(quotation.created_at) }}</td>
              <td class="px-4 py-3 text-slate-800 font-bold">{{ isRtl ? quotation.cashier_name_ar : quotation.cashier_name_en }}</td>
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70 font-bold text-[10px]">
                  {{ paymentLabel(quotation) }}
                </span>
              </td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ quotation.subtotal.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-slate-600 font-mono tabular-nums">{{ quotation.tax_amount.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-rose-600 font-mono tabular-nums">{{ quotation.discount_amount.toFixed(2) }}</td>
              <td class="px-4 py-3 text-end text-slate-900 font-black font-mono tabular-nums">{{ quotation.grand_total.toFixed(2) }}</td>
                            <td class="px-4 py-3 text-end">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    @click="openPreview(quotation)"
                    class="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center gap-1.5"
                    :title="t('printBtn') || 'Print'"
                  >
                    <Printer class="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    @click="openQuotation(quotation)"
                    class="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center gap-1.5"
                    :title="t('editBtn')"
                  >
                    <SquarePen class="w-3.5 h-3.5" />
                    <span>{{ t('editBtn') }}</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile card list -->
      <div class="md:hidden divide-y divide-slate-100">
        <div v-for="quotation in displayed" :key="quotation.id" class="p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-slate-800 text-sm leading-tight font-mono" dir="ltr">{{ quotation.quotation_number }}</p>
              <p class="text-[11px] text-slate-400 font-mono mt-0.5">{{ formatDate(quotation.created_at) }}</p>
            </div>
            <p class="shrink-0 font-black text-slate-900 font-mono tabular-nums">
              {{ quotation.grand_total.toFixed(2) }}
              <span class="text-[10px] font-bold text-slate-400">{{ t('sar') }}</span>
            </p>
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
              <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600">
                {{ isRtl ? quotation.cashier_name_ar : quotation.cashier_name_en }}
              </span>
              <span class="inline-flex px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70">
                {{ paymentLabel(quotation) }}
              </span>
            </div>
                        <button
              type="button"
              @click="openPreview(quotation)"
              class="h-8 px-2.5 shrink-0 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center gap-1.5"
              :title="t('printBtn') || 'Print'"
            >
              <Printer class="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              @click="openQuotation(quotation)"
              class="h-8 px-2.5 shrink-0 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors inline-flex items-center gap-1.5"
              :title="t('editBtn')"
            >
              <SquarePen class="w-3.5 h-3.5" />
              <span>{{ t('editBtn') }}</span>
            </button>
          </div>
        </div>
      </div>

      <div v-if="displayed.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <FileText class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ isLoading ? t('loadingCatalog') : (t('noQuotations') || 'No quotations found') }}</p>
      </div>
    </div>
  </div>

  <InvoicePreviewModal
    :is-open="isPreviewOpen"
    :invoice="previewQuotation"
    preview-mode="a4"
    @close="isPreviewOpen = false"
  />
</template>

<script setup lang="ts">
import { FileText, RefreshCw, AlertTriangle, SquarePen, Search, X, FilterX, Printer } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { ServerQuotation } from '~/types/order'
import InvoicePreviewModal from '~/components/InvoicePreviewModal.vue'

definePageMeta({ layout: 'admin' })

const { t, isRtl } = useLanguage()
const { get } = useApi()

const quotations = ref<ServerQuotation[]>([])
const isLoading = ref(false)
const errorMsg = ref('')
const previewQuotation = ref<ServerQuotation | null>(null)
const isPreviewOpen = ref(false)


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

async function loadQuotations() {
  isLoading.value = true
  errorMsg.value = ''
  try {
    quotations.value = await get<ServerQuotation[]>('/quotations')
  } catch (error) {
    errorMsg.value = apiErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadQuotations()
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
}

const cashierOptions = computed(() => {
  const seen = new Map<number, { id: number; name: string }>()
  for (const quotation of quotations.value) {
    if (!seen.has(quotation.cashier_id)) {
      seen.set(quotation.cashier_id, {
        id: quotation.cashier_id,
        name: quotation.cashier_name_en || quotation.cashier_name_ar
      })
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
})

const displayed = computed(() => {
  const q = filterText.value.trim().toLowerCase()
  return quotations.value.filter((quotation) => {
    if (q) {
      const haystack = [
        quotation.quotation_number,
        quotation.customer_name || '',
        quotation.cashier_name_en || '',
        quotation.cashier_name_ar || ''
      ].join(' ').toLowerCase()
      if (!haystack.includes(q)) return false
    }

    const day = localDay(quotation.created_at)
    if (filterFrom.value && day < filterFrom.value) return false
    if (filterTo.value && day > filterTo.value) return false

    if (filterCashier.value && String(quotation.cashier_id) !== filterCashier.value) return false
    if (filterPayment.value && quotation.payment.method !== filterPayment.value) return false
    if (filterPaid.value && (quotation.paid_status ?? 'Paid') !== filterPaid.value) return false

    return true
  })
})

const totals = computed(() => ({
  count: displayed.value.length,
  subtotal: displayed.value.reduce((sum, quotation) => sum + quotation.subtotal, 0),
  tax: displayed.value.reduce((sum, quotation) => sum + quotation.tax_amount, 0),
  discount: displayed.value.reduce((sum, quotation) => sum + quotation.discount_amount, 0),
  grandTotal: displayed.value.reduce((sum, quotation) => sum + quotation.grand_total, 0)
}))

function paymentLabel(quotation: ServerQuotation): string {
  return t(quotation.payment.method)
}

function openQuotation(quotation: ServerQuotation) {
  navigateTo({ path: '/admin/quotation', query: { edit: String(quotation.id) } })
}

function openPreview(quotation: ServerQuotation) {
  previewQuotation.value = quotation
  isPreviewOpen.value = true
}


function formatDate(value: string): string {
  return new Date(value).toLocaleString()
}
</script>
