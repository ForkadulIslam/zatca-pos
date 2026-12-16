<script setup lang="ts">
import {
  FileBarChart,
  RefreshCw,
  FilterX,
  Printer,
  X,
  AlertTriangle
} from 'lucide-vue-next'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import type {
  DayWiseReport,
  DayWiseReportInvoice,
  DayWiseReportRow
} from '~/types/order'

definePageMeta({ layout: 'admin' })

const { t, isRtl } = useLanguage()
const { get } = useApi()
const tenancy = useTenancyStore()

function localDay(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')
}

const today = localDay(new Date())
const firstOfMonth = `${today.slice(0, 7)}-01`

const filterFrom = ref(firstOfMonth)
const filterTo = ref(today)
const filterSalesman = ref('')
const filterBranch = ref('')

const report = ref<DayWiseReport | null>(null)
const isLoading = ref(false)
const errorMsg = ref('')

const rows = computed<DayWiseReportRow[]>(() => report.value?.rows ?? [])
const summary = computed(() => report.value?.summary ?? {
  net_sales: 0,
  net_returns: 0,
  net_tax: 0,
  final_net: 0
})

const footer = computed(() => {
  const round2 = (value: number) => Math.round(value * 100) / 100
  const sum = (pick: (row: DayWiseReportRow) => number) =>
    round2(rows.value.reduce((total, row) => total + pick(row), 0))
  return {
    sales_before_tax: sum((row) => row.sales_before_tax),
    sales_tax: sum((row) => row.sales_tax),
    net_sales: sum((row) => row.net_sales),
    returns_before_tax: sum((row) => row.returns_before_tax),
    returns_tax: sum((row) => row.returns_tax),
    net_returns: sum((row) => row.net_returns),
    net_tax: sum((row) => row.net_tax),
    final_net: sum((row) => row.final_net)
  }
})

const company = computed(() => tenancy.company)
const selectedBranch = computed(() =>
  tenancy.branches.find((branch) => String(branch.id) === filterBranch.value) ?? null
)

const companyAddress = computed(() => {
  const c = company.value
  if (!c) return ''
  return [
    c.plot ? `${t('plotLabel')}: ${c.plot}` : '',
    c.building ? `${t('buildingLabel')}: ${c.building}` : '',
    c.street ? `${t('streetLabel')}: ${c.street}` : '',
    c.city_subdivision ? `${t('citySubdivisionLabel')}: ${c.city_subdivision}` : '',
    c.city ? `${t('cityLabel')}: ${c.city}` : '',
    c.postal ? `${t('postalLabel')}: ${c.postal}` : ''
  ].filter(Boolean).join(' · ')
})

function queryParams(from: string, to: string): Record<string, string | number> {
  const params: Record<string, string | number> = {}
  if (from) params.from = from
  if (to) params.to = to
  if (filterSalesman.value) params.salesman_id = Number(filterSalesman.value)
  if (filterBranch.value) params.branch_id = Number(filterBranch.value)
  return params
}

async function loadReport() {
  isLoading.value = true
  errorMsg.value = ''
  try {
    report.value = await get<DayWiseReport>(
      '/invoices/day-wise',
      queryParams(filterFrom.value, filterTo.value)
    )
  } catch (error) {
    errorMsg.value = apiErrorMessage(error)
  } finally {
    isLoading.value = false
  }
}

function resetFilters() {
  filterFrom.value = firstOfMonth
  filterTo.value = today
  filterSalesman.value = ''
  filterBranch.value = ''
  void loadReport()
}

onMounted(() => {
  if (!tenancy.isLoaded) void tenancy.fetchAll()
  void loadReport()
})

function money(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}

function formatDay(value: string): string {
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  return `${date.toLocaleDateString('en-GB')} ${date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit'
  })}`
}

function personName(invoice: DayWiseReportInvoice): string {
  return isRtl.value
    ? invoice.cashier_name_ar || invoice.cashier_name_en
    : invoice.cashier_name_en || invoice.cashier_name_ar
}

function branchName(invoice: DayWiseReportInvoice): string {
  return isRtl.value
    ? invoice.branch_name_ar || invoice.branch_name_en
    : invoice.branch_name_en || invoice.branch_name_ar
}

type DetailKind = 'sales' | 'returns' | 'all'

const detailsOpen = ref(false)
const detailsLoading = ref(false)
const detailsError = ref('')
const detailsTitle = ref('')
const detailsKind = ref<DetailKind>('all')
const detailsInvoices = ref<DayWiseReportInvoice[]>([])

function detailsKindLabel(kind: DetailKind): string {
  if (kind === 'sales') return t('reportSalesDetails')
  if (kind === 'returns') return t('reportReturnsDetails')
  return t('reportAllDetails')
}

async function openDetails(
  kind: DetailKind,
  from: string,
  to: string,
  columnLabel: string
) {
  detailsOpen.value = true
  detailsLoading.value = true
  detailsError.value = ''
  detailsInvoices.value = []
  const range = from === to ? formatDay(from) : `${formatDay(from)} - ${formatDay(to)}`
  detailsKind.value = kind
  detailsTitle.value = `${columnLabel} · ${range}`

  try {
    detailsInvoices.value = await get<DayWiseReportInvoice[]>(
      '/invoices/day-wise/details',
      { ...queryParams(from, to), kind }
    )
  } catch (error) {
    detailsError.value = apiErrorMessage(error)
  } finally {
    detailsLoading.value = false
  }
}

function openRowDetails(row: DayWiseReportRow, column: string) {
  if (column === 'sales_before_tax') {
    void openDetails('sales', row.date, row.date, t('reportSalesBeforeTax'))
  } else if (column === 'sales_tax') {
    void openDetails('sales', row.date, row.date, t('reportSalesTax'))
  } else if (column === 'net_sales') {
    void openDetails('sales', row.date, row.date, t('reportNetSales'))
  } else if (column === 'returns_before_tax') {
    void openDetails('returns', row.date, row.date, t('reportReturnsBeforeTax'))
  } else if (column === 'returns_tax') {
    void openDetails('returns', row.date, row.date, t('reportReturnsTax'))
  } else if (column === 'net_returns') {
    void openDetails('returns', row.date, row.date, t('reportNetReturns'))
  } else if (column === 'net_tax') {
    void openDetails('all', row.date, row.date, t('reportNetTax'))
  } else {
    void openDetails('all', row.date, row.date, t('reportFinalNet'))
  }
}

function openSummaryDetails(kind: DetailKind, label: string) {
  void openDetails(kind, filterFrom.value, filterTo.value, label)
}

function printReport() {
  window.print()
}
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-4">
    <!-- Filters -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 print:hidden">
      <div class="flex items-center justify-between gap-2.5 flex-wrap mb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
            <FileBarChart class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('dayWiseReportTitle') }}</h2>
            <p class="text-[11px] text-slate-500">{{ t('dayWiseReportMenu') }}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5"
            @click="printReport"
          >
            <Printer class="w-4 h-4" />
            <span>{{ t('printBtn') }}</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <label class="block">
          <span class="block text-[10px] font-bold text-slate-600 mb-1">{{ t('reportFromDate') }}</span>
          <input v-model="filterFrom" type="date" class="admin-input !h-10" />
        </label>
        <label class="block">
          <span class="block text-[10px] font-bold text-slate-600 mb-1">{{ t('reportToDate') }}</span>
          <input v-model="filterTo" type="date" class="admin-input !h-10" />
        </label>
        <label class="block">
          <span class="block text-[10px] font-bold text-slate-600 mb-1">{{ t('reportSalesman') }}</span>
          <select v-model="filterSalesman" class="admin-input !h-10">
            <option value="">{{ t('reportAll') }}</option>
            <option v-for="salesman in tenancy.salesmen" :key="salesman.id" :value="String(salesman.id)">
              {{ salesman.name }}
            </option>
          </select>
        </label>
        <label class="block">
          <span class="block text-[10px] font-bold text-slate-600 mb-1">{{ t('reportBranch') }}</span>
          <select v-model="filterBranch" class="admin-input !h-10">
            <option value="">{{ t('reportAll') }}</option>
            <option v-for="branch in tenancy.branches" :key="branch.id" :value="String(branch.id)">
              {{ branch.name }}
            </option>
          </select>
        </label>
        <div class="flex items-end gap-2">
          <button
            type="button"
            class="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-60 inline-flex items-center gap-1.5 flex-1 justify-center"
            :disabled="isLoading"
            @click="loadReport"
          >
            <RefreshCw class="w-4 h-4" :class="isLoading ? 'animate-spin' : ''" />
            <span>{{ t('reportApply') }}</span>
          </button>
          <button
            type="button"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 inline-flex items-center justify-center"
            :title="t('reportReset')"
            @click="resetFilters"
          >
            <FilterX class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="errorMsg"
      class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
    >
      <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ errorMsg }}</span>
    </div>

    <!-- Report header -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-4 py-4 text-center space-y-1">
      <h1 class="text-base sm:text-xl font-black text-slate-900">{{ t('dayWiseReportTitle') }}</h1>
      <p class="text-sm font-bold text-slate-700">
        {{ company?.name || '' }}
      </p>
      <p v-if="selectedBranch" class="text-xs font-semibold text-slate-600">
        {{ selectedBranch.name }}<template v-if="selectedBranch.location"> - {{ selectedBranch.location }}</template>
      </p>
      <p v-else-if="companyAddress" class="text-xs text-slate-500">{{ companyAddress }}</p>
      <p class="text-[11px] text-slate-500">
        <template v-if="company?.vat_number">{{ t('vatNumber') }}: {{ company.vat_number }}</template>
        <template v-if="company?.crn"> · {{ t('crnLabel') }}: {{ company.crn }}</template>
      </p>
    </div>

    <!-- Summary cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <button
        type="button"
        class="rounded-2xl bg-blue-600 text-white px-4 py-3 text-start shadow-sm hover:bg-blue-700 transition-colors"
        :title="t('reportSalesDetails')"
        @click="openSummaryDetails('sales', t('reportNetSales'))"
      >
        <p class="text-[11px] font-bold uppercase tracking-wider text-blue-100">{{ t('reportNetSales') }}</p>
        <p class="text-xl sm:text-2xl font-black tabular-nums mt-1">{{ money(summary.net_sales) }}</p>
      </button>
      <button
        type="button"
        class="rounded-2xl bg-amber-500 text-white px-4 py-3 text-start shadow-sm hover:bg-amber-600 transition-colors"
        :title="t('reportReturnsDetails')"
        @click="openSummaryDetails('returns', t('reportNetReturns'))"
      >
        <p class="text-[11px] font-bold uppercase tracking-wider text-amber-100">{{ t('reportNetReturns') }}</p>
        <p class="text-xl sm:text-2xl font-black tabular-nums mt-1">{{ money(summary.net_returns) }}</p>
      </button>
      <button
        type="button"
        class="rounded-2xl bg-sky-600 text-white px-4 py-3 text-start shadow-sm hover:bg-sky-700 transition-colors"
        :title="t('reportAllDetails')"
        @click="openSummaryDetails('all', t('reportNetTax'))"
      >
        <p class="text-[11px] font-bold uppercase tracking-wider text-sky-100">{{ t('reportNetTax') }}</p>
        <p class="text-xl sm:text-2xl font-black tabular-nums mt-1">{{ money(summary.net_tax) }}</p>
      </button>
      <button
        type="button"
        class="rounded-2xl bg-emerald-600 text-white px-4 py-3 text-start shadow-sm hover:bg-emerald-700 transition-colors"
        :title="t('reportAllDetails')"
        @click="openSummaryDetails('all', t('reportFinalNet'))"
      >
        <p class="text-[11px] font-bold uppercase tracking-wider text-emerald-100">{{ t('reportFinalNet') }}</p>
        <p class="text-xl sm:text-2xl font-black tabular-nums mt-1">{{ money(summary.final_net) }}</p>
      </button>
    </div>

    <!-- Daily table -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-xs border-collapse min-w-[900px]">
          <thead>
            <tr class="bg-slate-50 text-slate-700">
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportDate') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportSalesBeforeTax') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportSalesTax') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportNetSales') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportReturnsBeforeTax') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportReturnsTax') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportNetReturns') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200">{{ t('reportNetTax') }}</th>
              <th class="px-3 py-3 text-center font-black border-b border-slate-200 bg-slate-900 text-white">{{ t('reportFinalNet') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="rows.length === 0">
              <td colspan="9" class="px-4 py-10 text-center text-slate-400 font-semibold">
                {{ isLoading ? t('reportLoading') : t('reportNoData') }}
              </td>
            </tr>
            <tr
              v-for="row in rows"
              :key="row.date"
              class="border-b border-slate-100 hover:bg-slate-50/70"
            >
              <td class="px-3 py-3 text-center font-black text-slate-800 whitespace-nowrap">
                {{ formatDay(row.date) }}
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-bold text-blue-600 tabular-nums hover:bg-blue-50" @click="openRowDetails(row, 'sales_before_tax')">
                  {{ money(row.sales_before_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-semibold text-slate-600 tabular-nums hover:bg-slate-100" @click="openRowDetails(row, 'sales_tax')">
                  {{ money(row.sales_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-bold text-sky-600 tabular-nums hover:bg-sky-50" @click="openRowDetails(row, 'net_sales')">
                  {{ money(row.net_sales) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-bold text-rose-600 tabular-nums hover:bg-rose-50" @click="openRowDetails(row, 'returns_before_tax')">
                  {{ money(row.returns_before_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-semibold text-slate-600 tabular-nums hover:bg-slate-100" @click="openRowDetails(row, 'returns_tax')">
                  {{ money(row.returns_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-bold text-amber-600 tabular-nums hover:bg-amber-50" @click="openRowDetails(row, 'net_returns')">
                  {{ money(row.net_returns) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-bold text-slate-800 tabular-nums hover:bg-slate-100" @click="openRowDetails(row, 'net_tax')">
                  {{ money(row.net_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center bg-slate-50">
                <button type="button" class="w-full px-2 py-1 rounded-lg font-black text-slate-900 tabular-nums hover:bg-slate-200" @click="openRowDetails(row, 'final_net')">
                  {{ money(row.final_net) }}
                </button>
              </td>
            </tr>
          </tbody>
          <tfoot v-if="rows.length > 0">
            <tr class="bg-slate-100 border-t-2 border-slate-300 font-black text-slate-900">
              <td class="px-3 py-3 text-center">{{ t('total') }}</td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg text-blue-700 tabular-nums hover:bg-blue-100" @click="openSummaryDetails('sales', t('reportSalesBeforeTax'))">
                  {{ money(footer.sales_before_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg text-slate-700 tabular-nums hover:bg-slate-200" @click="openSummaryDetails('sales', t('reportSalesTax'))">
                  {{ money(footer.sales_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg text-sky-700 tabular-nums hover:bg-sky-100" @click="openSummaryDetails('sales', t('reportNetSales'))">
                  {{ money(footer.net_sales) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg text-rose-700 tabular-nums hover:bg-rose-100" @click="openSummaryDetails('returns', t('reportReturnsBeforeTax'))">
                  {{ money(footer.returns_before_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg text-slate-700 tabular-nums hover:bg-slate-200" @click="openSummaryDetails('returns', t('reportReturnsTax'))">
                  {{ money(footer.returns_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg text-amber-700 tabular-nums hover:bg-amber-100" @click="openSummaryDetails('returns', t('reportNetReturns'))">
                  {{ money(footer.net_returns) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center">
                <button type="button" class="w-full px-2 py-1 rounded-lg tabular-nums hover:bg-slate-200" @click="openSummaryDetails('all', t('reportNetTax'))">
                  {{ money(footer.net_tax) }}
                </button>
              </td>
              <td class="px-2 py-2 text-center bg-slate-200">
                <button type="button" class="w-full px-2 py-1 rounded-lg tabular-nums hover:bg-slate-300" @click="openSummaryDetails('all', t('reportFinalNet'))">
                  {{ money(footer.final_net) }}
                </button>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Details modal -->
    <Teleport to="body">
      <div
        v-if="detailsOpen"
        class="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-6 bg-slate-900/60 backdrop-blur-sm"
        @click.self="detailsOpen = false"
      >
        <div class="w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[92dvh] overflow-hidden">
          <div class="shrink-0 px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
            <div class="min-w-0">
              <h3 class="text-sm font-black truncate">{{ detailsTitle }}</h3>
              <p class="text-[10px] text-slate-300">{{ detailsKindLabel(detailsKind) }} · {{ detailsInvoices.length }} {{ t('totalInvoices') }}</p>
            </div>
            <button type="button" class="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15" @click="detailsOpen = false">
              <X class="w-5 h-5" />
            </button>
          </div>

          <div class="flex-1 min-h-0 overflow-auto p-3 sm:p-4">
            <div v-if="detailsLoading" class="py-10 text-center text-xs font-semibold text-slate-400">{{ t('reportLoading') }}</div>
            <div v-else-if="detailsError" class="py-6 text-center text-xs font-semibold text-rose-600">{{ detailsError }}</div>
            <div v-else-if="detailsInvoices.length === 0" class="py-10 text-center text-xs font-semibold text-slate-400">{{ t('reportNoData') }}</div>
            <div v-else class="overflow-x-auto">
              <table class="w-full text-xs border border-slate-200">
                <thead class="bg-slate-50 text-slate-600">
                  <tr>
                    <th class="px-2 py-2 text-start font-bold">{{ t('invoiceNumber') }}</th>
                    <th class="px-2 py-2 text-start font-bold">{{ t('invoiceDate') }}</th>
                    <th class="px-2 py-2 text-start font-bold">{{ t('invoiceTypeLabel') }}</th>
                    <th class="px-2 py-2 text-start font-bold">{{ t('customerNameLabel') }}</th>
                    <th class="px-2 py-2 text-start font-bold">{{ t('cashier') }}</th>
                    <th class="px-2 py-2 text-start font-bold">{{ t('branchLabel') }}</th>
                    <th class="px-2 py-2 text-start font-bold">{{ t('reportReference') }}</th>
                    <th class="px-2 py-2 text-end font-bold">{{ t('reportSalesBeforeTax') }}</th>
                    <th class="px-2 py-2 text-end font-bold">{{ t('vatNumber') }}</th>
                    <th class="px-2 py-2 text-end font-bold">{{ t('total') }}</th>
                    <th class="px-2 py-2 text-start font-bold">{{ t('paymentMethod') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in detailsInvoices" :key="item.id" class="border-t border-slate-100">
                    <td class="px-2 py-2 font-mono font-bold text-slate-800 whitespace-nowrap" dir="ltr">{{ item.invoice_number }}</td>
                    <td class="px-2 py-2 text-slate-600 whitespace-nowrap">{{ formatDateTime(item.created_at) }}</td>
                    <td class="px-2 py-2 font-mono text-slate-600">{{ item.invoice_type }}</td>
                    <td class="px-2 py-2 text-slate-700">{{ item.customer_name || '—' }}</td>
                    <td class="px-2 py-2 text-slate-700 whitespace-nowrap">{{ personName(item) }}</td>
                    <td class="px-2 py-2 text-slate-600 whitespace-nowrap">{{ branchName(item) }}</td>
                    <td class="px-2 py-2 font-mono text-slate-600 whitespace-nowrap" dir="ltr">{{ item.invoice_reference || '—' }}</td>
                    <td class="px-2 py-2 text-end font-mono tabular-nums">{{ money(item.subtotal) }}</td>
                    <td class="px-2 py-2 text-end font-mono tabular-nums">{{ money(item.tax_amount) }}</td>
                    <td class="px-2 py-2 text-end font-mono font-bold tabular-nums">{{ money(item.grand_total) }}</td>
                    <td class="px-2 py-2 text-slate-600 uppercase">{{ t(item.payment_method) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="shrink-0 px-4 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
            <button type="button" class="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800" @click="detailsOpen = false">
              {{ t('closeBtn') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
