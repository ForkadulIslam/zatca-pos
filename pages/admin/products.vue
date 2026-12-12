<script setup lang="ts">
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  Package,
  AlertTriangle,
  Barcode,
  RefreshCw
} from 'lucide-vue-next'
import { ALL_CATEGORY_ID, useProductStore } from '~/stores/products'
import { useLanguage } from '~/composables/useLanguage'
import ProductFormModal from '~/components/admin/ProductFormModal.vue'
import type { Product, ProductInput } from '~/types/product'

definePageMeta({ layout: 'admin' })

const store = useProductStore()
const { t, isRtl } = useLanguage()
const route = useRoute()
const router = useRouter()

const search = ref('')
const categoryFilter = ref<number | ''>('')
const modalOpen = ref(false)
const editing = ref<Product | null>(null)
const submitting = ref(false)
const modalError = ref('')
const pageError = ref('')

onMounted(() => {
  void store.fetchCatalog()
})

const filtered = computed(() => {
  let rows = store.products
  if (categoryFilter.value !== '') {
    rows = rows.filter(p => p.category_id === Number(categoryFilter.value))
  }
  const q = search.value.trim().toLowerCase()
  if (q) {
    rows = rows.filter(p =>
      p.name_en.toLowerCase().includes(q) ||
      p.name_ar.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q)
    )
  }
  return rows
})

// The synthetic "All Items" category is provided by the API and cannot hold products.
const filterCategories = computed(() => store.categories.filter(c => c.id !== ALL_CATEGORY_ID))

function categoryName(categoryId: number): string {
  const cat = store.categories.find(c => c.id === categoryId)
  if (!cat) return '—'
  return isRtl ? cat.name_ar : cat.name_en
}

function openCreate() {
  editing.value = null
  modalError.value = ''
  modalOpen.value = true
}

function openEdit(product: Product) {
  editing.value = product
  modalError.value = ''
  modalOpen.value = true
}

function clearNewQuery() {
  if (!route.query.new) return
  const query = { ...route.query }
  delete query.new
  void router.replace({ query })
}

function closeModal() {
  if (submitting.value) return
  modalOpen.value = false
  editing.value = null
  clearNewQuery()
}

// `/admin/products?new=1` is the sidebar "Add Product" entry point.
watch(
  () => route.query.new,
  (value) => {
    if (value === '1') {
      openCreate()
    } else if (modalOpen.value && !editing.value && !submitting.value) {
      modalOpen.value = false
    }
  },
  { immediate: true }
)

async function handleSave(payload: ProductInput) {
  submitting.value = true
  modalError.value = ''
  pageError.value = ''
  try {
    if (editing.value) {
      await store.updateProduct(editing.value.id, payload)
    } else {
      await store.createProduct(payload)
    }
    modalOpen.value = false
    editing.value = null
    clearNewQuery()
  } catch (error) {
    modalError.value = apiErrorMessage(error)
  } finally {
    submitting.value = false
  }
}

async function handleDelete(product: Product) {
  const label = isRtl ? product.name_ar : product.name_en
  if (!confirm(`${t('confirmDeleteProduct')}\n${label}`)) return
  pageError.value = ''
  try {
    await store.deleteProduct(product.id)
  } catch (error) {
    pageError.value = apiErrorMessage(error)
  }
}
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 space-y-3">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <Package class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('productsTab') }}</h2>
            <p class="text-[11px] text-slate-500">
              {{ filtered.length }} / {{ store.products.length }} {{ t('items') }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="store.refreshCatalog()"
            :disabled="store.isLoading"
            class="h-10 px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            :title="t('refresh')"
          >
            <RefreshCw class="w-4 h-4" :class="store.isLoading ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">{{ t('refresh') }}</span>
          </button>
          <button
            @click="openCreate"
            :disabled="!!store.loadError"
            class="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
          >
            <Plus class="w-4 h-4" />
            <span>{{ t('addProduct') }}</span>
          </button>
        </div>
      </div>

      <div class="flex flex-col sm:flex-row gap-2">
        <div class="relative flex-1">
          <Search class="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600 pointer-events-none" />
          <input
            v-model="search"
            type="text"
            :placeholder="t('searchProducts')"
            class="w-full h-10 ps-10 pe-9 bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl text-xs font-medium focus:outline-none focus:ring-4 focus:ring-emerald-500/15 transition-all placeholder:text-slate-400"
          />
          <button
            v-if="search"
            @click="search = ''"
            class="absolute end-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <select v-model="categoryFilter" class="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500 sm:w-56">
          <option value="">{{ t('allProducts') }}</option>
          <option v-for="cat in filterCategories" :key="cat.id" :value="cat.id">
            {{ isRtl ? cat.name_ar : cat.name_en }}
          </option>
        </select>
      </div>
    </div>

    <!-- Alerts -->
    <div
      v-if="store.loadError"
      class="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
    >
      <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
      <div>
        <p>{{ t('apiOffline') }}</p>
        <p class="text-[10px] font-mono mt-0.5 opacity-80">{{ store.loadError }}</p>
      </div>
    </div>

    <div
      v-if="pageError"
      class="flex items-start justify-between gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
    >
      <span class="flex items-start gap-2">
        <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
        <span>{{ pageError }}</span>
      </span>
      <button @click="pageError = ''" class="p-1 hover:bg-rose-100 rounded-md">
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Table -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full min-w-[620px] text-xs">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th class="text-start font-bold px-4 py-3">{{ t('productsTab') }}</th>
              <th class="text-start font-bold px-4 py-3">{{ t('categoryLabel') }}</th>
              <th class="text-end font-bold px-4 py-3">{{ t('price') }}</th>
              <th class="hidden lg:table-cell text-end font-bold px-4 py-3">{{ t('costPrice') }}</th>
              <th class="text-center font-bold px-4 py-3">{{ t('stockQty') }}</th>
              <th class="hidden sm:table-cell text-end font-bold px-4 py-3">{{ t('unit') }}</th>
              <th class="text-end font-bold px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="product in filtered" :key="product.id" class="hover:bg-emerald-50/40 transition-colors">
              <td class="px-4 py-3">
                <div class="font-bold text-slate-800 leading-tight">
                  {{ isRtl ? product.name_ar : product.name_en }}
                </div>
                <div class="text-[10px] text-slate-400 mt-0.5">
                  {{ isRtl ? product.name_en : product.name_ar }}
                </div>
                <div class="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono mt-1">
                  <Barcode class="w-3 h-3" />
                  <span>{{ product.barcode }}</span>
                  <span class="text-slate-300">•</span>
                  <span>{{ product.sku }}</span>
                </div>
              </td>
              <td class="px-4 py-3">
                <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]">
                  {{ categoryName(product.category_id) }}
                </span>
              </td>
              <td class="px-4 py-3 text-end font-mono font-bold text-slate-900 tabular-nums">
                {{ product.price.toFixed(2) }}
              </td>
              <td class="hidden lg:table-cell px-4 py-3 text-end font-mono text-slate-500 tabular-nums">
                {{ product.cost_price.toFixed(2) }}
              </td>
              <td class="px-4 py-3 text-center">
                <span
                  class="inline-flex px-2 py-1 rounded-full text-[10px] font-bold tabular-nums border"
                  :class="product.stock_quantity > 10
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                    : product.stock_quantity > 0
                      ? 'bg-amber-50 text-amber-700 border-amber-200/60'
                      : 'bg-rose-50 text-rose-700 border-rose-200/60'"
                >
                  {{ product.stock_quantity }}
                </span>
              </td>
              <td class="hidden sm:table-cell px-4 py-3 text-end">
                <div class="inline-flex flex-col items-end gap-1">
                  <span class="text-[10px] uppercase text-slate-600 font-bold font-mono">
                    {{ product.base_unit?.code ?? product.unit }}
                  </span>
                  <div
                    v-if="(product.units?.length ?? 0) > 1"
                    class="flex flex-wrap justify-end gap-1"
                  >
                    <span
                      v-for="pu in product.units!.filter((u) => u.unit_id !== product.base_unit_id)"
                      :key="pu.id"
                      class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-mono text-slate-600"
                      :title="`${pu.unit?.name_en ?? ''} (${pu.can_sell ? t('canSellLabel') : ''}${pu.can_sell && pu.can_purchase ? ' / ' : ''}${pu.can_purchase ? t('canPurchaseLabel') : ''})`"
                    >
                      {{ pu.unit?.code ?? pu.unit_id }} ×{{ pu.conversion_factor }}
                    </span>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-end gap-1.5">
                  <button
                    @click="openEdit(product)"
                    class="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
                    :title="t('editBtn')"
                  >
                    <Pencil class="w-4 h-4" />
                  </button>
                  <button
                    @click="handleDelete(product)"
                    class="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-100/70 transition-colors"
                    :title="t('deleteBtn')"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile card list -->
      <div class="md:hidden divide-y divide-slate-100">
        <div v-for="product in filtered" :key="product.id" class="p-4 space-y-2 active:bg-emerald-50/40 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-bold text-slate-800 text-sm leading-tight truncate">
                {{ isRtl ? product.name_ar : product.name_en }}
              </p>
              <p class="text-[11px] text-slate-400 mt-0.5 truncate">
                {{ isRtl ? product.name_en : product.name_ar }}
              </p>
            </div>
            <span
              class="shrink-0 inline-flex px-2 py-1 rounded-full text-[10px] font-bold tabular-nums border"
              :class="product.stock_quantity > 10
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                : product.stock_quantity > 0
                  ? 'bg-amber-50 text-amber-700 border-amber-200/60'
                  : 'bg-rose-50 text-rose-700 border-rose-200/60'"
            >
              {{ product.stock_quantity }} {{ product.base_unit?.code ?? product.unit }}
            </span>
          </div>

          <div
            v-if="(product.units?.length ?? 0) > 1"
            class="flex flex-wrap gap-1"
          >
            <span
              v-for="pu in product.units!.filter((u) => u.unit_id !== product.base_unit_id)"
              :key="pu.id"
              class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-mono text-slate-600"
            >
              {{ pu.unit?.code ?? pu.unit_id }} ×{{ pu.conversion_factor }}
            </span>
          </div>

          <div class="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono min-w-0">
            <Barcode class="w-3 h-3 shrink-0" />
            <span class="truncate">{{ product.barcode }}</span>
            <span class="text-slate-300 shrink-0">•</span>
            <span class="truncate">{{ product.sku }}</span>
          </div>

          <div class="flex items-center justify-between gap-2 pt-0.5">
            <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px] truncate">
              {{ categoryName(product.category_id) }}
            </span>
            <div class="flex items-center gap-1 shrink-0">
              <span class="font-mono font-bold text-slate-900 text-sm tabular-nums">{{ product.price.toFixed(2) }}</span>
              <button
                @click="openEdit(product)"
                class="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
                :title="t('editBtn')"
              >
                <Pencil class="w-4 h-4" />
              </button>
              <button
                @click="handleDelete(product)"
                class="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-100/70 transition-colors"
                :title="t('deleteBtn')"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="filtered.length === 0" class="py-16 flex flex-col items-center text-center px-4">
        <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
          <Package class="w-8 h-8 stroke-1 text-slate-300" />
        </div>
        <p class="text-sm font-bold text-slate-700">{{ t('emptyProducts') }}</p>
        <p class="text-xs text-slate-400 mt-1">{{ t('emptyProductsDesc') }}</p>
        <button
          v-if="!store.loadError"
          @click="openCreate"
          class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
        >
          <Plus class="w-4 h-4" />
          <span>{{ t('addProduct') }}</span>
        </button>
      </div>
    </div>

    <ProductFormModal
      :is-open="modalOpen"
      :product="editing"
      :categories="filterCategories"
      :units="store.units"
      :submitting="submitting"
      :error="modalError"
      @close="closeModal"
      @save="handleSave"
    />
  </div>
</template>
