<script setup lang="ts">
import { 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus, 
  PauseCircle, 
  RotateCcw, 
  Tag, 
  AlertCircle 
} from 'lucide-vue-next'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'
import BarcodeScannerInput from './BarcodeScannerInput.vue'
import CartTotals from './CartTotals.vue'

const cartStore = useCartStore()
const { t, isRtl } = useLanguage()

const emit = defineEmits<{
  (e: 'open-checkout'): void
  (e: 'open-discount'): void
}>()

function confirmClear() {
  if (cartStore.items.length === 0) return
  if (confirm(t('confirmClearCart'))) {
    cartStore.clearCart()
  }
}

function handleHoldCart() {
  if (cartStore.items.length === 0) return
  cartStore.holdCart()
}
</script>

<template>
  <aside class="flex flex-col h-full bg-white border-s border-slate-200 select-none shadow-lg">
    <!-- Top Action Bar & Barcode Scanner -->
    <div class="p-3 border-b border-slate-200 bg-slate-50 space-y-2.5">
      <BarcodeScannerInput />

      <!-- Quick Operations Bar -->
      <div class="flex items-center justify-between gap-1.5">
        <div class="flex items-center space-x-1.5 rtl:space-x-reverse">
          <div class="flex items-center space-x-1.5 rtl:space-x-reverse font-bold text-slate-800 text-sm">
            <ShoppingCart class="w-4 h-4 text-brand-600" />
            <span>{{ t('cartTitle') }}</span>
          </div>
          <span 
            v-if="cartStore.summary.itemCount > 0"
            class="px-2 py-0.5 rounded-full text-xs font-black bg-brand-100 text-brand-800"
          >
            {{ cartStore.summary.itemCount }}
          </span>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center space-x-1 rtl:space-x-reverse">
          <!-- Hold Order Button -->
          <button
            @click="handleHoldCart"
            :disabled="cartStore.items.length === 0"
            class="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg disabled:opacity-40 transition-colors flex items-center space-x-1 rtl:space-x-reverse"
            :title="t('holdCart')"
          >
            <PauseCircle class="w-3.5 h-3.5 text-amber-600" />
            <span class="hidden sm:inline">{{ t('holdCart') }}</span>
          </button>

          <!-- Clear Cart Button -->
          <button
            @click="confirmClear"
            :disabled="cartStore.items.length === 0"
            class="px-2.5 py-1 text-xs font-medium text-rose-600 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg disabled:opacity-40 transition-colors flex items-center space-x-1 rtl:space-x-reverse"
            :title="t('clearCart')"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">{{ t('clearCart') }}</span>
          </button>
        </div>
      </div>

      <!-- Recall Held Order banner if exists -->
      <div 
        v-if="cartStore.heldCarts.length > 0 && cartStore.items.length === 0"
        class="bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-center justify-between text-xs text-amber-800"
      >
        <span class="font-medium truncate">
          {{ isRtl ? 'توجد فواتير معلقة جاهزة للاسترجاع' : 'Held orders available' }}
        </span>
        <button
          @click="cartStore.recallCart(cartStore.heldCarts[cartStore.heldCarts.length - 1].id)"
          class="px-2 py-1 bg-amber-600 text-white rounded font-bold hover:bg-amber-700 transition-colors shrink-0 flex items-center space-x-1 rtl:space-x-reverse"
        >
          <RotateCcw class="w-3 h-3" />
          <span>{{ t('recallCart') }}</span>
        </button>
      </div>
    </div>

    <!-- Cart Item List -->
    <div class="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
      <!-- Empty State -->
      <div 
        v-if="cartStore.items.length === 0"
        class="flex flex-col items-center justify-center h-full text-center p-6 text-slate-400"
      >
        <div class="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-300 mb-3">
          <ShoppingCart class="w-7 h-7 stroke-1" />
        </div>
        <p class="font-bold text-slate-700 text-sm mb-1">{{ t('cartEmpty') }}</p>
        <p class="text-xs text-slate-400 max-w-xs leading-relaxed">{{ t('cartEmptyDesc') }}</p>
      </div>

      <!-- Items -->
      <div 
        v-for="item in cartStore.items" 
        :key="item.id"
        class="py-2.5 px-2 hover:bg-slate-50/80 rounded-lg transition-colors group"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1 min-w-0">
            <h4 class="text-xs font-bold text-slate-800 line-clamp-1">
              {{ isRtl ? item.product.name_ar : item.product.name_en }}
            </h4>
            <div class="flex items-center space-x-2 rtl:space-x-reverse text-[11px] text-slate-500 mt-0.5 font-mono">
              <span>{{ item.unit_price.toFixed(2) }} {{ t('sar') }}</span>
              <span v-if="item.discount_amount > 0" class="text-rose-600 font-bold">
                (-{{ item.discount_amount.toFixed(2) }} {{ t('sar') }})
              </span>
            </div>
          </div>

          <!-- Total price for line item -->
          <div class="text-end shrink-0">
            <div class="font-black text-xs sm:text-sm text-slate-900 font-mono">
              {{ ((item.unit_price * item.quantity) - item.discount_amount).toFixed(2) }}
              <span class="text-[10px] font-bold text-slate-400">{{ t('sar') }}</span>
            </div>
          </div>
        </div>

        <!-- Controls: Stepper & Delete -->
        <div class="flex items-center justify-between mt-2 pt-1 border-t border-slate-100">
          <div class="flex items-center space-x-1 rtl:space-x-reverse">
            <!-- Decrement -->
            <button
              @click="cartStore.decrement(item.product.id)"
              class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors active:scale-95"
            >
              <Minus class="w-3.5 h-3.5" />
            </button>

            <!-- Quantity Input -->
            <input
              type="number"
              min="1"
              :value="item.quantity"
              @change="(e) => cartStore.updateQuantity(item.product.id, parseInt((e.target as HTMLInputElement).value) || 1)"
              class="w-10 h-7 text-center font-bold text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-brand-500"
            />

            <!-- Increment -->
            <button
              @click="cartStore.increment(item.product.id)"
              class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors active:scale-95"
            >
              <Plus class="w-3.5 h-3.5" />
            </button>
          </div>

          <!-- Line Actions -->
          <div class="flex items-center space-x-1 rtl:space-x-reverse">
            <button
              @click="cartStore.removeItem(item.product.id)"
              class="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
              title="Remove item"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Totals & Checkout Section -->
    <CartTotals 
      @checkout="emit('open-checkout')" 
      @open-discount="emit('open-discount')"
    />
  </aside>
</template>
