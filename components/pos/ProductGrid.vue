<script setup lang="ts">
import { 
  Search, 
  X, 
  Package, 
  Plus, 
  LayoutGrid, 
  Milk, 
  Coffee, 
  Utensils, 
  Cookie, 
  Apple, 
  Sparkles,
  Barcode
} from 'lucide-vue-next'
import { useProductStore } from '~/stores/products'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'
import type { Product } from '~/types/product'

const productStore = useProductStore()
const cartStore = useCartStore()
const { t, isRtl } = useLanguage()

// Map icon strings to Lucide components
const categoryIconMap: Record<string, any> = {
  LayoutGrid,
  Milk,
  Coffee,
  Utensils,
  Cookie,
  Apple,
  Sparkles
}

function handleProductClick(product: Product) {
  if (product.stock_quantity <= 0) return
  cartStore.addItem(product)
}
</script>

<template>
  <div class="flex flex-col h-full overflow-hidden bg-slate-50/50">
    <!-- Search & Category Filters Bar -->
    <div class="p-3 bg-white border-b border-slate-200 shrink-0 space-y-2.5">
      <!-- Search Input -->
      <div class="relative flex items-center">
        <Search class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          v-model="productStore.searchQuery"
          type="text"
          :placeholder="t('searchPlaceholder')"
          class="w-full h-10 ps-9 pe-9 bg-slate-50 border border-slate-200 focus:border-brand-500 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition-all placeholder:text-slate-400"
        />
        <button
          v-if="productStore.searchQuery"
          @click="productStore.clearSearch()"
          class="absolute end-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-md"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Categories Pills -->
      <div class="flex items-center space-x-2 rtl:space-x-reverse overflow-x-auto pb-1 scrollbar-none">
        <button
          v-for="cat in productStore.categories"
          :key="cat.id"
          @click="productStore.setCategory(cat.id)"
          class="flex items-center space-x-1.5 rtl:space-x-reverse px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all shrink-0 border"
          :class="productStore.selectedCategory === cat.id 
            ? 'bg-brand-600 text-white border-brand-600 shadow-sm shadow-brand-600/20' 
            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'"
        >
          <component 
            :is="categoryIconMap[cat.icon || 'LayoutGrid'] || LayoutGrid" 
            class="w-3.5 h-3.5" 
          />
          <span>{{ isRtl ? cat.name_ar : cat.name_en }}</span>
        </button>
      </div>
    </div>

    <!-- Product Grid Items -->
    <div class="flex-1 overflow-y-auto p-3">
      <div 
        v-if="productStore.filteredProducts.length > 0"
        class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5"
      >
        <button
          v-for="product in productStore.filteredProducts"
          :key="product.id"
          @click="handleProductClick(product)"
          :disabled="product.stock_quantity <= 0"
          class="group relative flex flex-col justify-between text-start p-3 bg-white rounded-xl border border-slate-200 hover:border-brand-400 hover:shadow-md active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none h-40"
        >
          <!-- Top Row: Stock badge & Unit -->
          <div class="flex items-center justify-between w-full text-[11px] font-medium">
            <span 
              class="px-1.5 py-0.5 rounded-md font-semibold"
              :class="product.stock_quantity > 10 ? 'bg-emerald-50 text-emerald-700' : product.stock_quantity > 0 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'"
            >
              {{ product.stock_quantity > 0 ? `${product.stock_quantity} ${t('inStock')}` : t('outOfStock') }}
            </span>
            <span class="text-slate-400 uppercase text-[10px] font-mono">
              {{ product.unit }}
            </span>
          </div>

          <!-- Product Name & Barcode -->
          <div class="my-auto py-1">
            <h3 class="font-bold text-slate-800 text-xs sm:text-sm line-clamp-2 leading-snug group-hover:text-brand-700 transition-colors">
              {{ isRtl ? product.name_ar : product.name_en }}
            </h3>
            <div class="flex items-center space-x-1 rtl:space-x-reverse text-[10px] text-slate-400 mt-1 font-mono">
              <Barcode class="w-3 h-3 text-slate-400 shrink-0" />
              <span class="truncate">{{ product.barcode }}</span>
            </div>
          </div>

          <!-- Bottom Row: Price in SAR & Quick Add Icon -->
          <div class="flex items-end justify-between w-full pt-1.5 border-t border-slate-100">
            <div>
              <div class="text-base sm:text-lg font-black text-brand-700 leading-none">
                {{ product.price.toFixed(2) }}
                <span class="text-[10px] font-bold text-slate-500">{{ t('sar') }}</span>
              </div>
              <span class="text-[9px] text-slate-400">{{ isRtl ? 'شامل الضريبة' : 'VAT Incl.' }}</span>
            </div>
            
            <div class="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-brand-600 group-hover:text-white flex items-center justify-center text-slate-600 transition-colors">
              <Plus class="w-4 h-4" />
            </div>
          </div>
        </button>
      </div>

      <!-- Empty State -->
      <div 
        v-else 
        class="flex flex-col items-center justify-center h-full py-16 text-slate-400"
      >
        <Package class="w-12 h-12 stroke-1 text-slate-300 mb-2" />
        <p class="text-sm font-semibold text-slate-600">
          {{ isRtl ? 'لم يتم العثور على أي منتج يطابق البحث' : 'No products found' }}
        </p>
        <p class="text-xs text-slate-400 mt-1">
          {{ isRtl ? 'جرب البحث بكلمة مختلفة أو اختر تصنيفاً آخر' : 'Try searching for something else' }}
        </p>
      </div>
    </div>
  </div>
</template>
