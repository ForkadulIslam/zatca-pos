<script setup lang="ts">
import {
  Search,
  X,
  Package,
  Plus,
  Minus,
  LayoutGrid,
  Milk,
  Coffee,
  Utensils,
  Cookie,
  Apple,
  Sparkles,
  Barcode,
  AlertTriangle,
  Layers
} from 'lucide-vue-next'
import { ALL_CATEGORY_ID, useProductStore } from '~/stores/products'
import { useCartStore } from '~/stores/cart'
import { useLanguage } from '~/composables/useLanguage'
import type { Product } from '~/types/product'
import {
  conversionHint,
  formatQuantity,
  saleUnits,
  unitsFromBase,
  type SaleUnit
} from '~/utils/units'

const productStore = useProductStore()
const cartStore = useCartStore()
const { t, isRtl } = useLanguage()

const categoryIconMap: Record<string, any> = {
  LayoutGrid,
  Milk,
  Coffee,
  Utensils,
  Cookie,
  Apple,
  Sparkles
}

const categoryAccentByIcon: Record<string, string> = {
  Milk: 'from-sky-500 to-blue-600',
  Coffee: 'from-cyan-500 to-teal-600',
  Utensils: 'from-amber-500 to-orange-600',
  Cookie: 'from-rose-500 to-pink-600',
  Apple: 'from-emerald-500 to-green-600',
  Sparkles: 'from-indigo-500 to-violet-600'
}

function productCategory(categoryId: number) {
  return productStore.categories.find(c => c.id === categoryId)
}

function getProductIcon(categoryId: number) {
  const iconName = productCategory(categoryId)?.icon || ''
  return categoryIconMap[iconName] || Package
}

function getProductAccent(categoryId: number): string {
  const iconName = productCategory(categoryId)?.icon || ''
  return categoryAccentByIcon[iconName] || 'from-emerald-500 to-teal-500'
}

/** Total base units of this product already in the cart. */
function getCartQty(product: Product): number {
  return cartStore.baseQuantityInCart(product.id)
}

/** Base units (stock units) still sellable for this product. */
function getRemainingStock(product: Product): number {
  return cartStore.availableBaseQuantity(product)
}

function baseCode(product: Product): string {
  return product.base_unit?.code ?? product.unit
}

function getCategoryCount(catId: number): number {
  if (catId === ALL_CATEGORY_ID) return productStore.products.length
  return productStore.products.filter(p => p.category_id === catId).length
}

// ---------- Unit picker ----------
const pickerProduct = ref<Product | null>(null)
const pickerUnitId = ref<number | null>(null)
const pickerQty = ref(1)

const pickerOptions = computed<SaleUnit[]>(() =>
  pickerProduct.value ? saleUnits(pickerProduct.value) : []
)

const pickerUnit = computed<SaleUnit | null>(
  () => pickerOptions.value.find(u => u.unit_id === pickerUnitId.value) ?? pickerOptions.value[0] ?? null
)

const pickerMax = computed(() => {
  if (!pickerProduct.value || !pickerUnit.value) return 0
  return cartStore.maxQuantityForUnit(pickerProduct.value, pickerUnit.value)
})

function availableInUnit(product: Product, unit: SaleUnit): number {
  return unitsFromBase(cartStore.availableBaseQuantity(product), unit)
}

function openUnitPicker(product: Product) {
  if (getRemainingStock(product) <= 0) return
  pickerProduct.value = product
  const options = saleUnits(product)
  pickerUnitId.value = options[0]?.unit_id ?? null
  pickerQty.value = 1
}

function selectPickerUnit(unit: SaleUnit) {
  pickerUnitId.value = unit.unit_id
  pickerQty.value = Math.min(Math.max(1, pickerQty.value), Math.max(1, pickerMax.value))
}

function changePickerQty(delta: number) {
  const step = pickerUnit.value?.allow_fraction ? 0.5 : 1
  const next = Math.round((pickerQty.value + delta * step) * 1000) / 1000
  pickerQty.value = Math.min(Math.max(step, next), Math.max(step, pickerMax.value))
}

function confirmAddFromPicker() {
  if (!pickerProduct.value || !pickerUnit.value) return
  const quantity = Math.min(pickerQty.value, pickerMax.value)
  if (quantity <= 0) return
  cartStore.addItem(pickerProduct.value, pickerUnit.value, quantity)
  pickerProduct.value = null
}

function handleProductClick(product: Product) {
  if (getRemainingStock(product) <= 0) return
  const options = saleUnits(product)
  if (options.length > 1) {
    openUnitPicker(product)
    return
  }
  cartStore.addItem(product, options[0] ?? null)
}
</script>

<template>
  <div class="flex flex-col h-full overflow-hidden bg-gradient-to-br from-slate-100 via-slate-100 to-emerald-50/40">
    <!-- Search & Category Filters Bar -->
    <div class="p-2.5 sm:p-4 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shrink-0 space-y-2 sm:space-y-3 shadow-sm">
      <!-- Search Input -->
      <div class="relative flex items-center">
        <Search class="absolute start-3.5 w-4 h-4 text-emerald-600 pointer-events-none" />
        <input
          v-model="productStore.searchQuery"
          type="text"
          :placeholder="t('searchPlaceholder')"
          class="w-full h-10 sm:h-11 ps-10 pe-10 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-4 focus:ring-emerald-500/15 transition-all placeholder:text-slate-400"
        />
        <button
          v-if="productStore.searchQuery"
          @click="productStore.clearSearch()"
          class="absolute end-2.5 p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Categories Pills -->
      <div class="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none">
        <button
          v-for="cat in productStore.categories"
          :key="cat.id"
          @click="productStore.setCategory(cat.id)"
          class="flex items-center gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 border"
          :class="productStore.selectedCategory === cat.id
            ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-600 shadow-md shadow-emerald-600/25'
            : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800'"
        >
          <component
            :is="categoryIconMap[cat.icon || 'LayoutGrid'] || LayoutGrid"
            class="w-4 h-4"
            :class="productStore.selectedCategory === cat.id ? 'text-emerald-100' : 'text-slate-400'"
          />
          <span>{{ isRtl ? cat.name_ar : cat.name_en }}</span>
          <span
            class="px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums"
            :class="productStore.selectedCategory === cat.id
              ? 'bg-white/20 text-white'
              : 'bg-slate-100 text-slate-500'"
          >
            {{ getCategoryCount(cat.id) }}
          </span>
        </button>
      </div>
    </div>

    <!-- Product Grid Items -->
    <div class="flex-1 overflow-y-auto p-3 sm:p-4">
      <!-- Catalog is loaded from the API (and therefore the database) -->
      <div
        v-if="productStore.isLoading && !productStore.isLoaded"
        class="flex flex-col items-center justify-center h-full py-16 text-slate-500"
      >
        <div class="w-10 h-10 rounded-full border-4 border-emerald-200 border-t-emerald-600 animate-spin mb-3"></div>
        <p class="text-sm font-bold">{{ t('loadingCatalog') }}</p>
      </div>

      <div
        v-else-if="productStore.loadError && productStore.products.length === 0"
        class="flex flex-col items-center justify-center h-full py-16 text-center px-4"
      >
        <div class="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mb-3">
          <AlertTriangle class="w-8 h-8 stroke-1 text-rose-500" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ t('catalogLoadError') }}</p>
        <p class="text-xs text-slate-500 mt-1 max-w-xs break-words">{{ productStore.loadError }}</p>
        <button
          @click="productStore.refreshCatalog()"
          class="mt-4 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
        >
          {{ t('retry') }}
        </button>
      </div>

      <div
        v-else-if="productStore.filteredProducts.length > 0"
        class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3 pb-24 md:pb-4"
      >
        <button
          v-for="product in productStore.filteredProducts"
          :key="product.id"
          @click="handleProductClick(product)"
          :disabled="getRemainingStock(product) <= 0"
          class="group relative flex flex-col justify-between text-start p-2.5 sm:p-3.5 bg-white rounded-2xl border transition-all duration-150 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none min-h-[156px] sm:min-h-[172px] overflow-hidden"
          :class="getCartQty(product) > 0
            ? 'border-emerald-500 ring-2 ring-emerald-500/25 shadow-lg shadow-emerald-500/10'
            : 'border-slate-200/90 hover:border-emerald-400 hover:shadow-lg hover:shadow-slate-900/5 hover:-translate-y-0.5'"
        >
          <!-- Top Subtle Category Accent Bar -->
          <div
            class="absolute top-0 inset-x-0 h-1 bg-gradient-to-r opacity-80 group-hover:opacity-100 transition-opacity"
            :class="getProductAccent(product.category_id)"
          ></div>

          <!-- Active Cart Quantity Badge (base units) -->
          <span
            v-if="getCartQty(product) > 0"
            class="absolute top-2.5 end-2.5 z-10 min-w-[26px] h-[26px] px-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black font-mono tabular-nums flex items-center justify-center shadow-md shadow-emerald-600/30 ring-2 ring-white"
          >
            ×{{ formatQuantity(getCartQty(product)) }}
          </span>

          <!-- Top Row: Category Icon Badge & Stock -->
          <div class="flex items-start justify-between w-full gap-2 pt-1">
            <div
              class="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 shadow-sm"
              :class="product.color || 'bg-slate-50 text-slate-600 border-slate-200'"
            >
              <component
                :is="getProductIcon(product.category_id)"
                class="w-5 h-5"
              />
            </div>

            <div class="flex flex-col items-end gap-0.5" :class="getCartQty(product) > 0 ? 'me-7' : ''">
              <span
                class="px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums whitespace-nowrap"
                :class="getRemainingStock(product) > 10
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                  : getRemainingStock(product) > 0
                    ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                    : 'bg-rose-50 text-rose-700 border border-rose-200/60'"
              >
                {{ getRemainingStock(product) > 0
                  ? `${formatQuantity(getRemainingStock(product))} ${baseCode(product)} ${t('inStock')}`
                  : t('outOfStock') }}
              </span>
              <span class="text-[10px] text-slate-400 uppercase font-mono">
                {{ baseCode(product) }}
              </span>
            </div>
          </div>

          <!-- Product Name & Barcode -->
          <div class="my-2.5">
            <h3 class="font-bold text-slate-800 text-xs sm:text-[13px] line-clamp-2 leading-snug group-hover:text-emerald-700 transition-colors">
              {{ isRtl ? product.name_ar : product.name_en }}
            </h3>
            <div class="flex items-center gap-1 text-[10px] text-slate-400 mt-1.5 font-mono">
              <Barcode class="w-3 h-3 text-slate-300 shrink-0" />
              <span class="truncate">{{ product.barcode }}</span>
            </div>
          </div>

          <!-- Bottom Row: Price in SAR & Quick Add -->
          <div class="flex items-end justify-between w-full pt-2 border-t border-slate-100">
            <div>
              <div class="text-base sm:text-lg font-black text-slate-900 leading-none tabular-nums font-mono">
                {{ product.price.toFixed(2) }}
                <span class="text-[11px] font-bold text-emerald-600 font-sans">{{ t('sar') }}</span>
              </div>
              <span class="text-[9px] text-slate-400">
                {{ isRtl ? 'شامل الضريبة' : 'VAT Incl.' }} / {{ baseCode(product) }}
              </span>
            </div>

            <div
              class="w-8 h-8 rounded-xl flex items-center justify-center transition-all shadow-sm"
              :class="getCartQty(product) > 0
                ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-emerald-500/30'
                : 'bg-slate-100 text-slate-600 group-hover:bg-gradient-to-br group-hover:from-emerald-600 group-hover:to-teal-600 group-hover:text-white'"
            >
              <Layers v-if="saleUnits(product).length > 1" class="w-4 h-4" />
              <Plus v-else class="w-4 h-4" />
            </div>
          </div>
        </button>
      </div>

      <!-- Empty State -->
      <div
        v-else
        class="flex flex-col items-center justify-center h-full py-16 text-slate-400"
      >
        <div class="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mb-3 shadow-sm">
          <Package class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">
          {{ isRtl ? 'لم يتم العثور على أي منتج يطابق البحث' : 'No products found' }}
        </p>
        <p class="text-xs text-slate-400 mt-1">
          {{ isRtl ? 'جرب البحث بكلمة مختلفة أو اختر تصنيفاً آخر' : 'Try searching for something else' }}
        </p>
      </div>
    </div>

    <!-- Unit picker: shown when a product is sold in more than one unit -->
    <Teleport to="body">
      <div
        v-if="pickerProduct && pickerUnit"
        data-scanner-ignore
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
        @click.self="pickerProduct = null"
      >
        <div class="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div class="flex items-start justify-between gap-2 p-4 border-b border-slate-200 bg-slate-50">
            <div class="min-w-0">
              <h3 class="font-black text-slate-900 text-sm sm:text-base truncate">
                {{ isRtl ? pickerProduct.name_ar : pickerProduct.name_en }}
              </h3>
              <p class="text-[11px] text-slate-500 mt-0.5">
                {{ t('chooseUnit') }}
              </p>
            </div>
            <button
              @click="pickerProduct = null"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <div class="p-3 space-y-2 max-h-[50vh] overflow-y-auto">
            <button
              v-for="unit in pickerOptions"
              :key="unit.unit_id ?? 'base'"
              @click="selectPickerUnit(unit)"
              :disabled="availableInUnit(pickerProduct, unit) <= 0"
              class="w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-start transition-all disabled:opacity-40"
              :class="pickerUnitId === unit.unit_id
                ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20'
                : 'border-slate-200 bg-white hover:border-emerald-300'"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-xs font-black text-slate-900">{{ unit.unit_code }}</span>
                  <span class="text-[10px] text-slate-500">
                    {{ isRtl ? unit.label_ar : unit.label_en }}
                  </span>
                </div>
                <div class="text-[10px] text-slate-500 mt-0.5 font-mono">
                  {{ conversionHint(unit, baseCode(pickerProduct)) }}
                </div>
              </div>
              <div class="text-end shrink-0">
                <div class="text-sm font-black text-slate-900 font-mono tabular-nums">
                  {{ unit.sale_price.toFixed(2) }}
                  <span class="text-[10px] text-emerald-600 font-sans">{{ t('sar') }}</span>
                </div>
                <div class="text-[10px] text-slate-500 tabular-nums">
                  {{ formatQuantity(availableInUnit(pickerProduct, unit)) }} {{ unit.unit_code }} {{ t('available') }}
                </div>
              </div>
            </button>
          </div>

          <div class="p-4 border-t border-slate-200 space-y-3">
            <div class="flex items-center justify-between gap-3">
              <span class="text-xs font-bold text-slate-700">{{ t('qty') }} ({{ pickerUnit.unit_code }})</span>
              <div class="flex items-center gap-2">
                <button
                  @click="changePickerQty(-1)"
                  class="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center active:scale-95"
                >
                  <Minus class="w-4 h-4" />
                </button>
                <input
                  :value="formatQuantity(pickerQty)"
                  @change="(e) => pickerQty = Math.min(Math.max(1, Number((e.target as HTMLInputElement).value) || 1), Math.max(1, pickerMax))"
                  type="number"
                  min="1"
                  :step="pickerUnit.allow_fraction ? '0.5' : '1'"
                  class="w-20 h-10 text-center font-black text-sm bg-white border border-slate-200 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-500"
                />
                <button
                  @click="changePickerQty(1)"
                  class="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center active:scale-95"
                >
                  <Plus class="w-4 h-4" />
                </button>
              </div>
            </div>

            <div class="flex items-center justify-between text-[11px] text-slate-500">
              <span class="font-mono">
                = {{ formatQuantity(pickerQty * pickerUnit.conversion_factor) }} {{ baseCode(pickerProduct) }}
              </span>
              <span class="tabular-nums">
                {{ t('lineTotal') }}:
                <b class="text-slate-900 font-mono">{{ (pickerQty * pickerUnit.sale_price).toFixed(2) }} {{ t('sar') }}</b>
              </span>
            </div>

            <button
              @click="confirmAddFromPicker"
              :disabled="pickerMax <= 0"
              class="w-full h-12 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99]"
            >
              <Plus class="w-5 h-5" />
              {{ t('addToCart') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
