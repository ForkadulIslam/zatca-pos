<script setup lang="ts">
import { X, Package, AlertCircle, Save } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Product, Category, ProductInput } from '~/types/product'

const props = defineProps<{
  isOpen: boolean
  product: Product | null
  categories: Category[]
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  save: [payload: ProductInput]
}>()

const { t, isRtl } = useLanguage()

const units: ProductInput['unit'][] = ['piece', 'kg', 'pack', 'box', 'liter']

function emptyForm(): ProductInput {
  return {
    name_en: '',
    name_ar: '',
    barcode: '',
    sku: '',
    category_id: 0,
    price: 0,
    cost_price: 0,
    vat_rate: 0.15,
    unit: 'piece',
    stock_quantity: 0,
    image: '',
    color: ''
  }
}

const form = ref<ProductInput>(emptyForm())
const localError = ref('')

const title = computed(() => (props.product ? t('editProduct') : t('addProduct')))

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    localError.value = ''
    form.value = props.product
      ? {
          name_en: props.product.name_en,
          name_ar: props.product.name_ar,
          barcode: props.product.barcode,
          sku: props.product.sku,
          category_id: props.product.category_id,
          price: props.product.price,
          cost_price: props.product.cost_price,
          vat_rate: props.product.vat_rate,
          unit: props.product.unit,
          stock_quantity: props.product.stock_quantity,
          image: props.product.image ?? '',
          color: props.product.color ?? ''
        }
      : emptyForm()
  }
)

function submit() {
  localError.value = ''
  if (!form.value.name_en.trim() || !form.value.name_ar.trim()) {
    localError.value = isRtl ? 'الاسم بالعربية والإنجليزية مطلوب' : 'Arabic and English names are required'
    return
  }
  if (!form.value.barcode.trim() || !form.value.sku.trim()) {
    localError.value = isRtl ? 'الباركود ورمز المنتج مطلوبان' : 'Barcode and SKU are required'
    return
  }
  if (!form.value.category_id || form.value.category_id <= 0) {
    localError.value = t('selectCategory')
    return
  }
  if (Number(form.value.price) < 0 || Number(form.value.cost_price) < 0) {
    localError.value = isRtl ? 'الأسعار يجب أن تكون صفراً أو أكثر' : 'Prices must be zero or more'
    return
  }

  emit('save', {
    name_en: form.value.name_en.trim(),
    name_ar: form.value.name_ar.trim(),
    barcode: form.value.barcode.trim(),
    sku: form.value.sku.trim(),
    category_id: Number(form.value.category_id),
    price: Number(form.value.price),
    cost_price: Number(form.value.cost_price),
    vat_rate: Number(form.value.vat_rate),
    unit: form.value.unit,
    stock_quantity: Math.round(Number(form.value.stock_quantity) || 0),
    image: form.value.image?.trim() || undefined,
    color: form.value.color?.trim() || undefined
  })
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-sm">
      <div class="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm">
              <Package class="w-4 h-4" />
            </div>
            <h2 class="font-black text-slate-900 text-sm sm:text-base">{{ title }}</h2>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body -->
        <form class="flex-1 overflow-y-auto px-5 py-4 space-y-4" @submit.prevent="submit">
          <div
            v-if="localError || error"
            class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ localError || error }}</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameEn') }}</span>
              <input v-model="form.name_en" required maxlength="180" class="admin-input" placeholder="Pepsi 330ml" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameAr') }}</span>
              <input v-model="form.name_ar" required maxlength="180" dir="rtl" class="admin-input" placeholder="بيبسي 330 مل" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('barcode') }}</span>
              <input v-model="form.barcode" required maxlength="64" class="admin-input font-mono" placeholder="6281005123456" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('sku') }}</span>
              <input v-model="form.sku" required maxlength="64" class="admin-input font-mono" placeholder="SKU-PEPSI-330" />
            </label>

            <label class="block sm:col-span-2">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('categoryLabel') }}</span>
              <select v-model.number="form.category_id" required class="admin-input">
                <option :value="0" disabled>{{ t('selectCategory') }}</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ isRtl ? cat.name_ar : cat.name_en }}
                </option>
              </select>
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('price') }} ({{ t('sar') }})</span>
              <input v-model.number="form.price" type="number" min="0" step="0.01" required class="admin-input font-mono" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('costPrice') }} ({{ t('sar') }})</span>
              <input v-model.number="form.cost_price" type="number" min="0" step="0.01" required class="admin-input font-mono" />
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('stockQty') }}</span>
              <input v-model.number="form.stock_quantity" type="number" min="0" step="1" required class="admin-input font-mono" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('unit') }}</span>
              <select v-model="form.unit" class="admin-input">
                <option v-for="u in units" :key="u" :value="u">{{ u }}</option>
              </select>
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('vatRate') }}</span>
              <select v-model.number="form.vat_rate" class="admin-input">
                <option :value="0.15">15%</option>
                <option :value="0">0%</option>
              </select>
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('colorBadge') }}</span>
              <input v-model="form.color" maxlength="120" class="admin-input" placeholder="bg-sky-50 text-sky-600 border-sky-200" />
            </label>

            <label class="block sm:col-span-2">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('imageUrl') }}</span>
              <input v-model="form.image" maxlength="255" class="admin-input" placeholder="https://example.com/product.png" />
            </label>
          </div>

          <div class="flex items-center justify-end gap-2 pt-2 pb-1">
            <button
              type="button"
              @click="emit('close')"
              class="h-10 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              {{ t('cancel') }}
            </button>
            <button
              type="submit"
              :disabled="submitting"
              class="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              <Save class="w-4 h-4" />
              <span>{{ submitting ? t('saving') : t('save') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>
