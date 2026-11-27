<script setup lang="ts">
import { CreditCard, Tag, ArrowRight, ArrowLeft } from 'lucide-vue-next'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'

const cartStore = useCartStore()
const { t, isRtl } = useLanguage()

const emit = defineEmits<{
  (e: 'checkout'): void
  (e: 'open-discount'): void
}>()

// Global hotkeys (F9 for checkout, F8 for clear)
function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'F9') {
    e.preventDefault()
    if (cartStore.items.length > 0) {
      emit('checkout')
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="p-3.5 bg-slate-50 border-t border-slate-200 shrink-0 space-y-3">
    <!-- Breakdown -->
    <div class="space-y-1.5 text-xs text-slate-600">
      <div class="flex justify-between items-center">
        <span>{{ t('subtotalExclTax') }}</span>
        <span class="font-mono font-semibold">{{ cartStore.summary.subtotal.toFixed(2) }} {{ t('sar') }}</span>
      </div>

      <div class="flex justify-between items-center text-slate-500">
        <span class="flex items-center space-x-1 rtl:space-x-reverse">
          <span>{{ t('vatRate') }}</span>
        </span>
        <span class="font-mono font-semibold">{{ cartStore.summary.taxAmount.toFixed(2) }} {{ t('sar') }}</span>
      </div>

      <div v-if="cartStore.summary.discountTotal > 0" class="flex justify-between items-center text-rose-600 font-semibold">
        <span class="flex items-center space-x-1 rtl:space-x-reverse">
          <Tag class="w-3 h-3" />
          <span>{{ t('discountTotal') }}</span>
        </span>
        <span class="font-mono">-{{ cartStore.summary.discountTotal.toFixed(2) }} {{ t('sar') }}</span>
      </div>
    </div>

    <!-- Grand Total Highlight -->
    <div class="flex justify-between items-center pt-2.5 border-t border-slate-200">
      <div>
        <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
          {{ t('netPayable') }}
        </div>
        <div class="text-[10px] text-slate-400">
          {{ isRtl ? 'شامل ضريبة القيمة المضافة' : 'Including 15% VAT' }}
        </div>
      </div>
      <div class="text-2xl font-black text-brand-700 font-mono tracking-tight">
        {{ cartStore.summary.grandTotal.toFixed(2) }}
        <span class="text-xs font-bold text-slate-600">{{ t('sar') }}</span>
      </div>
    </div>

    <!-- Actions: Apply discount button & Primary Checkout Button -->
    <div class="flex items-center gap-2">
      <button
        @click="emit('open-discount')"
        :disabled="cartStore.items.length === 0"
        class="h-12 px-3 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 rounded-xl text-xs font-bold text-slate-700 transition-colors flex items-center justify-center shrink-0"
        :title="t('applyDiscount')"
      >
        <Tag class="w-4 h-4 text-slate-500" />
      </button>

      <button
        @click="emit('checkout')"
        :disabled="cartStore.items.length === 0"
        class="flex-1 h-12 bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-black text-sm shadow-md shadow-brand-600/25 transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse"
      >
        <CreditCard class="w-5 h-5" />
        <span>{{ t('checkoutBtn') }}</span>
        <component :is="isRtl ? ArrowLeft : ArrowRight" class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
