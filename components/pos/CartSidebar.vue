<script setup lang="ts">
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  PauseCircle,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  UserRound
} from 'lucide-vue-next'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'
import { formatQuantity } from '~/utils/units'
import BarcodeScannerInput from './BarcodeScannerInput.vue'
import CartTotals from './CartTotals.vue'
import CustomerSelectModal from './CustomerSelectModal.vue'

const cartStore = useCartStore()
const { t, isRtl } = useLanguage()
const isCustomerOpen = ref(false)

const emit = defineEmits<{
  (e: 'open-checkout'): void
  (e: 'open-discount'): void
  (e: 'back-to-products'): void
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
  <aside class="flex flex-col h-full min-h-0 bg-white border-s border-slate-200 select-none shadow-xl">
    <!-- Top Action Bar & Barcode Scanner -->
    <div class="p-2.5 sm:p-3.5 border-b border-slate-200 bg-slate-50/80 space-y-2 sm:space-y-2.5 shrink-0">
      <div class="flex items-center gap-2">
        <button
          @click="emit('back-to-products')"
          class="md:hidden h-10 sm:h-11 px-3 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0"
          :title="isRtl ? 'العودة للأصناف' : 'Back to Products'"
        >
          <component :is="isRtl ? ArrowRight : ArrowLeft" class="w-4 h-4" />
        </button>
        <BarcodeScannerInput class="flex-1" />
      </div>

      <!-- Quick Operations Bar -->
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <div class="flex items-center gap-1.5 font-bold text-slate-800 text-sm">
            <ShoppingCart class="w-4 h-4 text-brand-600" />
            <span>{{ t('cartTitle') }}</span>
          </div>
          <span
            v-if="cartStore.summary.itemCount > 0"
            class="px-2 py-0.5 rounded-full text-xs font-black bg-brand-100 text-brand-800 tabular-nums font-mono"
          >
            {{ cartStore.summary.itemCount }}
          </span>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-1.5">
          <button
            @click="handleHoldCart"
            :disabled="cartStore.items.length === 0"
            class="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg disabled:opacity-40 transition-colors flex items-center gap-1.5"
            :title="t('holdCart')"
            :aria-label="t('holdCart')"
          >
            <PauseCircle class="w-3.5 h-3.5 text-amber-600" />
            <span class="hidden sm:inline">{{ t('holdCart') }}</span>
          </button>

          <button
            @click="confirmClear"
            :disabled="cartStore.items.length === 0"
            class="px-2.5 py-1.5 text-xs font-semibold text-rose-600 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg disabled:opacity-40 transition-colors flex items-center gap-1.5"
            :title="t('clearCart')"
            :aria-label="t('clearCart')"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">{{ t('clearCart') }}</span>
          </button>
        </div>
      </div>

      <!-- Optional customer attached to this sale -->
      <button
        type="button"
        @click="isCustomerOpen = true"
        class="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-start transition-colors"
        :class="cartStore.customer
          ? 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100/60'
          : 'bg-white border-slate-200 hover:bg-slate-100'"
      >
        <span
          class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          :class="cartStore.customer ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'"
        >
          <UserRound class="w-4 h-4" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {{ t('posCustomer') }}
          </span>
          <span class="block text-xs font-bold truncate" :class="cartStore.customer ? 'text-emerald-800' : 'text-slate-700'">
            {{ cartStore.customer?.name ?? t('walkInCustomer') }}
          </span>
        </span>
        <span class="text-[10px] font-bold text-brand-700 shrink-0">
          {{ t('changeCustomer') }}
        </span>
      </button>

      <!-- Recall Held Orders banner if exists -->
      <div
        v-if="cartStore.heldCarts.length > 0 && cartStore.items.length === 0"
        class="bg-amber-50 border border-amber-200 rounded-xl p-2.5 space-y-1.5"
      >
        <div class="text-[11px] font-bold text-amber-900">
          {{ isRtl ? 'الفواتير المعلقة:' : 'Held Orders:' }}
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="held in cartStore.heldCarts"
            :key="held.id"
            @click="cartStore.recallCart(held.id)"
            class="px-2.5 py-1 bg-amber-600 text-white rounded-lg text-[11px] font-bold hover:bg-amber-700 transition-colors flex items-center gap-1"
          >
            <RotateCcw class="w-3 h-3" />
            <span>{{ held.id }} ({{ held.items.length }})</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Cart Item List -->
    <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100 p-2.5">
      <!-- Empty State -->
      <div
        v-if="cartStore.items.length === 0"
        class="flex flex-col items-center justify-center h-full text-center p-6 text-slate-400"
      >
        <div class="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-300 mb-3">
          <ShoppingCart class="w-8 h-8 stroke-1" />
        </div>
        <p class="font-bold text-slate-700 text-sm mb-1">{{ t('cartEmpty') }}</p>
        <p class="text-xs text-slate-400 max-w-xs leading-relaxed">{{ t('cartEmptyDesc') }}</p>
      </div>

      <!-- Items -->
      <div
        v-for="(item, idx) in cartStore.items"
        :key="item.id"
        class="py-3 px-2.5 hover:bg-slate-50 rounded-xl transition-colors group"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-start gap-2 min-w-0 flex-1">
            <span class="w-5 h-5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold font-mono flex items-center justify-center shrink-0 mt-0.5">
              {{ idx + 1 }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 min-w-0">
                <h4 class="text-xs sm:text-[13px] font-bold text-slate-800 line-clamp-1">
                  {{ isRtl ? item.product.name_ar : item.product.name_en }}
                </h4>
                <span class="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black font-mono shrink-0">
                  {{ item.unit_code }}
                </span>
              </div>
              <div class="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums flex-wrap">
                <span>{{ item.unit_price.toFixed(2) }} {{ t('sar') }} / {{ item.unit_code }}</span>
                <span v-if="item.discount_amount > 0" class="text-rose-600 font-bold">
                  (-{{ item.discount_amount.toFixed(2) }} {{ t('sar') }})
                </span>
              </div>
              <div
                v-if="item.conversion_factor !== 1"
                class="text-[10px] text-slate-400 font-mono mt-0.5 tabular-nums"
              >
                = {{ formatQuantity(item.quantity * item.conversion_factor) }} {{ item.product.base_unit?.code ?? item.product.unit }}
              </div>
            </div>
          </div>

          <!-- Total price for line item -->
          <div class="text-end shrink-0">
            <div class="font-black text-sm text-slate-900 font-mono tabular-nums">
              {{ ((item.unit_price * item.quantity) - item.discount_amount).toFixed(2) }}
              <span class="text-[10px] font-bold text-slate-400 font-sans">{{ t('sar') }}</span>
            </div>
          </div>
        </div>

        <!-- Controls: Stepper & Delete -->
        <div class="flex items-center justify-between mt-2.5 ps-7">
          <div class="flex items-center gap-1.5">
            <button
              @click="cartStore.decrement(item.id)"
              class="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors active:scale-95"
              :aria-label="isRtl ? 'تقليل الكمية' : 'Decrease quantity'"
            >
              <Minus class="w-3.5 h-3.5" />
            </button>

            <input
              type="number"
              :min="item.allow_fraction ? 0.001 : 1"
              :step="item.allow_fraction ? 0.001 : 1"
              :value="item.quantity"
              @change="(e) => cartStore.updateQuantity(item.id, parseFloat((e.target as HTMLInputElement).value) || 1)"
              class="w-12 h-8 text-center font-bold text-xs bg-white border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-brand-500"
            />

            <button
              @click="cartStore.increment(item.id)"
              class="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors active:scale-95"
              :aria-label="isRtl ? 'زيادة الكمية' : 'Increase quantity'"
            >
              <Plus class="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            @click="cartStore.removeItem(item.id)"
            class="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            :title="isRtl ? 'حذف' : 'Remove item'"
            :aria-label="isRtl ? 'حذف الصنف' : 'Remove item'"
          >
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Totals & Checkout Section -->
    <CartTotals
      @checkout="emit('open-checkout')"
      @open-discount="emit('open-discount')"
    />

    <CustomerSelectModal
      :is-open="isCustomerOpen"
      @close="isCustomerOpen = false"
    />
  </aside>
</template>
