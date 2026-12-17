<script setup lang="ts">
import {
  FileBarChart,
  RefreshCw,
  FilterX,
  Printer,
  Receipt,
  AlertTriangle
} from 'lucide-vue-next'
import { useTenancyStore } from '~/stores/tenancy'
import { useLanguage } from '~/composables/useLanguage'
import type { SalesWithVatReport, SalesWithVatReportRow } from '~/types/order'

definePageMeta({ layout: 'admin' })

const { t } = useLanguage()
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

const report = ref<SalesWithVatReport | null>(null)
const isLoading = ref(false)
const errorMsg = ref('')

const rows = computed<SalesWithVatReportRow[]>(() => report.value?.rows ?? [])
const printDisabled = computed(() => isLoading.value || !report.value)

const footer = computed(() => {
  const round2 = (value: number) => Math.round(value * 100) / 100
  const sum = (pick: (row: SalesWithVatReportRow) => number) =>
    round2(rows.value.reduce((total, row) => total + pick(row), 0))
  return {
    sales_value: sum((row) => row.sales_value),
    sales_vat: sum((row) => row.sales_vat),
    return_value: sum((row) => row.return_value),
    return_vat: sum((row) => row.return_vat)
  }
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
    report.value = await get<SalesWithVatReport>(
      '/invoices/sales-with-vat',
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
  if (!value) return t('reportAll')
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

type PrintFormat = 'a4' | 'pos'
const printFormat = ref<PrintFormat>('a4')
const PRINT_STYLE_ID = 'report-print-page'

function updatePrintPageStyle(format: PrintFormat) {
  if (typeof document === 'undefined') return
  let style = document.getElementById(PRINT_STYLE_ID) as HTMLStyleElement | null
  if (!style) {
    style = document.createElement('style')
    style.id = PRINT_STYLE_ID
    document.head.appendChild(style)
  }
  style.textContent = format === 'a4'
    ? '@page { size: A4 portrait; margin: 10mm; }'
    : '@page { size: 80mm auto; margin: 2mm; }'
}

function printReport(format: PrintFormat) {
  if (printDisabled.value) return
  printFormat.value = format
  updatePrintPageStyle(format)
  void nextTick(() => window.print())
}

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.getElementById(PRINT_STYLE_ID)?.remove()
  }
})
</script>

<template>
  <div class="max-w-6xl mx-auto space-y-4">
    <!-- Filters and print controls -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 print:hidden">
      <div class="flex items-center justify-between gap-2.5 flex-wrap mb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
            <FileBarChart class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('salesVatReportTitle') }}</h2>
            <p class="text-[11px] text-slate-500">{{ t('reportsMenu') }}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5"
            :disabled="printDisabled"
            @click="printReport('a4')"
          >
            <Printer class="w-4 h-4" />
            <span>{{ t('printNormalPrinter') }}</span>
          </button>
          <button
            type="button"
            class="h-10 px-3 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5"
            :disabled="printDisabled"
            @click="printReport('pos')"
          >
            <Receipt class="w-4 h-4" />
            <span>{{ t('printPosPrinter') }}</span>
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

    <!-- On-screen report -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6 print:hidden">
      <div class="text-center space-y-2 font-serif">
        <h1 class="text-lg sm:text-2xl font-bold text-slate-900">{{ t('salesVatReportTitle') }}</h1>
        <div class="flex flex-wrap justify-center gap-x-8 gap-y-1 text-xs sm:text-sm font-semibold text-slate-700">
          <span>{{ t('reportFromDate') }}: {{ formatDay(filterFrom) }}</span>
          <span>{{ t('reportToDate') }}: {{ formatDay(filterTo) }}</span>
        </div>
      </div>

      <div class="mt-5 overflow-x-auto">
        <table class="w-full border-collapse min-w-[640px] text-xs sm:text-sm font-serif">
          <thead>
            <tr>
              <th class="w-1/5 border border-slate-700 px-2 py-2 text-center font-bold">{{ t('reportDate') }}</th>
              <th class="w-1/5 border border-slate-700 px-2 py-2 text-center font-bold">{{ t('salesVatSalesValue') }}</th>
              <th class="w-1/5 border border-slate-700 px-2 py-2 text-center font-bold">{{ t('salesVatVat') }}</th>
              <th class="w-1/5 border border-slate-700 px-2 py-2 text-center font-bold">{{ t('salesVatReturnValue') }}</th>
              <th class="w-1/5 border border-slate-700 px-2 py-2 text-center font-bold">{{ t('salesVatReturnVat') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="rows.length === 0">
              <td colspan="5" class="border border-slate-700 px-4 py-10 text-center font-semibold text-slate-400">
                {{ isLoading ? t('reportLoading') : t('reportNoData') }}
              </td>
            </tr>
            <tr v-for="row in rows" :key="row.date" class="hover:bg-slate-50/70">
              <td class="border border-slate-700 px-2 py-2 text-center font-semibold whitespace-nowrap">
                {{ formatDay(row.date) }}
              </td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(row.sales_value) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(row.sales_vat) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(row.return_value) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(row.return_vat) }}</td>
            </tr>
          </tbody>
          <tfoot v-if="rows.length > 0">
            <tr class="font-bold">
              <td class="border border-slate-700 px-2 py-2 text-start whitespace-nowrap">{{ t('total') }} :</td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(footer.sales_value) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(footer.sales_vat) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(footer.return_value) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ money(footer.return_vat) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Print-only sheet: works on A4 and 80mm POS printers -->
    <Teleport to="body">
      <div data-report-print-sheet :data-print-format="printFormat" class="hidden">
        <div class="report-print-title">{{ t('salesVatReportTitle') }}</div>
        <div class="report-print-range">
          <span><b>{{ t('reportFromDate') }}:</b> {{ formatDay(filterFrom) }}</span>
          <span><b>{{ t('reportToDate') }}:</b> {{ formatDay(filterTo) }}</span>
        </div>
        <table class="report-print-table">
          <thead>
            <tr>
              <th>{{ t('reportDate') }}</th>
              <th>{{ t('salesVatSalesValue') }}</th>
              <th>{{ t('salesVatVat') }}</th>
              <th>{{ t('salesVatReturnValue') }}</th>
              <th>{{ t('salesVatReturnVat') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="rows.length === 0">
              <td colspan="5">{{ isLoading ? t('reportLoading') : t('reportNoData') }}</td>
            </tr>
            <tr v-for="row in rows" :key="row.date">
              <td class="report-print-date">{{ formatDay(row.date) }}</td>
              <td>{{ money(row.sales_value) }}</td>
              <td>{{ money(row.sales_vat) }}</td>
              <td>{{ money(row.return_value) }}</td>
              <td>{{ money(row.return_vat) }}</td>
            </tr>
          </tbody>
          <tfoot v-if="rows.length > 0">
            <tr class="report-print-total">
              <td class="report-print-date">{{ t('total') }} :</td>
              <td>{{ money(footer.sales_value) }}</td>
              <td>{{ money(footer.sales_vat) }}</td>
              <td>{{ money(footer.return_value) }}</td>
              <td>{{ money(footer.return_vat) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Teleport>
  </div>
</template>
