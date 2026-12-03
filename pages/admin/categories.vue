<script setup lang="ts">
import {
  Plus,
  Pencil,
  Trash2,
  Tags,
  AlertTriangle,
  X,
  RefreshCw,
  Package
} from 'lucide-vue-next'
import { ALL_CATEGORY_ID, useProductStore } from '~/stores/products'
import { useLanguage } from '~/composables/useLanguage'
import CategoryFormModal from '~/components/admin/CategoryFormModal.vue'
import type { Category, CategoryInput } from '~/types/product'

definePageMeta({ layout: 'admin' })

const store = useProductStore()
const { t, isRtl } = useLanguage()
const route = useRoute()
const router = useRouter()

const modalOpen = ref(false)
const editing = ref<Category | null>(null)
const submitting = ref(false)
const modalError = ref('')
const pageError = ref('')

onMounted(() => {
  void store.fetchCatalog()
})

// The synthetic "All Items" category is provided by the API and is not editable.
const categories = computed(() => store.categories.filter(c => c.id !== ALL_CATEGORY_ID))

function productCount(categoryId: number): number {
  return store.products.filter(p => p.category_id === categoryId).length
}

function openCreate() {
  editing.value = null
  modalError.value = ''
  modalOpen.value = true
}

function openEdit(category: Category) {
  editing.value = category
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

// `/admin/categories?new=1` is the sidebar "Add Category" entry point.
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

async function handleSave(payload: CategoryInput) {
  submitting.value = true
  modalError.value = ''
  pageError.value = ''
  try {
    if (editing.value) {
      await store.updateCategory(editing.value.id, payload)
    } else {
      await store.createCategory(payload)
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

async function handleDelete(category: Category) {
  const label = isRtl ? category.name_ar : category.name_en
  if (!confirm(`${t('confirmDeleteCategory')}\n${label}`)) return
  pageError.value = ''
  try {
    await store.deleteCategory(category.id)
  } catch (error) {
    pageError.value = apiErrorMessage(error)
  }
}
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
          <Tags class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('categoriesTab') }}</h2>
          <p class="text-[11px] text-slate-500">{{ categories.length }} {{ t('items') }}</p>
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
          <span>{{ t('addCategory') }}</span>
        </button>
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

    <!-- Category Cards -->
    <div v-if="categories.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <div
        v-for="category in categories"
        :key="category.id"
        class="group bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 hover:border-emerald-300 hover:shadow-md transition-all"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center">
            <Tags class="w-5 h-5" />
          </div>
          <div class="flex items-center gap-1">
            <button
              @click="openEdit(category)"
              class="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 transition-colors"
              :title="t('editBtn')"
            >
              <Pencil class="w-4 h-4" />
            </button>
            <button
              @click="handleDelete(category)"
              :disabled="productCount(category.id) > 0"
              class="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-100/70 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400 disabled:cursor-not-allowed transition-colors"
              :title="productCount(category.id) > 0
                ? (isRtl ? 'لا يمكن حذف تصنيف يحتوي منتجات' : 'Category still has products')
                : t('deleteBtn')"
            >
              <Trash2 class="w-4 h-4" />
            </button>
          </div>
        </div>

        <div class="mt-3">
          <h3 class="font-bold text-slate-800 text-sm leading-tight">
            {{ isRtl ? category.name_ar : category.name_en }}
          </h3>
          <p class="text-[11px] text-slate-400 mt-0.5">
            {{ isRtl ? category.name_en : category.name_ar }}
          </p>
          <p v-if="category.icon" class="text-[10px] text-slate-400 font-mono mt-1">
            {{ category.icon }}
          </p>
        </div>

        <div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
          <span class="flex items-center gap-1.5 text-slate-500 font-semibold">
            <Package class="w-3.5 h-3.5 text-slate-400" />
            {{ t('productsCount') }}
          </span>
          <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold font-mono tabular-nums">
            {{ productCount(category.id) }}
          </span>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="bg-white rounded-2xl border border-slate-200/90 shadow-sm py-16 flex flex-col items-center text-center px-4">
      <div class="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
        <Tags class="w-8 h-8 stroke-1 text-slate-300" />
      </div>
      <p class="text-sm font-bold text-slate-700">{{ t('emptyCategories') }}</p>
      <p class="text-xs text-slate-400 mt-1">{{ t('emptyCategoriesDesc') }}</p>
      <button
        v-if="!store.loadError"
        @click="openCreate"
        class="mt-4 h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2"
      >
        <Plus class="w-4 h-4" />
        <span>{{ t('addCategory') }}</span>
      </button>
    </div>

    <CategoryFormModal
      :is-open="modalOpen"
      :category="editing"
      :submitting="submitting"
      :error="modalError"
      @close="closeModal"
      @save="handleSave"
    />
  </div>
</template>
