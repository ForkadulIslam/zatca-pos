<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import type { Invoice } from '~/types/order'
import HeaderNav from '~/components/HeaderNav.vue'
import ProductGrid from '~/components/pos/ProductGrid.vue'
import CartSidebar from '~/components/pos/CartSidebar.vue'
import CheckoutModal from '~/components/pos/CheckoutModal.vue'
import ReceiptModal from '~/components/pos/ReceiptModal.vue'
import DiscountModal from '~/components/pos/DiscountModal.vue'

const authStore = useAuthStore()
const cartStore = useCartStore()

// Protect POS screen - redirect to login if not logged in
onMounted(() => {
  if (!authStore.isAuthenticated) {
    navigateTo('/login')
  }
})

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
}
</script>

<template>
  <div class="h-screen w-screen flex flex-col overflow-hidden bg-slate-100">
    <!-- Top Navigation & Register Bar -->
    <HeaderNav />

    <!-- POS Main Split Work Area -->
    <main class="flex-1 flex overflow-hidden">
      <!-- Left / Center: Product Catalog & Search (Responsive Grid) -->
      <section class="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <ProductGrid />
      </section>

      <!-- Right: Real-time Shopping Cart & Barcode Scanner Area -->
      <section class="w-[360px] sm:w-[420px] lg:w-[460px] h-full shrink-0">
        <CartSidebar 
          @open-checkout="handleOpenCheckout" 
          @open-discount="isDiscountOpen = true"
        />
      </section>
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
