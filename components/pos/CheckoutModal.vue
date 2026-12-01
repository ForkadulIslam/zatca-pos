<script setup lang="ts">
import { 
  X, 
  Banknote, 
  CreditCard, 
  Split, 
  Check, 
  ArrowRight, 
  ArrowLeft,
  Receipt,
  Calculator,
  CornerDownLeft
} from 'lucide-vue-next'
import { useCartStore } from '~/stores/cart'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import type { PaymentMethod, Invoice, PaymentDetails } from '~/types/order'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'complete', invoice: Invoice): void
}>()

const cartStore = useCartStore()
const authStore = useAuthStore()
const { t, isRtl } = useLanguage()

const selectedMethod = ref<PaymentMethod>('cash')
const cashTendered = ref<string>('')
const splitCashPart = ref<string>('')
const cardAuthRef = ref<string>('MADA-' + Math.floor(100000 + Math.random() * 900000))

// Presets for quick cash buttons in Saudi Riyals
const cashNotes = [10, 20, 50, 100, 200, 500]

const totalPayable = computed(() => cartStore.summary.grandTotal)

// Numerical amount tendered
const numericTendered = computed(() => {
  if (selectedMethod.value === 'cash') {
    return parseFloat(cashTendered.value) || 0
  }
  if (selectedMethod.value === 'split') {
    return parseFloat(splitCashPart.value) || 0
  }
  return totalPayable.value
})

// Change due or remaining balance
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
    if (selectedMethod.value === 'cash') cashTendered.value = ''
    if (selectedMethod.value === 'split') splitCashPart.value = ''
    return
  }
  if (val === 'backspace') {
    if (selectedMethod.value === 'cash') cashTendered.value = cashTendered.value.slice(0, -1)
    if (selectedMethod.value === 'split') splitCashPart.value = splitCashPart.value.slice(0, -1)
    return
  }

  const target = selectedMethod.value === 'cash' ? cashTendered : splitCashPart
  if (val === '.' && target.value.includes('.')) return
  target.value = target.value + val
}

function processPayment() {
  if (!isPaymentValid.value) return

  const paymentDetails: PaymentDetails = {
    method: selectedMethod.value
  }

  if (selectedMethod.value === 'cash') {
    paymentDetails.cash_tendered = numericTendered.value
    paymentDetails.cash_change = changeDue.value
  } else if (selectedMethod.value === 'card') {
    paymentDetails.card_amount = totalPayable.value
    paymentDetails.card_ref = cardAuthRef.value
  } else if (selectedMethod.value === 'split') {
    paymentDetails.cash_amount = parseFloat(splitCashPart.value) || 0
    paymentDetails.card_amount = splitCardPart.value
    paymentDetails.card_ref = cardAuthRef.value
  }

  const invoiceNumber = 'INV-' + new Date().getFullYear() + '-' + Math.floor(100000 + Math.random() * 900000)

  const invoice: Invoice = {
    id: 'inv_' + Date.now(),
    invoice_number: invoiceNumber,
    created_at: new Date().toISOString(),
    cashier_name: authStore.currentCashier?.name_ar || 'الكاشير',
    cashier_id: authStore.currentCashier?.id || 'csh-01',
    branch_name_en: authStore.currentCashier?.branch_name_en || 'Sulaimaniyah Branch',
    branch_name_ar: authStore.currentCashier?.branch_name_ar || 'فرع السليمانية',
    vat_number: '300078912300003',
    items: JSON.parse(JSON.stringify(cartStore.items)),
    subtotal: cartStore.summary.subtotal,
    tax_amount: cartStore.summary.taxAmount,
    discount_amount: cartStore.summary.discountTotal,
    grand_total: cartStore.summary.grandTotal,
    payment: paymentDetails
  }

  emit('complete', invoice)
}

// Reset state when opening
watch(() => props.isOpen, (open) => {
  if (open) {
    selectedMethod.value = 'cash'
    cashTendered.value = totalPayable.value.toFixed(2) // Default to exact cash
    splitCashPart.value = ''
    cardAuthRef.value = 'MADA-' + Math.floor(100000 + Math.random() * 900000)
  }
})

// Hotkeys inside modal
function handleModalKeydown(e: KeyboardEvent) {
  if (!props.isOpen) return
  if (e.key === 'Escape') {
    emit('close')
  } else if (e.key === 'Enter') {
    if (isPaymentValid.value) {
      processPayment()
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleModalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleModalKeydown)
})
</script>

<template>
  <div 
    v-if="isOpen"
    class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
  >
    <div class="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-200">
      <!-- Modal Header -->
      <div class="px-6 py-4 bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 text-white flex items-center justify-between shrink-0">
        <div class="flex items-center space-x-3 rtl:space-x-reverse">
          <div class="w-9 h-9 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center">
            <Receipt class="w-5 h-5" />
          </div>
          <div>
            <h2 class="text-lg font-bold">{{ t('checkoutTitle') }}</h2>
            <p class="text-xs text-slate-400">
              {{ cartStore.summary.itemCount }} {{ t('items') }} • {{ isRtl ? 'فاتورة ضريبية مبسطة' : 'Simplified Tax Invoice' }}
            </p>
          </div>
        </div>

        <button 
          @click="emit('close')"
          class="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Modal Body (Two-Column Layout) -->
      <div class="grid grid-cols-1 md:grid-cols-12 flex-1 overflow-y-auto">
        <!-- Left Column: Payment Methods & Input (7 cols) -->
        <div class="md:col-span-7 p-6 border-b md:border-b-0 md:border-e border-slate-200 space-y-5">
          <!-- Payment Method Selector Tabs -->
          <div>
            <label class="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              {{ t('selectPaymentMethod') }}
            </label>
            <div class="grid grid-cols-3 gap-2">
              <!-- Cash -->
              <button
                @click="selectedMethod = 'cash'"
                class="flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all"
                :class="selectedMethod === 'cash' 
                  ? 'border-brand-600 bg-brand-50/50 text-brand-900 shadow-sm' 
                  : 'border-slate-200 hover:bg-slate-50 text-slate-600'"
              >
                <Banknote class="w-6 h-6 mb-1" :class="selectedMethod === 'cash' ? 'text-brand-600' : 'text-slate-400'" />
                <span class="text-xs font-bold">{{ t('cash') }}</span>
              </button>

              <!-- Mada / Card -->
              <button
                @click="selectedMethod = 'card'"
                class="flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all"
                :class="selectedMethod === 'card' 
                  ? 'border-emerald-600 bg-emerald-50/50 text-emerald-900 shadow-sm' 
                  : 'border-slate-200 hover:bg-slate-50 text-slate-600'"
              >
                <CreditCard class="w-6 h-6 mb-1" :class="selectedMethod === 'card' ? 'text-emerald-600' : 'text-slate-400'" />
                <span class="text-xs font-bold">{{ t('card') }}</span>
              </button>

              <!-- Split -->
              <button
                @click="selectedMethod = 'split'"
                class="flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all"
                :class="selectedMethod === 'split' 
                  ? 'border-blue-600 bg-blue-50/50 text-blue-900 shadow-sm' 
                  : 'border-slate-200 hover:bg-slate-50 text-slate-600'"
              >
                <Split class="w-6 h-6 mb-1" :class="selectedMethod === 'split' ? 'text-blue-600' : 'text-slate-400'" />
                <span class="text-xs font-bold">{{ t('split') }}</span>
              </button>
            </div>
          </div>

          <!-- Cash Payment Interface -->
          <div v-if="selectedMethod === 'cash'" class="space-y-4 animate-fade-in">
            <!-- Cash Input Display -->
            <div>
              <div class="flex justify-between items-center mb-1">
                <span class="text-xs font-bold text-slate-600">{{ t('tenderedAmount') }}</span>
                <button 
                  @click="setExactCash"
                  class="text-xs font-bold text-brand-700 hover:underline flex items-center space-x-1 rtl:space-x-reverse"
                >
                  <Check class="w-3.5 h-3.5" />
                  <span>{{ t('exactAmount') }}</span>
                </button>
              </div>

              <div class="relative flex items-center">
                <input
                  v-model="cashTendered"
                  type="text"
                  class="w-full h-14 ps-4 pe-16 bg-slate-50 border-2 border-slate-300 focus:border-brand-500 rounded-xl text-2xl font-black text-slate-900 font-mono tracking-wide focus:outline-none focus:ring-4 focus:ring-brand-500/10"
                  placeholder="0.00"
                />
                <span class="absolute end-4 font-bold text-sm text-slate-400">{{ t('sar') }}</span>
              </div>
            </div>

            <!-- Saudi Riyal Quick Currency Buttons -->
            <div>
              <div class="text-[11px] font-bold text-slate-400 mb-1.5 uppercase">
                {{ isRtl ? 'فئات الريال السعودي السريعة' : 'Quick SAR Notes' }}
              </div>
              <div class="grid grid-cols-6 gap-1.5">
                <button
                  v-for="note in cashNotes"
                  :key="note"
                  @click="addCashPreset(note)"
                  class="h-10 bg-slate-100 hover:bg-brand-50 hover:text-brand-700 border border-slate-200 hover:border-brand-300 rounded-lg text-xs font-bold text-slate-700 transition-colors active:scale-95 flex items-center justify-center font-mono"
                >
                  +{{ note }}
                </button>
              </div>
            </div>

            <!-- Virtual Numpad for Touchscreen Cashiers -->
            <div class="grid grid-cols-4 gap-1.5 pt-2">
              <button 
                v-for="n in ['7','8','9','C','4','5','6','backspace','1','2','3','00','0','.']"
                :key="n"
                @click="handleNumpad(n)"
                class="h-11 rounded-lg text-sm font-bold border transition-colors active:scale-95 flex items-center justify-center font-mono"
                :class="n === 'C' ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' : n === 'backspace' ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100' : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'"
              >
                <span v-if="n === 'backspace'">⌫</span>
                <span v-else>{{ n }}</span>
              </button>
            </div>
          </div>

          <!-- Mada Card Interface -->
          <div v-else-if="selectedMethod === 'card'" class="space-y-4 py-4 text-center animate-fade-in">
            <div class="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col items-center">
              <div class="w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30 mb-3">
                <CreditCard class="w-8 h-8" />
              </div>
              <h3 class="text-base font-bold text-slate-800">
                {{ isRtl ? 'الدفع بواسطة شبكة مدى / البطاقة المصرفية' : 'Pay with Mada / Debit Card' }}
              </h3>
              <p class="text-xs text-slate-500 max-w-sm mt-1">
                {{ isRtl ? 'يرجى تمرير أو إدخال بطاقة العميل في جهاز نقاط البيع (POS Terminal)' : 'Please tap or insert card on POS payment terminal' }}
              </p>
              <div class="mt-4 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 font-mono text-xs font-bold text-emerald-800 flex items-center space-x-2 rtl:space-x-reverse">
                <span>{{ isRtl ? 'رمز العملية المرجعي:' : 'Auth Reference:' }}</span>
                <span class="text-brand-700">{{ cardAuthRef }}</span>
              </div>
            </div>
          </div>

          <!-- Split Payment Interface -->
          <div v-else-if="selectedMethod === 'split'" class="space-y-4 animate-fade-in">
            <div class="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  {{ t('cashPart') }}
                </label>
                <div class="relative flex items-center">
                  <input
                    v-model="splitCashPart"
                    type="text"
                    placeholder="0.00"
                    class="w-full h-11 ps-3 pe-14 bg-white border border-slate-300 rounded-lg text-lg font-bold font-mono focus:outline-none focus:border-blue-500"
                  />
                  <span class="absolute end-3 text-xs font-bold text-slate-400">{{ t('sar') }}</span>
                </div>
              </div>

              <div class="pt-2 border-t border-blue-200/60 flex justify-between items-center text-xs">
                <span class="font-bold text-slate-600">{{ t('cardPart') }} (مدى):</span>
                <span class="font-mono font-black text-sm text-blue-700">
                  {{ splitCardPart.toFixed(2) }} {{ t('sar') }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column: Order Summary & Change Calculation (5 cols) -->
        <div class="md:col-span-5 bg-slate-50 p-6 flex flex-col justify-between space-y-6">
          <div class="space-y-4">
            <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {{ isRtl ? 'ملخص الحساب والضرائب' : 'Order Calculation' }}
            </h3>

            <!-- Bill breakdown list -->
            <div class="space-y-2 text-xs text-slate-600">
              <div class="flex justify-between items-center">
                <span>{{ t('subtotalExclTax') }}</span>
                <span class="font-mono font-semibold">{{ cartStore.summary.subtotal.toFixed(2) }} {{ t('sar') }}</span>
              </div>
              <div class="flex justify-between items-center">
                <span>
                  {{ t('vatRate') }}<span v-if="cartStore.vatLabel"> ({{ cartStore.vatLabel }})</span>
                </span>
                <span class="font-mono font-semibold">{{ cartStore.summary.taxAmount.toFixed(2) }} {{ t('sar') }}</span>
              </div>
              <div v-if="cartStore.summary.discountTotal > 0" class="flex justify-between items-center text-rose-600 font-semibold">
                <span>{{ t('discountTotal') }}</span>
                <span class="font-mono">-{{ cartStore.summary.discountTotal.toFixed(2) }} {{ t('sar') }}</span>
              </div>
              <div class="flex justify-between items-center pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                <span>{{ t('netPayable') }}</span>
                <span class="font-mono text-base text-brand-700">{{ totalPayable.toFixed(2) }} {{ t('sar') }}</span>
              </div>
            </div>

            <!-- Dynamic Change Due or Balance Indicator -->
            <div 
              v-if="selectedMethod === 'cash'"
              class="p-4 rounded-xl border-2 transition-all mt-4"
              :class="numericTendered >= totalPayable 
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900' 
                : 'bg-rose-50 border-rose-300 text-rose-900'"
            >
              <div class="text-xs font-bold uppercase tracking-wider mb-1">
                {{ numericTendered >= totalPayable ? t('changeDue') : t('remainingToPay') }}
              </div>
              <div class="text-3xl font-black font-mono">
                {{ (numericTendered >= totalPayable ? changeDue : (totalPayable - numericTendered)).toFixed(2) }}
                <span class="text-sm font-bold">{{ t('sar') }}</span>
              </div>
              <p class="text-[11px] mt-1 opacity-80">
                {{ numericTendered >= totalPayable 
                  ? (isRtl ? 'قم بإرجاع هذا المبلغ إلى العميل نقداً' : 'Return this change to customer') 
                  : (isRtl ? 'المبلغ المستلم أقل من قيمة الفاتورة' : 'Tendered amount is insufficient') }}
              </p>
            </div>
          </div>

          <!-- Bottom Action Buttons -->
          <div class="space-y-2 pt-4">
            <button
              @click="processPayment"
              :disabled="!isPaymentValid"
              class="w-full h-14 bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-black text-base shadow-lg shadow-brand-600/30 transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse"
            >
              <Receipt class="w-5 h-5" />
              <span>{{ t('completeSale') }}</span>
              <CornerDownLeft class="w-4 h-4 text-brand-200" />
            </button>

            <button
              @click="emit('close')"
              class="w-full h-10 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 rounded-xl transition-colors"
            >
              {{ t('cancel') }} (Esc)
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
