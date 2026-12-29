<script setup lang="ts">
import { CalendarDays, Building2, User, Save, X, AlertCircle, CheckCircle2 } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useTenancyStore } from '~/stores/tenancy'
import { useCustomerStore } from '~/stores/customers'
import { useLanguage } from '~/composables/useLanguage'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import type { Customer } from '~/types/customer'

definePageMeta({ layout: 'admin' })

const authStore = useAuthStore()
const tenancyStore = useTenancyStore()
const customerStore = useCustomerStore()
const { t } = useLanguage()
const { post } = useApi()

function todayIso(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
}

const transactionDate = ref(todayIso())
const branchId = ref<number | null>(null)
const customerId = ref<number | null>(null)
const customerQuery = ref('')
const showCustomerSuggestions = ref(false)
const selectedCustomer = ref<Customer | null>(null)
const amount = ref<number | null>(null)
const side = ref<'debit' | 'credit'>('debit')
const remarks = ref('')

const companyBranches = computed(() => {
  const companyId = authStore.user?.company_id
  if (!companyId) return tenancyStore.branches
  return tenancyStore.branches.filter(b => b.company_id === companyId)
})

watch([companyBranches, () => authStore.user], ([branches, user]) => {
  if (user?.role === 'salesman') {
    branchId.value = user.branch_id ?? null
    return
  }
  if (branchId.value !== null && branches.some(b => b.id === branchId.value)) return
  branchId.value = branches.length ? branches[0].id : null
}, { immediate: true })

const customerSuggestions = computed(() => {
  const q = customerQuery.value.trim().toLowerCase()
  if (!q) return customerStore.customers.slice(0, 8)
  return customerStore.customers.filter(c =>
    c.name.toLowerCase().includes(q) ||
    (c.vat_number ?? '').toLowerCase().includes(q) ||
    (c.crn ?? '').toLowerCase().includes(q) ||
    (c.phone ?? '').toLowerCase().includes(q)
  ).slice(0, 10)
})

function selectCustomer(c: Customer) {
  selectedCustomer.value = c
  customerQuery.value = c.name
  showCustomerSuggestions.value = false
}

function clearCustomer() {
  selectedCustomer.value = null
  customerQuery.value = ''
}

const isSubmitting = ref(false)
const submitError = ref('')
const successMessage = ref('')

async function submit() {
  if (isSubmitting.value) return
  submitError.value = ''
  successMessage.value = ''
  if (!transactionDate.value || !branchId.value || !selectedCustomer.value || !amount.value || amount.value <= 0) {
    submitError.value = t('requiredFields')
    return
  }
  isSubmitting.value = true
  try {
    const result = await post<{ transaction_number: string }>('/customer-balance/opening-balance', {
      transaction_date: transactionDate.value,
      branch_id: branchId.value,
      salesman_id: authStore.isSalesman ? authStore.user!.id : null,
      customer_id: selectedCustomer.value.id,
      amount: amount.value,
      side: side.value,
      remarks: remarks.value.trim() || null
    })
    successMessage.value = `${result.transaction_number} — ${t('openingBalanceSaved')}`
    amount.value = null
    remarks.value = ''
    clearCustomer()
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}

onMounted(async () => {
  if (!customerStore.isLoaded) await customerStore.fetchCustomers()
  if (!tenancyStore.isLoaded) await tenancyStore.fetchAll()
})
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-4" @click="showCustomerSuggestions = false">
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
          <User class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('customerOpeningBalanceTab') }}</h2>
          <p class="text-[11px] text-slate-500">{{ t('customerOpeningBalanceMenu') }}</p>
        </div>
      </div>
      <button
        type="button"
        @click="submit"
        :disabled="isSubmitting"
        class="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2 disabled:opacity-50 w-full sm:w-auto"
      >
        <Save class="w-4 h-4" />
        <span>{{ isSubmitting ? t('saving') : t('save') }}</span>
      </button>
    </div>

    <div v-if="submitError" class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
      <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ submitError }}</span>
    </div>
    <div v-if="successMessage" class="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
      <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ successMessage }}</span>
    </div>

    <form class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 space-y-3" @submit.prevent="submit">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('voucherDateLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <CalendarDays class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input v-model="transactionDate" type="date" required dir="ltr"
              class="w-full h-10 ps-8 pe-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none" />
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('branchLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <Building2 class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <select v-model.number="branchId" required :disabled="authStore.isSalesman"
              class="w-full h-10 ps-8 pe-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500">
              <option :value="null" disabled>{{ t('selectBranch') }}</option>
              <option v-for="b in companyBranches" :key="b.id" :value="b.id">{{ b.code }} — {{ b.name }}</option>
            </select>
          </div>
        </div>

        <div class="md:col-span-2 relative">
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('customerNameLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <User class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input v-model="customerQuery" @click.stop @focus="showCustomerSuggestions = true"
              @input="showCustomerSuggestions = true; if (selectedCustomer && customerQuery !== selectedCustomer.name) selectedCustomer = null"
              type="text" :placeholder="t('searchCustomers')"
              class="w-full h-10 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-medium focus:outline-none" />
            <button v-if="customerQuery" type="button" @click="clearCustomer"
              class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700">
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
          <div v-if="showCustomerSuggestions && customerSuggestions.length"
            class="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto">
            <button v-for="c in customerSuggestions" :key="c.id" type="button" @click="selectCustomer(c)"
              class="w-full text-start px-3 py-1.5 hover:bg-blue-50 border-b border-slate-100 last:border-0">
              <div class="text-xs font-bold text-slate-800">{{ c.name }}</div>
              <div class="text-[10px] text-slate-400 font-mono">{{ c.vat_number }} · {{ c.crn }}</div>
            </button>
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('amountLabel') }} <span class="text-rose-600">*</span>
          </label>
          <input v-model.number="amount" type="number" min="0.01" step="0.01" required dir="ltr"
            class="w-full h-10 px-3 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-mono font-semibold text-slate-800 focus:outline-none" />
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">{{ t('sideLabel') }}</label>
          <select v-model="side"
            class="w-full h-10 px-3 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none">
            <option value="debit">{{ t('debitSide') }}</option>
            <option value="credit">{{ t('creditSide') }}</option>
          </select>
        </div>

        <div class="md:col-span-2">
          <label class="block text-[11px] font-bold text-slate-600 mb-1">{{ t('descriptionLabel') }}</label>
          <textarea v-model="remarks" rows="3" maxlength="500"
            class="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl text-xs font-medium text-slate-800 focus:outline-none resize-none" />
        </div>
      </div>

      <button type="submit" :disabled="isSubmitting"
        class="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2 disabled:opacity-50">
        <Save class="w-4 h-4" />
        <span>{{ isSubmitting ? t('saving') : t('save') }}</span>
      </button>
    </form>
  </div>
</template>
