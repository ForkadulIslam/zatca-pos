<script setup lang="ts">
import { FileBarChart, RefreshCw, FilterX, Printer, Receipt, AlertTriangle, X } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useTenancyStore } from '~/stores/tenancy'
import { useCustomerStore } from '~/stores/customers'
import { useLanguage } from '~/composables/useLanguage'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import type { Customer } from '~/types/customer'
import type { CustomerStatementResult, CustomerStatementRow } from '~/types/customer-balance'

definePageMeta({ layout: 'admin' })

const authStore = useAuthStore()
const { t } = useLanguage()
const { get } = useApi()
const tenancy = useTenancyStore()
const customers = useCustomerStore()

function localDay(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')
}

const today = localDay(new Date())
const firstOfMonth = `${today.slice(0, 7)}-01`

const customerQuery = ref('')
const showCustomerSuggestions = ref(false)
const selectedCustomer = ref<Customer | null>(null)

const customerSuggestions = computed(() => {
  const q = customerQuery.value.trim().toLowerCase()
  if (!q) return customers.customers.slice(0, 8)
  return customers.customers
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

const filterFrom = ref(firstOfMonth)
const filterTo = ref(today)
const filterBranch = ref('')

// Salesman: default to logged-in salesman; admin can change.
const selectedSalesmanId = ref<number | null>(null)
const companySalesmen = computed(() => {
  const companyId = authStore.user?.company_id
  if (!companyId) return tenancy.salesmen
  return tenancy.salesmen.filter(s => s.company_id === companyId)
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

const report = ref<CustomerStatementResult | null>(null)
const isLoading = ref(false)
const errorMsg = ref('')

const rows = computed<CustomerStatementRow[]>(() => report.value?.rows ?? [])
const printDisabled = computed(() => isLoading.value || !report.value || !selectedCustomer.value)

function queryParams(): Record<string, string | number> {
  const params: Record<string, string | number> = {}
  if (selectedCustomer.value) params.customer_id = selectedCustomer.value.id
  if (filterFrom.value) params.from = filterFrom.value
  if (filterTo.value) params.to = filterTo.value
  if (selectedSalesmanId.value) params.salesman_id = selectedSalesmanId.value
  if (filterBranch.value) params.branch_id = Number(filterBranch.value)
  return params
}

async function loadReport() {
  if (!selectedCustomer.value) {
    errorMsg.value = t('reportSelectCustomer') || 'Select a customer'
    return
  }
  isLoading.value = true
  errorMsg.value = ''
  try {
    report.value = await get<CustomerStatementResult>(
      '/customer-balance/customer-statement',
      queryParams()
    )
  } catch (error) {
    errorMsg.value = apiErrorMessage(error)
    report.value = null
  } finally {
    isLoading.value = false
  }
}

function resetFilters() {
  selectedCustomer.value = null
  customerQuery.value = ''
  filterFrom.value = firstOfMonth
  filterTo.value = today
  filterBranch.value = ''
  if (authStore.isSalesman) {
    selectedSalesmanId.value = authStore.user!.id
  } else if (companySalesmen.value.length) {
    selectedSalesmanId.value = companySalesmen.value[0].id
  } else {
    selectedSalesmanId.value = null
  }
  report.value = null
}

onMounted(() => {
  if (!tenancy.isLoaded) void tenancy.fetchAll()
  if (!customers.isLoaded) void customers.fetchCustomers()
})

function money(value: number): string {
  return (value ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}

function formatDay(value: string | null): string {
  if (!value) return ''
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
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 print:hidden">
      <div class="flex items-center justify-between gap-2.5 flex-wrap mb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
            <FileBarChart class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('customerStatementMenu') }}</h2>
            <p class="text-[11px] text-slate-500">{{ t('generalLedgerMenu') }}</p>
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
        <div class="block relative">
          <span class="block text-[10px] font-bold text-slate-600 mb-1">{{ t('customer') }}</span>
          <input
            v-model="customerQuery"
            type="text"
            class="admin-input !h-10"
            :placeholder="t('searchCustomers')"
            @focus="showCustomerSuggestions = true"
            @input="showCustomerSuggestions = true; if (selectedCustomer && customerQuery !== selectedCustomer.name) selectedCustomer = null"
            @blur="setTimeout(() => (showCustomerSuggestions = false), 150)"
          />
          <button v-if="customerQuery" type="button" class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 mt-2.5" @click="clearCustomer">
            <X class="w-3.5 h-3.5" />
          </button>
          <div v-if="showCustomerSuggestions" class="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-auto">
            <button
              v-for="c in customerSuggestions"
              :key="c.id"
              type="button"
              class="w-full text-start px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between gap-2"
              @mousedown.prevent="selectCustomer(c)"
            >
              <span class="font-semibold text-slate-800 truncate">{{ c.name }}</span>
              <span class="text-[10px] text-slate-400 shrink-0">{{ c.vat_number }}</span>
            </button>
            <div v-if="customerSuggestions.length === 0" class="px-3 py-2 text-xs text-slate-400">
              {{ t('reportNoData') }}
            </div>
          </div>
        </div>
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
          <select
            v-model.number="selectedSalesmanId"
            class="admin-input !h-10"
            :disabled="authStore.isSalesman"
          >
            <option :value="null" disabled>{{ t('salesmanRequired') }}</option>
            <option v-for="s in companySalesmen" :key="s.id" :value="s.id">{{ s.code }} — {{ s.name }}</option>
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

    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6 print:hidden">
      <div class="text-center space-y-2 font-serif">
        <h1 class="text-lg sm:text-2xl font-bold text-slate-900">{{ t('customerStatementMenu') }}</h1>
        <div v-if="report" class="flex flex-wrap justify-center gap-x-8 gap-y-1 text-xs sm:text-sm font-semibold text-slate-700">
          <span>{{ report.customer_name }}</span>
          <span>{{ t('reportFromDate') }}: {{ formatDay(filterFrom) }}</span>
          <span>{{ t('reportToDate') }}: {{ formatDay(filterTo) }}</span>
        </div>
      </div>

      <div class="mt-5 overflow-x-auto">
        <table class="w-full border-collapse min-w-[720px] text-xs sm:text-sm font-serif">
          <thead>
            <tr>
              <th class="border border-slate-700 px-2 py-2 text-center font-bold">{{ t('reportDate') }}</th>
              <th class="border border-slate-700 px-2 py-2 text-center font-bold">{{ t('documentNoLabel') }}</th>
              <th class="border border-slate-700 px-2 py-2 text-center font-bold">{{ t('transactionTypeLabel') }}</th>
              <th class="border border-slate-700 px-2 py-2 text-center font-bold">{{ t('remarksLabel') }}</th>
              <th class="border border-slate-700 px-2 py-2 text-center font-bold">{{ t('debitLabel') }}</th>
              <th class="border border-slate-700 px-2 py-2 text-center font-bold">{{ t('creditLabel') }}</th>
              <th class="border border-slate-700 px-2 py-2 text-center font-bold">{{ t('balanceLabel') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="rows.length === 0">
              <td colspan="7" class="border border-slate-700 px-4 py-10 text-center font-semibold text-slate-400">
                {{ isLoading ? t('reportLoading') : t('reportNoData') }}
              </td>
            </tr>
            <tr v-for="(row, idx) in rows" :key="idx" class="hover:bg-slate-50/70" :class="row.doc_type === 'B/F' ? 'bg-slate-50' : ''">
              <td class="border border-slate-700 px-2 py-2 text-center font-semibold whitespace-nowrap">
                {{ formatDay(row.date) }}
              </td>
              <td class="border border-slate-700 px-2 py-2 text-center tabular-nums">{{ row.doc_number ?? '' }}</td>
              <td class="border border-slate-700 px-2 py-2 text-center font-semibold">{{ row.doc_type }}</td>
              <td class="border border-slate-700 px-2 py-2 text-start">{{ row.description ?? '' }}</td>
              <td class="border border-slate-700 px-2 py-2 text-end tabular-nums">{{ money(row.debit) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-end tabular-nums">{{ money(row.credit) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-end tabular-nums font-semibold">{{ money(row.balance) }}</td>
            </tr>
          </tbody>
          <tfoot v-if="rows.length > 0 && report">
            <tr class="font-bold">
              <td colspan="4" class="border border-slate-700 px-2 py-2 text-start whitespace-nowrap">{{ t('total') }} ....</td>
              <td class="border border-slate-700 px-2 py-2 text-end tabular-nums">{{ money(report.summary.total_debit) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-end tabular-nums">{{ money(report.summary.total_credit) }}</td>
              <td class="border border-slate-700 px-2 py-2 text-end tabular-nums">{{ money(report.summary.final_balance) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <Teleport to="body">
      <div data-report-print-sheet :data-print-format="printFormat" class="hidden">
        <!-- Row 1: company info (English left, Arabic right) -->
        <div class="report-print-company">
          <div class="report-print-company-col" dir="ltr">
            <div class="report-print-company-name">{{ tenancy.company?.name }}</div>
            <div class="report-print-company-line">
              <span class="report-print-label">VAT:</span>
              <span dir="ltr">{{ tenancy.company?.vat_number }}</span>
            </div>
            <div class="report-print-company-line">
              <span class="report-print-label">CRN:</span>
              <span dir="ltr">{{ tenancy.company?.crn }}</span>
            </div>
            <div v-if="tenancy.company?.phone" class="report-print-company-line">
              <span class="report-print-label">Phone:</span>
              <span dir="ltr">{{ tenancy.company?.phone }}</span>
            </div>
            <div v-if="tenancy.company" class="report-print-company-line">
              <span class="report-print-label">Address:</span>
              <span>{{ [tenancy.company?.street, tenancy.company?.building, tenancy.company?.city_subdivision, tenancy.company?.city, tenancy.company?.postal].filter(Boolean).join(', ') }}</span>
            </div>
          </div>
          <div class="report-print-company-col" dir="rtl">
            <div class="report-print-company-name">{{ tenancy.company?.name }}</div>
            <div class="report-print-company-line">
              <span class="report-print-label">الرقم الضريبي:</span>
              <span dir="ltr">{{ tenancy.company?.vat_number }}</span>
            </div>
            <div class="report-print-company-line">
              <span class="report-print-label">السجل التجاري:</span>
              <span dir="ltr">{{ tenancy.company?.crn }}</span>
            </div>
            <div v-if="tenancy.company?.phone" class="report-print-company-line">
              <span class="report-print-label">الهاتف:</span>
              <span dir="ltr">{{ tenancy.company?.phone }}</span>
            </div>
            <div v-if="tenancy.company" class="report-print-company-line">
              <span class="report-print-label">العنوان:</span>
              <span>{{ [tenancy.company?.street, tenancy.company?.building, tenancy.company?.city_subdivision, tenancy.company?.city, tenancy.company?.postal].filter(Boolean).join('، ') }}</span>
            </div>
          </div>
        </div>
        <!-- Row 2: customer info -->
        <div class="report-print-customer">
          <span class="report-print-label">{{ t('customer') }}:</span>
          <span class="report-print-customer-name">{{ report?.customer_name }}</span>
          <span v-if="selectedCustomer?.vat_number" class="report-print-customer-extra">
            <span class="report-print-label">VAT:</span> {{ selectedCustomer?.vat_number }}
          </span>
          <span v-if="selectedCustomer?.crn" class="report-print-customer-extra">
            <span class="report-print-label">CRN:</span> {{ selectedCustomer?.crn }}
          </span>
          <span v-if="selectedCustomer?.phone" class="report-print-customer-extra">
            <span class="report-print-label">Phone:</span> {{ selectedCustomer?.phone }}
          </span>
        </div>
        <div class="report-print-title" style="font-size:16px;margin-bottom:6px;">{{ t('customerStatementMenu') }}</div>
        <div class="report-print-range">
          <span><b>{{ t('reportFromDate') }}:</b> {{ formatDay(filterFrom) }}</span>
          <span><b>{{ t('reportFromDate') }}:</b> {{ formatDay(filterFrom) }}</span>
          <span><b>{{ t('reportToDate') }}:</b> {{ formatDay(filterTo) }}</span>
        </div>
        <table class="report-print-table">
          <thead>
            <tr>
              <th style="width:9%">{{ t('reportDate') }}</th>
              <th style="width:20%">{{ t('documentNoLabel') }}</th>
              <th style="width:15%">{{ t('transactionTypeLabel') }}</th>
              <th style="width:20%">{{ t('remarksLabel') }}</th>
              <th style="width:10%">{{ t('debitLabel') }}</th>
              <th style="width:10%">{{ t('creditLabel') }}</th>
              <th style="width:12%">{{ t('balanceLabel') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="rows.length === 0">
              <td colspan="7">{{ isLoading ? t('reportLoading') : t('reportNoData') }}</td>
            </tr>
            <tr v-for="(row, idx) in rows" :key="idx">
              <td class="report-print-date">{{ formatDay(row.date) }}</td>
              <td>{{ row.doc_number ?? '' }}</td>
              <td>{{ row.doc_type }}</td>
              <td>{{ row.description ?? '' }}</td>
              <td>{{ money(row.debit) }}</td>
              <td>{{ money(row.credit) }}</td>
              <td>{{ money(row.balance) }}</td>
            </tr>
          </tbody>
          <tfoot v-if="rows.length > 0 && report">
            <tr class="report-print-total">
              <td colspan="4">{{ t('total') }} ....</td>
              <td>{{ money(report.summary.total_debit) }}</td>
              <td>{{ money(report.summary.total_credit) }}</td>
              <td>{{ money(report.summary.final_balance) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Teleport>
  </div>
</template>
