<script setup lang="ts">
import { ScanBarcode, Search, AlertCircle, CheckCircle2 } from 'lucide-vue-next'
import { useProductStore } from '~/stores/products'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'

const productStore = useProductStore()
const cartStore = useCartStore()
const { t, isRtl } = useLanguage()

const inputRef = ref<HTMLInputElement | null>(null)
const barcodeInput = ref('')
const feedbackMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

let feedbackTimeout: ReturnType<typeof setTimeout> | null = null

function triggerFeedback(type: 'success' | 'error', text: string) {
  if (feedbackTimeout) clearTimeout(feedbackTimeout)
  feedbackMessage.value = { type, text }
  feedbackTimeout = setTimeout(() => {
    feedbackMessage.value = null
  }, 2200)
}

function handleBarcodeSubmit() {
  const code = barcodeInput.value.trim()
  if (!code) return

  const product = productStore.findByBarcode(code)
  if (product) {
    if (product.stock_quantity <= 0) {
      triggerFeedback('error', isRtl.value ? `المنتج (${product.name_ar}) نفد من المخزون` : `(${product.name_en}) is out of stock`)
    } else {
      cartStore.addItem(product)
      const name = isRtl.value ? product.name_ar : product.name_en
      triggerFeedback('success', isRtl.value ? `تمت إضافة: ${name}` : `Added: ${name}`)
    }
    barcodeInput.value = ''
  } else {
    // If not exact barcode, check if there's an exact search match or filter product list
    triggerFeedback('error', isRtl.value ? `لم يتم العثور على باركود: ${code}` : `Barcode not found: ${code}`)
  }
}

// Global hotkey handler (F2 focuses barcode/search input)
function handleGlobalKeydown(e: KeyboardEvent) {
  if (e.key === 'F2') {
    e.preventDefault()
    inputRef.value?.focus()
  }
}

onMounted(() => {
  inputRef.value?.focus()
  window.addEventListener('keydown', handleGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
})
</script>

<template>
  <div class="relative w-full">
    <div class="relative flex items-center">
      <div class="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none text-slate-400">
        <ScanBarcode class="w-5 h-5 text-brand-600 animate-pulse" />
      </div>
      <input
        ref="inputRef"
        v-model="barcodeInput"
        type="text"
        :placeholder="t('scanBarcodePlaceholder')"
        class="w-full h-11 ps-11 pe-24 bg-white border-2 border-slate-200 focus:border-brand-500 rounded-xl text-sm font-medium shadow-sm transition-all focus:outline-none focus:ring-4 focus:ring-brand-500/10 placeholder:text-slate-400 font-mono"
        @keydown.enter.prevent="handleBarcodeSubmit"
      />
      <div class="absolute inset-y-0 end-0 flex items-center pe-2">
        <button
          type="button"
          @click="handleBarcodeSubmit"
          class="h-7 px-2.5 text-xs font-semibold bg-brand-50 text-brand-700 hover:bg-brand-100 rounded-lg border border-brand-200 transition-colors flex items-center space-x-1 rtl:space-x-reverse"
        >
          <span>Enter</span>
        </button>
      </div>
    </div>

    <!-- Scan feedback toast banner -->
    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="transform -translate-y-2 opacity-0"
      enter-to-class="transform translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform translate-y-0 opacity-100"
      leave-to-class="transform -translate-y-2 opacity-0"
    >
      <div
        v-if="feedbackMessage"
        class="absolute top-12 start-0 end-0 z-30 flex items-center space-x-2 rtl:space-x-reverse px-3 py-2 rounded-lg text-xs font-semibold shadow-lg"
        :class="feedbackMessage.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'"
      >
        <CheckCircle2 v-if="feedbackMessage.type === 'success'" class="w-4 h-4 shrink-0" />
        <AlertCircle v-else class="w-4 h-4 shrink-0" />
        <span class="truncate">{{ feedbackMessage.text }}</span>
      </div>
    </transition>
  </div>
</template>
