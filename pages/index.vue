<script setup lang="ts">
import { ShoppingCart, CheckCircle2, AlertCircle, Pencil, X } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import { useProductStore } from '~/stores/products'
import { useLanguage } from '~/composables/useLanguage'
import { useBarcodeScanner } from '~/composables/useBarcodeScanner'
import type { Invoice, ServerInvoice } from '~/types/order'
import type { Customer } from '~/types/customer'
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
const route = useRoute()
const { get } = useApi()
const editError = ref<string | null>(null)

// Hardware scanner (keyboard wedge): scans are caught even without focus.
const { feedback: scanFeedback, startListening, stopListening } = useBarcodeScanner()

// Protect POS screen - redirect to login if not logged in
onMounted(() => {
  if (!authStore.isAuthenticated) {
    navigateTo('/login')
  }
  window.addEventListener('keydown', handleGlobalShortcuts)
  startListening()
  void productStore.fetchCatalog()
  void loadEditingInvoice()
})

/** Opens `/?edit=<id>` from the POS report with the saved invoice loaded. */
async function loadEditingInvoice() {
  if (!authStore.isAuthenticated) return

  const raw = route.query.edit
  const editId = Number(Array.isArray(raw) ? raw[0] : raw)
  if (!Number.isInteger(editId) || editId <= 0) return

  try {
    const invoice = await get<ServerInvoice>(`/invoices/${editId}`)
    cartStore.loadInvoiceForEdit(invoice)
    if (invoice.customer_id) {
      try {
        const customer = await get<Customer>(`/customers/${invoice.customer_id}`)
        cartStore.setCustomer(customer)
      } catch {
        cartStore.setCustomer(null)
      }
    } else {
      cartStore.setCustomer(null)
    }
    mobileTab.value = 'cart'
  } catch (error) {
    editError.value = apiErrorMessage(error)
  }
}

function cancelEdit() {
  cartStore.clearCart()
  editError.value = null
  void navigateTo('/', { replace: true })
}

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalShortcuts)
  stopListening()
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
  // Stock changed on the server; keep the grid and next scan in step.
  void productStore.refreshCatalog()
}

function handleNewSale() {
  cartStore.clearCart()
  isReceiptOpen.value = false
  completedInvoice.value = null
  mobileTab.value = 'catalog'
}
</script>

<template>
  <div class="h-[var(--app-h)] w-full flex flex-col overflow-hidden bg-slate-100 print:h-auto print:w-auto print:overflow-visible print:block print:bg-white">
    <!-- Top Navigation & Register Bar -->
    <HeaderNav class="print:hidden" />

    <!-- Editing a saved POS invoice -->
    <div
      v-if="cartStore.editingInvoice || editError"
      data-scanner-ignore
      class="print:hidden shrink-0 px-3 sm:px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 flex items-center justify-between gap-2 flex-wrap"
    >
      <div v-if="cartStore.editingInvoice" class="flex items-center gap-2 min-w-0 text-xs font-bold">
        <Pencil class="w-4 h-4 text-amber-700 shrink-0" />
        <span class="truncate">{{ t('editingInvoice') }}</span>
        <span class="font-mono" dir="ltr">{{ cartStore.editingInvoice.invoice_number }}</span>
      </div>
      <div v-else class="text-xs font-semibold truncate">
        {{ t('editInvoiceError') }}: {{ editError }}
      </div>
      <button
        @click="cancelEdit"
        class="h-8 px-2.5 rounded-lg border border-amber-300 text-amber-800 hover:bg-amber-100 text-xs font-bold flex items-center gap-1 shrink-0"
      >
        <X class="w-3.5 h-3.5" />
        <span>{{ t('cancelEdit') }}</span>
      </button>
    </div>

    <!-- POS Main Split Work Area -->
    <main class="flex-1 min-h-0 flex overflow-hidden relative print:hidden">
      <!-- Left / Center: Product Catalog & Search (Responsive Grid) -->
      <section
        class="flex-1 min-h-0 flex-col min-w-0 h-full overflow-hidden"
        :class="mobileTab === 'catalog' ? 'flex' : 'hidden md:flex'"
      >
        <ProductGrid />
      </section>

      <!-- Right: Real-time Shopping Cart & Barcode Scanner Area -->
      <section
        class="w-full md:w-[390px] lg:w-[440px] xl:w-[470px] h-full min-h-0 shrink-0"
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
        class="md:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-30"
      >
        <button
          @click="mobileTab = 'cart'"
          class="w-full h-14 px-3 sm:px-4 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950 text-white rounded-2xl shadow-xl border border-white/10 flex items-center justify-between gap-2 min-w-0 active:scale-[0.99] transition-transform"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center">
              <ShoppingCart class="w-4 h-4 text-white" />
            </div>
            <div class="text-start min-w-0">
              <div class="text-xs font-bold truncate">{{ t('cartTitle') }}</div>
              <div class="text-[11px] text-slate-300 tabular-nums truncate">
                {{ cartStore.summary.itemCount }} {{ t('items') }}
              </div>
            </div>
          </div>

          <div class="text-end font-mono font-black text-base text-brand-400 tabular-nums shrink-0">
            {{ cartStore.summary.grandTotal.toFixed(2) }}
            <span class="text-xs font-sans text-slate-300">{{ t('sar') }}</span>
          </div>
        </button>
      </div>
    </main>

    <!-- Scanner feedback (visible on any screen size, also when the cart is collapsed) -->
    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="transform -translate-y-2 opacity-0"
      enter-to-class="transform translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform translate-y-0 opacity-100"
      leave-to-class="transform -translate-y-2 opacity-0"
    >
      <div
        v-if="scanFeedback"
        class="fixed top-16 sm:top-4 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white shadow-xl"
        :class="scanFeedback.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'"
      >
        <CheckCircle2 v-if="scanFeedback.type === 'success'" class="w-4 h-4 shrink-0" />
        <AlertCircle v-else class="w-4 h-4 shrink-0" />
        <span class="truncate">{{ scanFeedback.text }}</span>
      </div>
    </transition>

    <!-- Modals -->
    <CheckoutModal
      :is-open="isCheckoutOpen"
      @close="isCheckoutOpen = false"
      @complete="handleSaleCompleted"
    />

    <ReceiptModal
      :is-open="isReceiptOpen"
      :invoice="completedInvoice"
      @close="handleNewSale"
      @new-sale="handleNewSale"
    />

    <DiscountModal
      :is-open="isDiscountOpen"
      @close="isDiscountOpen = false"
    />
  </div>
</template>
