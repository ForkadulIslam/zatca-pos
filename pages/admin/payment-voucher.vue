<template>
  <div class="max-w-4xl mx-auto space-y-4" @click="showCreditSuggestions = false; showSupplierSuggestions = false">
    <!-- Header -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
          <Receipt class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('paymentVoucherTab') }}</h2>
          <p class="text-[11px] text-slate-500">{{ isRtl ? 'سند صرف' : 'Payment Voucher' }}</p>
        </div>
      </div>
      <button
        type="button"
        @click="submitVoucher"
        :disabled="isSubmitting"
        class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center justify-center gap-2 disabled:opacity-50 w-full sm:w-auto"
      >
        <Save class="w-4 h-4" />
        <span>{{ isSubmitting ? t('saving') : t('save') }}</span>
      </button>
    </div>

    <!-- Alerts -->
    <div v-if="submitError" class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
      <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ submitError }}</span>
    </div>
    <div v-if="successMessage" class="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
      <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ successMessage }}</span>
    </div>
    <div v-if="accountsError" class="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
      <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ accountsError }}</span>
    </div>

    <!-- Form -->
    <form class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 space-y-3" @submit.prevent="submitVoucher">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <!-- Date -->
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('voucherDateLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <CalendarDays class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              v-model="voucherDate"
              type="date"
              required
              dir="ltr"
              class="w-full h-10 ps-8 pe-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
            />
          </div>
        </div>

        <!-- Branch -->
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('branchLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <Building2 class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <select
              v-model.number="branchId"
              required
              :disabled="authStore.isSalesman"
              class="w-full h-10 ps-8 pe-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option :value="null" disabled>{{ t('selectBranch') }}</option>
              <option v-for="branch in companyBranches" :key="branch.id" :value="branch.id">
                {{ branch.code }} — {{ branch.name }}
              </option>
            </select>
          </div>
        </div>

        <!-- Supplier -->
        <div class="md:col-span-2 relative">
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('supplierNameLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <User class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              v-model="supplierQuery"
              @click.stop
              @focus="showSupplierSuggestions = true"
              @input="showSupplierSuggestions = true; if (selectedSupplier && supplierQuery !== selectedSupplier.name) selectedSupplier = null"
              type="text"
              :placeholder="t('searchSuppliers')"
              class="w-full h-10 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-medium focus:outline-none"
            />
            <button
              v-if="supplierQuery"
              type="button"
              @click="clearSupplier"
              class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
          <div
            v-if="showSupplierSuggestions && supplierSuggestions.length"
            class="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto"
          >
            <button
              v-for="s in supplierSuggestions"
              :key="s.id"
              type="button"
              @click="selectSupplier(s)"
              class="w-full text-start px-3 py-1.5 hover:bg-emerald-50 border-b border-slate-100 last:border-0"
            >
              <div class="text-xs font-bold text-slate-800">{{ s.name }}</div>
              <div class="text-[10px] text-slate-400 font-mono">{{ s.vat_number }} · {{ s.crn }}</div>
            </button>
          </div>
        </div>

        <!-- Paid amount -->
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('paidAmountLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <input
              v-model.number="paidAmount"
              type="number"
              min="0.01"
              step="0.01"
              required
              dir="ltr"
              class="w-full h-10 px-3 pe-12 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-mono font-semibold text-slate-800 focus:outline-none"
            />
            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">{{ t('sar') }}</span>
          </div>
        </div>

        <!-- Due amount -->
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">{{ t('dueAmountLabel') }}</label>
          <div class="relative">
            <input
              v-model.number="dueAmount"
              type="number"
              min="0"
              step="0.01"
              dir="ltr"
              readonly
              class="w-full h-10 px-3 pe-12 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-600 cursor-not-allowed"
            />
            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">{{ t('sar') }}</span>
          </div>
        </div>

        <!-- Debit account (fixed) -->
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">{{ t('debitAccountLabel') }}</label>
          <div class="relative">
            <Landmark class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              :value="debitAccountCode"
              type="text"
              readonly
              dir="ltr"
              :title="debitAccountName"
              class="w-full h-10 ps-8 pe-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-600"
            />
          </div>
          <p v-if="debitAccountName" class="mt-1 text-[10px] font-semibold text-slate-500 truncate">{{ debitAccountName }}</p>
        </div>

        <!-- Credit account (autocomplete) -->
        <div class="relative">
          <label class="block text-[11px] font-bold text-slate-600 mb-1">
            {{ t('creditAccountLabel') }} <span class="text-rose-600">*</span>
          </label>
          <div class="relative">
            <Landmark class="absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              v-model="creditQuery"
              @click.stop
              @focus="showCreditSuggestions = true"
              @input="onCreditInput"
              type="text"
              :placeholder="t('searchAccountPlaceholder')"
              class="w-full h-10 ps-8 pe-8 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-medium focus:outline-none"
            />
            <button
              v-if="creditQuery"
              type="button"
              @click="clearCredit"
              class="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
          <div
            v-if="showCreditSuggestions && creditSuggestions.length"
            class="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto"
          >
            <button
              v-for="option in creditSuggestions"
              :key="`${option.parent}|${option.child}`"
              type="button"
              @click="selectCredit(option)"
              class="w-full text-start px-3 py-2 hover:bg-emerald-50 border-b border-slate-100 last:border-0 flex items-center justify-between gap-2"
            >
              <span class="min-w-0">
                <span class="block text-[10px] text-slate-400 font-semibold">{{ option.parent }}</span>
                <span class="block text-xs font-bold text-slate-800 truncate">{{ option.child }}</span>
              </span>
              <span class="shrink-0 text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-0.5" dir="ltr">
                {{ option.code }}
              </span>
            </button>
          </div>
          <p v-if="creditAccountName" class="mt-1 text-[10px] font-semibold text-slate-500 truncate">{{ creditAccountName }}</p>
        </div>

        <!-- Description -->
        <div class="md:col-span-2">
          <label class="block text-[11px] font-bold text-slate-600 mb-1">{{ t('descriptionLabel') }}</label>
          <textarea
            v-model="description"
            rows="3"
            maxlength="500"
            class="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-medium text-slate-800 focus:outline-none resize-none"
          />
        </div>
      </div>

      <button
        type="submit"
        :disabled="isSubmitting"
        class="w-full h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center justify-center gap-2 disabled:opacity-50"
      >
        <Save class="w-4 h-4" />
        <span>{{ isSubmitting ? t('saving') : t('save') }}</span>
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
import {
  Receipt,
  Save,
  X,
  CalendarDays,
  Building2,
  User,
  Landmark,
  AlertCircle,
  CheckCircle2
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useTenancyStore } from '~/stores/tenancy'
import { useSupplierStore } from '~/stores/suppliers'
import { useLanguage } from '~/composables/useLanguage'
import { useApi, apiErrorMessage } from '~/composables/useApi'
import type { Supplier } from '~/types/supplier'

definePageMeta({ layout: 'admin' })

const authStore = useAuthStore()
const tenancyStore = useTenancyStore()
const supplierStore = useSupplierStore()
const { t, isRtl } = useLanguage()
const { get, post } = useApi()

const DEBIT_PARENT = 'Payment Voucher'
const DEBIT_CHILD = 'A/P-Debit'
const CREDIT_PARENT = 'Payment Voucher'
const CREDIT_CHILD_DEFAULT = 'Bank-Credit'

interface AccountOption {
  parent: string
  child: string
  code: string
}

interface PaymentVoucher {
  id: number
  voucher_no: string
  voucher_type: 'Received' | 'Payment'
  voucher_date: string
  branch_id: number | null
  salesman_id: number | null
  customer_id: number | null
  supplier_id: number | null
  debit: number
  credit: number
  balance_due: number
  debit_account_code: string
  debit_account_name: string | null
  credit_account_code: string
  credit_account_name: string | null
  description: string | null
}

function todayIso(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
}

// ---------- Date ----------
const voucherDate = ref(todayIso())

// ---------- Branch ----------
const branchId = ref<number | null>(null)
const companyBranches = computed(() => {
  const companyId = authStore.user?.company_id
  if (!companyId) return tenancyStore.branches
  return tenancyStore.branches.filter(branch => branch.company_id === companyId)
})

watch(
  [companyBranches, () => authStore.user],
  ([branches, user]) => {
    if (user?.role === 'salesman') {
      branchId.value = user.branch_id
      return
    }
    if (branchId.value !== null && branches.some(branch => branch.id === branchId.value)) return
    branchId.value = null
  },
  { immediate: true }
)

// ---------- Supplier search ----------
const supplierQuery = ref('')
const showSupplierSuggestions = ref(false)
const selectedSupplier = ref<Supplier | null>(null)

const supplierSuggestions = computed(() => {
  const q = supplierQuery.value.trim().toLowerCase()
  if (!q) return supplierStore.suppliers.slice(0, 8)
  return supplierStore.suppliers
    .filter(supplier =>
      supplier.name.toLowerCase().includes(q) ||
      supplier.vat_number.toLowerCase().includes(q) ||
      supplier.crn.toLowerCase().includes(q) ||
      (supplier.phone ?? '').toLowerCase().includes(q)
    )
    .slice(0, 10)
})

function selectSupplier(supplier: Supplier) {
  selectedSupplier.value = supplier
  supplierQuery.value = supplier.name
  showSupplierSuggestions.value = false
}

function clearSupplier() {
  selectedSupplier.value = null
  supplierQuery.value = ''
}

// ---------- Accounts (from account_links) ----------
const accountOptions = ref<AccountOption[]>([])
const accountsError = ref('')

async function loadAccountLinks() {
  accountsError.value = ''
  try {
    const data = await get<Record<string, Record<string, string>>>('/account-links')
    const options: AccountOption[] = []
    for (const [parent, children] of Object.entries(data ?? {})) {
      for (const [child, code] of Object.entries(children ?? {})) {
        const trimmed = (code ?? '').trim()
        if (trimmed) options.push({ parent, child, code: trimmed })
      }
    }
    accountOptions.value = options
    applyDefaults()
  } catch (error) {
    accountsError.value = apiErrorMessage(error)
  }
}

function applyDefaults() {
  const debitOption = accountOptions.value.find(
    option => option.parent === DEBIT_PARENT && option.child === DEBIT_CHILD
  )
  // debit is fixed; nothing to select
  const creditDefault = accountOptions.value.find(
    option => option.parent === CREDIT_PARENT && option.child === CREDIT_CHILD_DEFAULT
  )
  if (creditDefault && !selectedCredit.value) {
    selectCredit(creditDefault)
  }
}

// ---------- Debit account (fixed) ----------
const debitAccountCode = computed(() => {
  const option = accountOptions.value.find(
    option => option.parent === DEBIT_PARENT && option.child === DEBIT_CHILD
  )
  return option?.code ?? ''
})
const debitAccountName = computed(() => {
  const option = accountOptions.value.find(
    option => option.parent === DEBIT_PARENT && option.child === DEBIT_CHILD
  )
  return option ? `${option.parent} - ${option.child}` : ''
})

// ---------- Credit account (autocomplete) ----------
const creditQuery = ref('')
const showCreditSuggestions = ref(false)
const selectedCredit = ref<AccountOption | null>(null)

function accountLabel(option: AccountOption): string {
  return `${option.parent} - ${option.child} (${option.code})`
}

const creditSuggestions = computed(() => {
  const q = creditQuery.value.trim().toLowerCase()
  const pool = accountOptions.value
  if (!q) return pool.slice(0, 12)
  return pool
    .filter(option =>
      option.parent.toLowerCase().includes(q) ||
      option.child.toLowerCase().includes(q) ||
      option.code.toLowerCase().includes(q)
    )
    .slice(0, 12)
})

function selectCredit(option: AccountOption) {
  selectedCredit.value = option
  creditQuery.value = accountLabel(option)
  showCreditSuggestions.value = false
}

function onCreditInput() {
  showCreditSuggestions.value = true
  if (selectedCredit.value && creditQuery.value !== accountLabel(selectedCredit.value)) {
    selectedCredit.value = null
  }
}

function clearCredit() {
  selectedCredit.value = null
  creditQuery.value = ''
}

const creditAccountName = computed(() =>
  selectedCredit.value ? `${selectedCredit.value.parent} - ${selectedCredit.value.child}` : ''
)

// ---------- Amounts & description ----------
const paidAmount = ref<number | null>(null)
const dueAmount = ref<number>(0)
const description = ref('')

// ---------- Submit ----------
const isSubmitting = ref(false)
const submitError = ref('')
const successMessage = ref('')

async function submitVoucher() {
  if (isSubmitting.value) return
  submitError.value = ''
  successMessage.value = ''

  if (
    !voucherDate.value ||
    !branchId.value ||
    !selectedSupplier.value ||
    !selectedCredit.value ||
    paidAmount.value === null ||
    paidAmount.value <= 0
  ) {
    submitError.value = t('requiredFields')
    return
  }

  const debitOption = accountOptions.value.find(
    option => option.parent === DEBIT_PARENT && option.child === DEBIT_CHILD
  )
  if (!debitOption) {
    submitError.value = t('requiredFields')
    return
  }

  isSubmitting.value = true
  try {
    const result = await post<PaymentVoucher>('/payment-vouchers', {
      voucher_date: voucherDate.value,
      branch_id: branchId.value,
      salesman_id: authStore.isSalesman ? authStore.user!.id : null,
      supplier_id: selectedSupplier.value.id,
      paid_amount: paidAmount.value,
      due_amount: dueAmount.value ?? 0,
      description: description.value.trim() || null,
      credit_account_code: selectedCredit.value.code,
      credit_account_name: creditAccountName.value
    })
    successMessage.value = `${result.voucher_no} — ${t('paymentVoucherSaved')}`
    paidAmount.value = null
    dueAmount.value = 0
    description.value = ''
    clearSupplier()
    clearCredit()
    applyDefaults()
  } catch (error) {
    submitError.value = apiErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}

onMounted(async () => {
  if (!supplierStore.isLoaded) await supplierStore.fetchSuppliers()
  if (!tenancyStore.isLoaded) await tenancyStore.fetchAll()
  await loadAccountLinks()
})
</script>