<script setup lang="ts">
import { ScanBarcode } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import { useBarcodeScanner } from '~/composables/useBarcodeScanner'

const { t } = useLanguage()
const { submitBarcode } = useBarcodeScanner()

const inputRef = ref<HTMLInputElement | null>(null)
const barcodeInput = ref('')
const isSubmitting = ref(false)

async function handleBarcodeSubmit() {
  const code = barcodeInput.value.trim()
  if (!code || isSubmitting.value) return

  isSubmitting.value = true
  try {
    await submitBarcode(code)
  } finally {
    barcodeInput.value = ''
    isSubmitting.value = false
    // Keep the wedge target ready for the next trigger pull.
    inputRef.value?.focus()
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
      <div class="absolute inset-y-0 start-0 flex items-center ps-3 sm:ps-3.5 pointer-events-none text-slate-400">
        <ScanBarcode class="w-4 h-4 sm:w-5 sm:h-5 text-brand-600 animate-pulse" />
      </div>
      <input
        ref="inputRef"
        v-model="barcodeInput"
        type="text"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        :placeholder="t('scanBarcodePlaceholder')"
        class="w-full h-10 sm:h-11 ps-9 sm:ps-11 pe-16 sm:pe-24 bg-white border-2 border-slate-200 focus:border-brand-500 rounded-xl text-xs sm:text-sm font-medium shadow-sm transition-all focus:outline-none focus:ring-4 focus:ring-brand-500/10 placeholder:text-slate-400 font-mono"
        @keydown.enter.prevent="handleBarcodeSubmit"
      />
      <div class="absolute inset-y-0 end-0 flex items-center pe-2">
        <button
          type="button"
          @click="handleBarcodeSubmit"
          class="h-7 px-2 sm:px-2.5 text-[11px] sm:text-xs font-semibold bg-brand-50 text-brand-700 hover:bg-brand-100 rounded-lg border border-brand-200 transition-colors flex items-center space-x-1 rtl:space-x-reverse"
        >
          <span>Enter</span>
        </button>
      </div>
    </div>
  </div>
</template>
