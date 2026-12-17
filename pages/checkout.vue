<script setup lang="ts">
import { 
  ArrowLeft, 
  ArrowRight, 
  ShoppingCart, 
  Banknote, 
  CreditCard, 
  Split, 
  Receipt,
  CornerDownLeft,
  Check,
  AlertCircle,
  UserRound
} from 'lucide-vue-next'
import { useCartStore } from '~/stores/cart'
import { useAuthStore } from '~/stores/auth'
import { useProductStore } from '~/stores/products'
import { useLanguage } from '~/composables/useLanguage'
import { toReceiptInvoice, useCheckout } from '~/composables/useCheckout'
import HeaderNav from '~/components/HeaderNav.vue'
import ReceiptModal from '~/components/pos/ReceiptModal.vue'
import CustomerSelectModal from '~/components/pos/CustomerSelectModal.vue'
import type { PaymentMethod, Invoice, PaymentDetails } from '~/types/order'

const cartStore = useCartStore()
const authStore = useAuthStore()
const productStore = useProductStore()
const { t, isRtl } = useLanguage()
const {
  tenancyStore,
  selectedSalesmanId,
  companySalesmen,
  resolvedSalesmanId,
  isSubmitting,
  submitError,
  ensureSalesmenLoaded,
  submitInvoice
} = useCheckout()

onMounted(() => {
  if (!authStore.isAuthenticated) {
    navigateTo('/login')
  } else if (cartStore.items.length === 0) {
    navigateTo('/')
  } else {
    ensureSalesmenLoaded()
  }
})

const isCustomerOpen = ref(false)
const selectedMethod = ref<PaymentMethod>('cash')
const cashTendered = ref<string>('')
const splitCashPart = ref<string>('')
const cardAuthRef = ref<string>('MADA-' + Math.floor(100000 + Math.random() * 900000))

const cashNotes = [10, 20, 50, 100, 200, 500]

const totalPayable = computed(() => cartStore.summary.grandTotal)

onMounted(() => {
  cashTendered.value = totalPayable.value.toFixed(2)
})

const numericTendered = computed(() => {
  if (selectedMethod.value === 'cash') {
    return parseFloat(cashTendered.value) || 0
  }
  return totalPayable.value
})

const changeDue = computed(() => {
  if (selectedMethod.value === 'cash') {
    const diff = numericTendered.value - totalPayable.value
    return diff > 0 ? Math.round(diff * 100) / 100 : 0
  }
  return 0
})

const splitCardPart = computed(() => {
  if (selectedMethod.value === 'split') {
    const cash = parseFloat(splitCashPart.value) || 0
    return Math.max(0, Math.round((totalPayable.value - cash) * 100) / 100)
  }
  return 0
})

const isPaymentValid = computed(() => {
  if (totalPayable.value <= 0) return false
  if (selectedMethod.value === 'cash') {
    return numericTendered.value >= totalPayable.value
  }
  if (selectedMethod.value === 'card') {
    return true
  }
  if (selectedMethod.value === 'split') {
    const cash = parseFloat(splitCashPart.value) || 0
    return cash > 0 && cash < totalPayable.value
  }
  return false
})

function setExactCash() {
  cashTendered.value = totalPayable.value.toFixed(2)
}

function addCashPreset(amount: number) {
  const current = parseFloat(cashTendered.value) || 0
  cashTendered.value = (current + amount).toFixed(2)
}

function handleNumpad(val: string) {
  if (val === 'C') {
    cashTendered.value = ''
    return
  }
  if (val === 'backspace') {
    cashTendered.value = cashTendered.value.slice(0, -1)
    return
  }
  if (val === '.' && cashTendered.value.includes('.')) return
  cashTendered.value = cashTendered.value + val
}

const completedInvoice = ref<Invoice | null>(null)
const isReceiptOpen = ref(false)

async function processPayment() {
  if (!isPaymentValid.value || isSubmitting.value) return

  const paymentDetails: PaymentDetails = {
    method: selectedMethod.value
  }

  if (selectedMethod.value === 'cash') {
    paymentDetails.cash_tendered = numericTendered.value
  } else if (selectedMethod.value === 'card') {
    paymentDetails.card_ref = cardAuthRef.value
  } else if (selectedMethod.value === 'split') {
    paymentDetails.cash_amount = parseFloat(splitCashPart.value) || 0
    paymentDetails.card_amount = splitCardPart.value
    paymentDetails.card_ref = cardAuthRef.value
  }

  const created = await submitInvoice(paymentDetails)
  if (!created) return

  completedInvoice.value = toReceiptInvoice(created, isRtl.value)
  isReceiptOpen.value = true
  void productStore.refreshCatalog()
}

function handleNewSale() {
  cartStore.clearCart()
  isReceiptOpen.value = false
  navigateTo('/')
}
</script>

<template>
  <div class="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 print:h-auto print:w-auto print:overflow-visible print:block print:bg-white">
    <HeaderNav class="print:hidden" />

    <!-- Checkout Main Content -->
    <main class="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center print:hidden">
      <div class="w-full max-w-5xl bg-white rounded-2xl shadow-md border border-slate-200 overflow-hidden flex flex-col my-auto">
        <!-- Header Bar -->
        <div class="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div class="flex items-center space-x-3 rtl:space-x-reverse">
            <button
              @click="navigateTo('/')"
              class="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <component :is="isRtl ? ArrowRight : ArrowLeft" class="w-5 h-5" />
            </button>
            <div>
              <h2 class="text-lg font-bold">{{ t('checkoutTitle') }}</h2>
              <p class="text-xs text-slate-400">{{ cartStore.summary.itemCount }} {{ t('items') }}</p>
            </div>
          </div>
        </div>

        <!-- Content Grid -->
        <div class="grid grid-cols-1 md:grid-cols-12 flex-1">
          <!-- Left: Payment Options (7 cols) -->
          <div class="md:col-span-7 p-6 border-b md:border-b-0 md:border-e border-slate-200 space-y-6">
            <!-- Tabs -->
            <div class="grid grid-cols-3 gap-2">
              <button
                @click="selectedMethod = 'cash'"
                class="flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all"
                :class="selectedMethod === 'cash' ? 'border-brand-600 bg-brand-50/50 text-brand-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'"
              >
                <Banknote class="w-6 h-6 mb-1 text-brand-600" />
                <span class="text-xs font-bold">{{ t('cash') }}</span>
              </button>

              <button
                @click="selectedMethod = 'card'"
                class="flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all"
                :class="selectedMethod === 'card' ? 'border-emerald-600 bg-emerald-50/50 text-emerald-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'"
              >
                <CreditCard class="w-6 h-6 mb-1 text-emerald-600" />
                <span class="text-xs font-bold">{{ t('card') }}</span>
              </button>

              <button
                @click="selectedMethod = 'split'"
                class="flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all"
                :class="selectedMethod === 'split' ? 'border-blue-600 bg-blue-50/50 text-blue-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'"
              >
                <Split class="w-6 h-6 mb-1 text-blue-600" />
                <span class="text-xs font-bold">{{ t('split') }}</span>
              </button>
            </div>

            <!-- Cash Input -->
            <div v-if="selectedMethod === 'cash'" class="space-y-4">
              <div class="flex justify-between items-center">
                <span class="text-xs font-bold text-slate-600">{{ t('tenderedAmount') }}</span>
                <button @click="setExactCash" class="text-xs font-bold text-brand-700 hover:underline">
                  {{ t('exactAmount') }}
                </button>
              </div>

              <div class="relative flex items-center">
                <input
                  v-model="cashTendered"
                  type="text"
                  class="w-full h-14 ps-4 pe-16 bg-slate-50 border-2 border-slate-300 focus:border-brand-500 rounded-xl text-2xl font-black text-slate-900 font-mono"
                />
                <span class="absolute end-4 font-bold text-sm text-slate-400">{{ t('sar') }}</span>
              </div>

              <!-- Quick notes -->
              <div class="grid grid-cols-6 gap-1.5">
                <button
                  v-for="note in cashNotes"
                  :key="note"
                  @click="addCashPreset(note)"
                  class="h-10 bg-slate-100 hover:bg-brand-50 hover:text-brand-700 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 transition-colors font-mono"
                >
                  +{{ note }}
                </button>
              </div>

              <!-- Numpad -->
              <div class="grid grid-cols-4 gap-1.5 pt-2">
                <button 
                  v-for="n in ['7','8','9','C','4','5','6','backspace','1','2','3','00','0','.']"
                  :key="n"
                  @click="handleNumpad(n)"
                  class="h-11 rounded-lg text-sm font-bold border transition-colors active:scale-95 flex items-center justify-center font-mono"
                  :class="n === 'C' ? 'bg-rose-50 text-rose-700 border-rose-200' : n === 'backspace' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'"
                >
                  <span v-if="n === 'backspace'">⌫</span>
                  <span v-else>{{ n }}</span>
                </button>
              </div>
            </div>

            <!-- Card Input -->
            <div v-else-if="selectedMethod === 'card'" class="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
              <CreditCard class="w-12 h-12 text-emerald-600 mx-auto mb-2" />
              <h4 class="font-bold text-slate-800">{{ isRtl ? 'جاهز للدفع عبر مدى' : 'Ready for Mada Payment' }}</h4>
              <p class="text-xs text-slate-500 mt-1">{{ isRtl ? 'مرر البطاقة على جهاز الدفع' : 'Tap customer card on payment terminal' }}</p>
            </div>

            <!-- Split Input -->
            <div v-else-if="selectedMethod === 'split'" class="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-3">
              <label class="block text-xs font-bold text-slate-700">{{ t('cashPart') }}</label>
              <input
                v-model="splitCashPart"
                type="text"
                placeholder="0.00"
                class="w-full h-11 px-3 bg-white border border-slate-300 rounded-lg text-lg font-bold font-mono"
              />
              <div class="flex justify-between text-xs font-bold text-blue-800 pt-2 border-t border-blue-200">
                <span>{{ t('cardPart') }}:</span>
                <span class="font-mono">{{ splitCardPart.toFixed(2) }} {{ t('sar') }}</span>
              </div>
            </div>
          </div>

          <!-- Right: Summary (5 cols) -->
          <div class="md:col-span-5 bg-slate-50 p-6 flex flex-col justify-between space-y-6">
            <div class="space-y-4">
              <button
                type="button"
                @click="isCustomerOpen = true"
                class="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border text-start transition-colors"
                :class="cartStore.customer
                  ? 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100/60'
                  : 'bg-white border-slate-200 hover:bg-slate-100'"
              >
                <span
                  class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  :class="cartStore.customer ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'"
                >
                  <UserRound class="w-4 h-4" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {{ t('posCustomer') }}
                  </span>
                  <span class="block text-xs font-bold truncate" :class="cartStore.customer ? 'text-emerald-800' : 'text-slate-700'">
                    {{ cartStore.customer?.name ?? t('walkInCustomer') }}
                  </span>
                </span>
                <span class="text-[10px] font-bold text-brand-700 shrink-0">
                  {{ t('changeCustomer') }}
                </span>
              </button>

              <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {{ isRtl ? 'الحساب الإجمالي' : 'Summary' }}
              </h3>

              <div class="space-y-2 text-xs text-slate-600">
                <div class="flex justify-between">
                  <span>{{ t('subtotalExclTax') }}</span>
                  <span class="font-mono font-semibold">{{ cartStore.summary.subtotal.toFixed(2) }} {{ t('sar') }}</span>
                </div>
                <div class="flex justify-between">
                  <span>
                    {{ t('vatRate') }}<span v-if="cartStore.vatLabel"> ({{ cartStore.vatLabel }})</span>
                  </span>
                  <span class="font-mono font-semibold">{{ cartStore.summary.taxAmount.toFixed(2) }} {{ t('sar') }}</span>
                </div>
                <div class="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-slate-900">
                  <span>{{ t('netPayable') }}</span>
                  <span class="font-mono text-brand-700 text-xl">{{ totalPayable.toFixed(2) }} {{ t('sar') }}</span>
                </div>
              </div>

              <!-- Change calculation -->
              <div 
                v-if="selectedMethod === 'cash'"
                class="p-4 rounded-xl border-2"
                :class="numericTendered >= totalPayable ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-900'"
              >
                <div class="text-xs font-bold uppercase mb-1">
                  {{ numericTendered >= totalPayable ? t('changeDue') : t('remainingToPay') }}
                </div>
                <div class="text-3xl font-black font-mono">
                  {{ (numericTendered >= totalPayable ? changeDue : (totalPayable - numericTendered)).toFixed(2) }}
                  <span class="text-sm font-bold">{{ t('sar') }}</span>
                </div>
              </div>
              <!-- Salesman Attribution -->
              <div v-if="authStore.isCompany" class="pt-2 space-y-1.5">
                <label for="page-checkout-salesman" class="block text-xs font-bold text-slate-600">
                  {{ t('salesmanRole') }}
                </label>
                <select
                  id="page-checkout-salesman"
                  v-model.number="selectedSalesmanId"
                  :disabled="tenancyStore.isLoading || companySalesmen.length === 0 || isSubmitting"
                  class="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-brand-500 disabled:opacity-60"
                >
                  <option :value="null" disabled>
                    {{ tenancyStore.isLoading ? '...' : t('salesmanRequired') }}
                  </option>
                  <option v-for="salesman in companySalesmen" :key="salesman.id" :value="salesman.id">
                    {{ salesman.code }} — {{ salesman.name }}
                  </option>
                </select>
                <p v-if="!tenancyStore.isLoading && companySalesmen.length === 0" class="text-[11px] font-semibold text-amber-700">
                  {{ t('noSalesmenForCheckout') }}
                </p>
              </div>

              <div
                v-else-if="authStore.user?.role === 'salesman'"
                class="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
              >
                <span class="flex items-center gap-1.5 text-slate-500 font-semibold">
                  <UserRound class="w-3.5 h-3.5 text-brand-600" />
                  <span>{{ t('salesmanRole') }}</span>
                </span>
                <span class="font-bold text-slate-800 truncate">
                  {{ authStore.user.name }}
                  <span class="font-mono text-[11px] text-slate-400">({{ authStore.user.code }})</span>
                </span>
              </div>
            </div>

            <!-- Action -->
            <div class="space-y-2">
              <div
                v-if="submitError"
                class="flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
              >
                <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
                <span>{{ submitError }}</span>
              </div>

              <button
                @click="processPayment"
                :disabled="!isPaymentValid || !resolvedSalesmanId || isSubmitting"
                class="w-full h-14 bg-brand-600 hover:bg-brand-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-black text-base shadow-lg shadow-brand-600/30 transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse"
              >
                <Receipt class="w-5 h-5" />
                <span>{{ isSubmitting ? (isRtl ? 'جارٍ حفظ الفاتورة...' : 'Saving invoice...') : t('completeSale') }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>

    <ReceiptModal
      :is-open="isReceiptOpen"
      :invoice="completedInvoice"
      @close="handleNewSale"
      @new-sale="handleNewSale"
    />

    <CustomerSelectModal
      :is-open="isCustomerOpen"
      @close="isCustomerOpen = false"
    />
  </div>
</template>
