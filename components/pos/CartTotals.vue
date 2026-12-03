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
  <div class="p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 bg-gradient-to-b from-slate-50 to-white border-t border-slate-200 shrink-0 space-y-2.5 sm:space-y-3">
    <!-- Breakdown -->
    <div class="space-y-1.5 text-xs text-slate-600 px-1">
      <div class="flex justify-between items-center">
        <span>{{ t('subtotalExclTax') }}</span>
        <span class="font-mono font-semibold tabular-nums">{{ cartStore.summary.subtotal.toFixed(2) }} {{ t('sar') }}</span>
      </div>

      <div class="flex justify-between items-center text-slate-500">
        <span>
          {{ t('vatRate') }}<span v-if="cartStore.vatLabel"> ({{ cartStore.vatLabel }})</span>
        </span>
        <span class="font-mono font-semibold tabular-nums">{{ cartStore.summary.taxAmount.toFixed(2) }} {{ t('sar') }}</span>
      </div>

      <div v-if="cartStore.summary.discountTotal > 0" class="flex justify-between items-center text-rose-600 font-semibold">
        <span class="flex items-center gap-1">
          <Tag class="w-3 h-3" />
          <span>{{ t('discountTotal') }}</span>
        </span>
        <span class="font-mono tabular-nums">-{{ cartStore.summary.discountTotal.toFixed(2) }} {{ t('sar') }}</span>
      </div>
    </div>

    <!-- Grand Total Highlight Card -->
    <div class="flex justify-between items-center gap-2 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50/70 to-emerald-50/40 border border-emerald-200/80 shadow-sm">
      <div>
        <div class="text-xs font-extrabold text-emerald-950 uppercase tracking-wide">
          {{ t('netPayable') }}
        </div>
        <div class="text-[10px] text-emerald-700/80 font-medium">
          {{ t('vatIncluded') }}
        </div>
      </div>
      <div class="text-xl sm:text-3xl font-black text-emerald-700 font-mono tracking-tight tabular-nums whitespace-nowrap">
        {{ cartStore.summary.grandTotal.toFixed(2) }}
        <span class="text-xs font-bold text-emerald-600 font-sans">{{ t('sar') }}</span>
      </div>
    </div>

    <!-- Actions: Apply discount button & Primary Checkout Button -->
    <div class="flex items-center gap-2">
      <button
        @click="emit('open-discount')"
        :disabled="cartStore.items.length === 0"
        class="h-12 px-3.5 bg-white border border-slate-200 hover:border-amber-300 hover:bg-amber-50 disabled:opacity-40 rounded-xl text-xs font-bold text-slate-700 transition-colors flex items-center justify-center shrink-0 shadow-sm"
        :title="t('applyDiscount')"
      >
        <Tag class="w-4 h-4 text-amber-600" />
      </button>

      <button
        @click="emit('checkout')"
        :disabled="cartStore.items.length === 0"
        class="flex-1 h-12 bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-black text-sm shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2"
      >
        <CreditCard class="w-5 h-5" />
        <span>{{ t('checkoutBtn') }}</span>
        <component :is="isRtl ? ArrowLeft : ArrowRight" class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
