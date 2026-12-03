<script setup lang="ts">
import { X, Tag, Percent, DollarSign, Check } from 'lucide-vue-next'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const cartStore = useCartStore()
const { t, isRtl } = useLanguage()

const discountType = ref<'fixed' | 'percent'>('fixed')
const discountValue = ref<string>('')

function applyDiscount() {
  const val = parseFloat(discountValue.value) || 0
  if (val <= 0) {
    cartStore.setOrderDiscount(0)
    emit('close')
    return
  }

  let finalSar = val
  if (discountType.value === 'percent') {
    // Percent of the cart total before the order discount (item discounts already applied).
    finalSar = Math.round(cartStore.summary.grossTotal * (val / 100) * 100) / 100
  }

  // The store clamps the discount to the cart value.
  cartStore.setOrderDiscount(finalSar)
  emit('close')
}

function clearDiscount() {
  cartStore.setOrderDiscount(0)
  discountValue.value = ''
  emit('close')
}
</script>

<template>
  <div 
    v-if="isOpen"
    data-scanner-ignore
    class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in"
  >
    <div class="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
      <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
        <div class="flex items-center space-x-2 rtl:space-x-reverse font-bold text-sm">
          <Tag class="w-4 h-4 text-brand-400" />
          <span>{{ isRtl ? 'إضافة خصم على الفاتورة' : 'Apply Order Discount' }}</span>
        </div>
        <button @click="emit('close')" class="text-slate-400 hover:text-white">
          <X class="w-5 h-5" />
        </button>
      </div>

      <div class="p-4 sm:p-5 space-y-4">
        <!-- Type switch: Fixed SAR or Percent -->
        <div class="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
          <button
            @click="discountType = 'fixed'"
            class="py-2 text-xs font-bold rounded-lg transition-all"
            :class="discountType === 'fixed' ? 'bg-white shadow text-slate-800' : 'text-slate-500'"
          >
            {{ isRtl ? 'مبلغ ثابت (ر.س)' : 'Fixed SAR' }}
          </button>
          <button
            @click="discountType = 'percent'"
            class="py-2 text-xs font-bold rounded-lg transition-all"
            :class="discountType === 'percent' ? 'bg-white shadow text-slate-800' : 'text-slate-500'"
          >
            {{ isRtl ? 'نسبة مئوية (%)' : 'Percentage (%)' }}
          </button>
        </div>

        <div>
          <label class="block text-xs font-bold text-slate-600 mb-1">
            {{ discountType === 'fixed' ? (isRtl ? 'قيمة الخصم بالريال' : 'Discount in SAR') : (isRtl ? 'نسبة الخصم' : 'Discount Percentage') }}
          </label>
          <div class="relative flex items-center">
            <input
              v-model="discountValue"
              type="number"
              min="0"
              placeholder="0"
              class="w-full h-12 ps-4 pe-14 bg-slate-50 border border-slate-300 rounded-xl text-xl font-bold font-mono focus:outline-none focus:border-brand-500"
              @keydown.enter="applyDiscount"
            />
            <span class="absolute end-4 text-xs font-bold text-slate-400 font-mono">
              {{ discountType === 'fixed' ? t('sar') : '%' }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <button
            @click="applyDiscount"
            class="flex-1 h-11 bg-brand-600 hover:bg-brand-500 text-white rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center space-x-1 rtl:space-x-reverse"
          >
            <Check class="w-4 h-4" />
            <span>{{ isRtl ? 'تطبيق الخصم' : 'Apply Discount' }}</span>
          </button>

          <button
            v-if="cartStore.cartDiscount > 0"
            @click="clearDiscount"
            class="h-11 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition-colors"
          >
            {{ isRtl ? 'إلغاء الخصم' : 'Remove' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
