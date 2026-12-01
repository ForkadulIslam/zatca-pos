<script setup lang="ts">
import { ShoppingCart } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import { useProductStore } from '~/stores/products'
import { useLanguage } from '~/composables/useLanguage'
import type { Invoice } from '~/types/order'
import HeaderNav from '~/components/HeaderNav.vue'
import ProductGrid from '~/components/pos/ProductGrid.vue'
import CartSidebar from '~/components/pos/CartSidebar.vue'
import CheckoutModal from '~/components/pos/CheckoutModal.vue'
import ReceiptModal from '~/components/pos/ReceiptModal.vue'
import DiscountModal from '~/components/pos/DiscountModal.vue'

const authStore = useAuthStore()
const cartStore = useCartStore()
const productStore = useProductStore()
const { t, isRtl } = useLanguage()

// Protect POS screen - redirect to login if not logged in
onMounted(() => {
  if (!authStore.isAuthenticated) {
    navigateTo('/login')
  }
  window.addEventListener('keydown', handleGlobalShortcuts)
  void productStore.fetchCatalog()
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalShortcuts)
})

function handleGlobalShortcuts(e: KeyboardEvent) {
  if (e.key === 'F8') {
    e.preventDefault()
    if (cartStore.items.length > 0 && confirm(t('confirmClearCart'))) {
      cartStore.clearCart()
    }
  }
}

// Responsive mobile view toggle ('catalog' | 'cart')
const mobileTab = ref<'catalog' | 'cart'>('catalog')

// Modals state
const isCheckoutOpen = ref(false)
const isReceiptOpen = ref(false)
const isDiscountOpen = ref(false)
const completedInvoice = ref<Invoice | null>(null)

function handleOpenCheckout() {
  if (cartStore.items.length === 0) return
  isCheckoutOpen.value = true
}

function handleSaleCompleted(invoice: Invoice) {
  completedInvoice.value = invoice
  isCheckoutOpen.value = false
  isReceiptOpen.value = true
}

function handleNewSale() {
  cartStore.clearCart()
  isReceiptOpen.value = false
  completedInvoice.value = null
  mobileTab.value = 'catalog'
}
</script>

<template>
  <div class="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 print:h-auto print:w-auto print:overflow-visible print:block print:bg-white">
    <!-- Top Navigation & Register Bar -->
    <HeaderNav class="print:hidden" />

    <!-- POS Main Split Work Area -->
    <main class="flex-1 flex overflow-hidden relative print:hidden">
      <!-- Left / Center: Product Catalog & Search (Responsive Grid) -->
      <section
        class="flex-1 flex-col min-w-0 h-full overflow-hidden"
        :class="mobileTab === 'catalog' ? 'flex' : 'hidden md:flex'"
      >
        <ProductGrid />
      </section>

      <!-- Right: Real-time Shopping Cart & Barcode Scanner Area -->
      <section
        class="w-full md:w-[390px] lg:w-[440px] xl:w-[470px] h-full shrink-0"
        :class="mobileTab === 'cart' ? 'block' : 'hidden md:block'"
      >
        <CartSidebar
          @open-checkout="handleOpenCheckout"
          @open-discount="isDiscountOpen = true"
          @back-to-products="mobileTab = 'catalog'"
        />
      </section>

      <!-- Mobile Floating Cart Bar (visible only on < md when viewing catalog) -->
      <div
        v-if="mobileTab === 'catalog'"
        class="md:hidden fixed bottom-3 inset-x-3 z-30"
      >
        <button
          @click="mobileTab = 'cart'"
          class="w-full h-14 px-4 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950 text-white rounded-2xl shadow-xl border border-white/10 flex items-center justify-between active:scale-[0.99] transition-transform"
        >
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center">
              <ShoppingCart class="w-4 h-4 text-white" />
            </div>
            <div class="text-start">
              <div class="text-xs font-bold">{{ t('cartTitle') }}</div>
              <div class="text-[11px] text-slate-300 tabular-nums">
                {{ cartStore.summary.itemCount }} {{ t('items') }}
              </div>
            </div>
          </div>

          <div class="text-end font-mono font-black text-base text-brand-400 tabular-nums">
            {{ cartStore.summary.grandTotal.toFixed(2) }}
            <span class="text-xs font-sans text-slate-300">{{ t('sar') }}</span>
          </div>
        </button>
      </div>
    </main>

    <!-- Modals -->
    <CheckoutModal
      :is-open="isCheckoutOpen"
      @close="isCheckoutOpen = false"
      @complete="handleSaleCompleted"
    />

    <ReceiptModal
      :is-open="isReceiptOpen"
      :invoice="completedInvoice"
      @close="isReceiptOpen = false"
      @new-sale="handleNewSale"
    />

    <DiscountModal
      :is-open="isDiscountOpen"
      @close="isDiscountOpen = false"
    />
  </div>
</template>
