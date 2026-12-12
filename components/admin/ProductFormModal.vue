<script setup lang="ts">
import { X, Package, AlertCircle, Save, Plus, Trash2, Scale } from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import type { Category, Product, ProductInput, ProductUnitInput, Unit } from '~/types/product'

const props = defineProps<{
  isOpen: boolean
  product: Product | null
  categories: Category[]
  units: Unit[]
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  save: [payload: ProductInput]
}>()

const { t, isRtl } = useLanguage()

interface ProductUnitRow {
  unit_id: number
  conversion_factor: number
  barcode: string
  sale_price: number
  cost_price: number
  can_sell: boolean
  can_purchase: boolean
  is_default_sale: boolean
  is_default_purchase: boolean
}

const form = ref({
  name_en: '',
  name_ar: '',
  barcode: '',
  sku: '',
  category_id: 0,
  base_unit_id: 0,
  vat_rate: 0.15,
  stock_quantity: 0,
  image: '',
  color: ''
})

const unitRows = ref<ProductUnitRow[]>([])
const localError = ref('')

const title = computed(() => (props.product ? t('editProduct') : t('addProduct')))

const baseUnit = computed(() => props.units.find(u => u.id === form.value.base_unit_id) ?? null)

const availableUnitsToAdd = computed(() => {
  const used = new Set(unitRows.value.map(r => r.unit_id))
  return props.units.filter(u => !used.has(u.id))
})

function defaultUnitIdFromList(): number {
  return props.units.find(u => u.code === 'PCS')?.id ?? props.units[0]?.id ?? 0
}

function unitById(unitId: number): Unit | undefined {
  return props.units.find(u => u.id === unitId)
}

function unitLabel(unitId: number): string {
  const u = unitById(unitId)
  if (!u) return '—'
  return `${u.code} — ${isRtl.value ? u.name_ar : u.name_en}`
}

function createBaseRow(unitId: number, salePrice = 0, costPrice = 0): ProductUnitRow {
  return {
    unit_id: unitId,
    conversion_factor: 1,
    barcode: '',
    sale_price: salePrice,
    cost_price: costPrice,
    can_sell: true,
    can_purchase: true,
    is_default_sale: true,
    is_default_purchase: true
  }
}

function initFromProps() {
  localError.value = ''
  if (props.product) {
    const resolvedBaseId =
      props.product.base_unit_id ??
      props.units.find(u => u.code.toLowerCase() === props.product!.unit.toLowerCase())?.id ??
      defaultUnitIdFromList()

    form.value = {
      name_en: props.product.name_en,
      name_ar: props.product.name_ar,
      barcode: props.product.barcode,
      sku: props.product.sku,
      category_id: props.product.category_id,
      base_unit_id: resolvedBaseId,
      vat_rate: props.product.vat_rate,
      stock_quantity: props.product.stock_quantity,
      image: props.product.image ?? '',
      color: props.product.color ?? ''
    }

    if (props.product.units && props.product.units.length > 0) {
      unitRows.value = props.product.units.map(u => ({
        unit_id: u.unit_id,
        conversion_factor: u.unit_id === resolvedBaseId ? 1 : u.conversion_factor,
        barcode: u.barcode ?? '',
        sale_price: u.sale_price,
        cost_price: u.cost_price,
        can_sell: u.can_sell,
        can_purchase: u.can_purchase,
        is_default_sale: u.is_default_sale,
        is_default_purchase: u.is_default_purchase
      }))
    } else if (resolvedBaseId > 0) {
      unitRows.value = [createBaseRow(resolvedBaseId, props.product.price, props.product.cost_price)]
    } else {
      unitRows.value = []
    }
    return
  }

  const defaultBaseId = defaultUnitIdFromList()
  form.value = {
    name_en: '',
    name_ar: '',
    barcode: '',
    sku: '',
    category_id: 0,
    base_unit_id: defaultBaseId,
    vat_rate: 0.15,
    stock_quantity: 0,
    image: '',
    color: ''
  }
  unitRows.value = defaultBaseId > 0 ? [createBaseRow(defaultBaseId)] : []
}

watch(
  () => props.isOpen,
  (open) => {
    if (open) initFromProps()
  }
)

watch(
  () => props.units,
  (list) => {
    if (!props.isOpen || list.length === 0) return
    if (!form.value.base_unit_id) {
      initFromProps()
    }
  }
)

function handleBaseUnitChange(newBaseId: number) {
  const previousBaseId = form.value.base_unit_id
  form.value.base_unit_id = newBaseId

  const existingNew = unitRows.value.find(r => r.unit_id === newBaseId)
  if (existingNew) {
    existingNew.conversion_factor = 1
    return
  }

  const prevRow = unitRows.value.find(r => r.unit_id === previousBaseId)
  if (prevRow) {
    prevRow.unit_id = newBaseId
    prevRow.conversion_factor = 1
  } else {
    unitRows.value.unshift(createBaseRow(newBaseId))
  }
}

function addUnitRow() {
  const next = availableUnitsToAdd.value[0]
  if (!next) return
  const suggestedFactor =
    next.code === 'DOZ' ? 12 : next.code === 'CTN' ? 24 : next.code === 'BOX' ? 6 : 1
  unitRows.value.push({
    unit_id: next.id,
    conversion_factor: suggestedFactor,
    barcode: '',
    sale_price: 0,
    cost_price: 0,
    can_sell: true,
    can_purchase: true,
    is_default_sale: false,
    is_default_purchase: false
  })
}

function removeUnitRow(unitId: number) {
  if (unitId === form.value.base_unit_id) return
  const removed = unitRows.value.find(r => r.unit_id === unitId)
  unitRows.value = unitRows.value.filter(r => r.unit_id !== unitId)

  if (removed?.is_default_sale) {
    const fallback = unitRows.value.find(r => r.can_sell)
    if (fallback) fallback.is_default_sale = true
  }
  if (removed?.is_default_purchase) {
    const fallback = unitRows.value.find(r => r.can_purchase)
    if (fallback) fallback.is_default_purchase = true
  }
}

function setDefaultSale(target: ProductUnitRow) {
  target.can_sell = true
  for (const row of unitRows.value) {
    row.is_default_sale = row === target
  }
}

function setDefaultPurchase(target: ProductUnitRow) {
  target.can_purchase = true
  for (const row of unitRows.value) {
    row.is_default_purchase = row === target
  }
}

function onCanSellChange(row: ProductUnitRow) {
  if (!row.can_sell && row.is_default_sale) {
    row.is_default_sale = false
    const fallback = unitRows.value.find(r => r.can_sell)
    if (fallback) fallback.is_default_sale = true
  }
}

function onCanPurchaseChange(row: ProductUnitRow) {
  if (!row.can_purchase && row.is_default_purchase) {
    row.is_default_purchase = false
    const fallback = unitRows.value.find(r => r.can_purchase)
    if (fallback) fallback.is_default_purchase = true
  }
}

function unitSelectOptions(currentRow: ProductUnitRow): Unit[] {
  const usedElsewhere = new Set(
    unitRows.value.filter(r => r !== currentRow).map(r => r.unit_id)
  )
  return props.units.filter(u => !usedElsewhere.has(u.id))
}

function submit() {
  localError.value = ''
  if (!form.value.name_en.trim() || !form.value.name_ar.trim()) {
    localError.value = isRtl.value ? 'الاسم بالعربية والإنجليزية مطلوب' : 'Arabic and English names are required'
    return
  }
  if (!form.value.barcode.trim() || !form.value.sku.trim()) {
    localError.value = isRtl.value ? 'الباركود ورمز المنتج مطلوبان' : 'Barcode and SKU are required'
    return
  }
  if (!form.value.category_id || form.value.category_id <= 0) {
    localError.value = t('selectCategory')
    return
  }
  if (!form.value.base_unit_id || unitRows.value.length === 0) {
    localError.value = t('unitRequiredError')
    return
  }

  const seenUnits = new Set<number>()
  for (const row of unitRows.value) {
    if (seenUnits.has(row.unit_id)) {
      localError.value = t('duplicateUnitError')
      return
    }
    seenUnits.add(row.unit_id)
    if (Number(row.conversion_factor) <= 0) {
      localError.value = isRtl.value ? 'معامل التحويل يجب أن يكون أكبر من صفر' : 'Conversion factor must be greater than zero'
      return
    }
    if (Number(row.sale_price) < 0 || Number(row.cost_price) < 0) {
      localError.value = isRtl.value ? 'الأسعار يجب أن تكون صفراً أو أكثر' : 'Prices must be zero or more'
      return
    }
    if (!row.can_sell && !row.can_purchase) {
      localError.value = isRtl.value ? 'يجب أن تسمح كل وحدة بالبيع أو الشراء على الأقل' : 'Each unit must allow selling or purchasing'
      return
    }
  }

  const baseRow = unitRows.value.find(r => r.unit_id === form.value.base_unit_id)
  if (!baseRow) {
    localError.value = t('unitRequiredError')
    return
  }

  const normalizedUnits: ProductUnitInput[] = unitRows.value.map(row => ({
    unit_id: row.unit_id,
    conversion_factor: row.unit_id === form.value.base_unit_id ? 1 : Number(row.conversion_factor),
    barcode: row.barcode.trim() || null,
    sale_price: Number(row.sale_price) || 0,
    cost_price: Number(row.cost_price) || 0,
    can_sell: row.can_sell,
    can_purchase: row.can_purchase,
    is_default_sale: row.is_default_sale,
    is_default_purchase: row.is_default_purchase
  }))

  const stockQty = baseUnit.value?.allow_fraction
    ? Math.max(0, Math.round((Number(form.value.stock_quantity) || 0) * 1000) / 1000)
    : Math.max(0, Math.round(Number(form.value.stock_quantity) || 0))

  emit('save', {
    name_en: form.value.name_en.trim(),
    name_ar: form.value.name_ar.trim(),
    barcode: form.value.barcode.trim(),
    sku: form.value.sku.trim(),
    category_id: Number(form.value.category_id),
    base_unit_id: Number(form.value.base_unit_id),
    price: Number(baseRow.sale_price) || 0,
    cost_price: Number(baseRow.cost_price) || 0,
    vat_rate: Number(form.value.vat_rate),
    unit: baseUnit.value?.code ?? 'PCS',
    stock_quantity: stockQty,
    image: form.value.image?.trim() || undefined,
    color: form.value.color?.trim() || undefined,
    units: normalizedUnits
  })
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-slate-950/60 backdrop-blur-sm">
      <div class="w-full max-w-4xl max-h-[94dvh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden">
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
        <form class="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4" @submit.prevent="submit">
          <div
            v-if="localError || error"
            class="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{{ localError || error }}</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameEn') }}</span>
              <input v-model="form.name_en" required maxlength="180" class="admin-input" placeholder="Pepsi 330ml" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('nameAr') }}</span>
              <input v-model="form.name_ar" required maxlength="180" dir="rtl" class="admin-input" placeholder="بيبسي 330 مل" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('categoryLabel') }}</span>
              <select v-model.number="form.category_id" required class="admin-input">
                <option :value="0" disabled>{{ t('selectCategory') }}</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ isRtl ? cat.name_ar : cat.name_en }}
                </option>
              </select>
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('barcode') }}</span>
              <input v-model="form.barcode" required maxlength="64" dir="ltr" class="admin-input font-mono" placeholder="6281005123456" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('sku') }}</span>
              <input v-model="form.sku" required maxlength="64" dir="ltr" class="admin-input font-mono" placeholder="SKU-PEPSI-330" />
            </label>
            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('baseUnitLabel') }}</span>
              <select
                :value="form.base_unit_id"
                @change="handleBaseUnitChange(Number(($event.target as HTMLSelectElement).value))"
                required
                class="admin-input"
              >
                <option :value="0" disabled>{{ t('baseUnitLabel') }}</option>
                <option v-for="u in units" :key="u.id" :value="u.id">
                  {{ u.code }} — {{ isRtl ? u.name_ar : u.name_en }}
                </option>
              </select>
            </label>

            <label class="block">
              <span class="block text-xs font-bold text-slate-700 mb-1">
                {{ t('stockQty') }}
                <span v-if="baseUnit" class="font-mono text-emerald-700">({{ baseUnit.code }})</span>
              </span>
              <input
                v-model.number="form.stock_quantity"
                type="number"
                min="0"
                :step="baseUnit?.allow_fraction ? 'any' : '1'"
                required
                class="admin-input font-mono"
              />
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

            <label class="block sm:col-span-2 lg:col-span-3">
              <span class="block text-xs font-bold text-slate-700 mb-1">{{ t('imageUrl') }}</span>
              <input v-model="form.image" maxlength="255" class="admin-input" placeholder="https://example.com/product.png" />
            </label>
          </div>

          <!-- Units & Packaging Matrix -->
          <div class="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/40">
            <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex-wrap">
              <div class="flex items-center gap-2">
                <Scale class="w-4 h-4 text-emerald-600" />
                <div>
                  <h3 class="text-xs font-black text-slate-800">{{ t('productUnitsTitle') }}</h3>
                  <p class="text-[10px] text-slate-500">{{ t('conversionFactorHint') }}</p>
                </div>
              </div>
              <button
                type="button"
                @click="addUnitRow"
                :disabled="availableUnitsToAdd.length === 0"
                class="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors"
              >
                <Plus class="w-3.5 h-3.5" />
                <span>{{ t('addProductUnit') }}</span>
              </button>
            </div>

            <div class="overflow-x-auto bg-white">
              <table class="w-full min-w-[780px] text-xs">
                <thead class="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th class="text-start font-bold px-3 py-2">{{ t('unit') }}</th>
                    <th class="text-center font-bold px-2 py-2">{{ t('conversionFactorLabel') }}</th>
                    <th class="text-start font-bold px-2 py-2">{{ t('unitBarcodeLabel') }}</th>
                    <th class="text-end font-bold px-2 py-2">{{ t('costPrice') }}</th>
                    <th class="text-end font-bold px-2 py-2">{{ t('salePriceLabel') }}</th>
                    <th class="text-center font-bold px-2 py-2">{{ t('canPurchaseLabel') }}</th>
                    <th class="text-center font-bold px-2 py-2">{{ t('canSellLabel') }}</th>
                    <th class="text-center font-bold px-2 py-2">{{ t('defaultPurchaseLabel') }}</th>
                    <th class="text-center font-bold px-2 py-2">{{ t('defaultSaleLabel') }}</th>
                    <th class="px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  <tr
                    v-for="(row, idx) in unitRows"
                    :key="`${row.unit_id}-${idx}`"
                    :class="row.unit_id === form.base_unit_id ? 'bg-emerald-50/30' : ''"
                  >
                    <td class="px-3 py-2 min-w-[140px]">
                      <div class="flex items-center gap-1.5">
                        <select
                          v-model.number="row.unit_id"
                          :disabled="row.unit_id === form.base_unit_id"
                          class="h-8 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 disabled:bg-slate-100 w-full"
                        >
                          <option v-for="opt in unitSelectOptions(row)" :key="opt.id" :value="opt.id">
                            {{ opt.code }} — {{ isRtl ? opt.name_ar : opt.name_en }}
                          </option>
                        </select>
                        <span
                          v-if="row.unit_id === form.base_unit_id"
                          class="shrink-0 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase"
                        >
                          {{ t('baseUnitBadge') }}
                        </span>
                      </div>
                    </td>

                    <td class="px-2 py-2 text-center">
                      <input
                        v-model.number="row.conversion_factor"
                        type="number"
                        min="0.0001"
                        step="any"
                        :disabled="row.unit_id === form.base_unit_id"
                        class="w-20 h-8 px-2 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono disabled:bg-slate-100"
                      />
                    </td>

                    <td class="px-2 py-2">
                      <input
                        v-model="row.barcode"
                        type="text"
                        maxlength="64"
                        dir="ltr"
                        class="w-32 h-8 px-2 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono"
                        placeholder="—"
                      />
                    </td>

                    <td class="px-2 py-2">
                      <input
                        v-model.number="row.cost_price"
                        type="number"
                        min="0"
                        step="0.01"
                        class="w-24 h-8 px-2 text-end bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                      />
                    </td>

                    <td class="px-2 py-2">
                      <input
                        v-model.number="row.sale_price"
                        type="number"
                        min="0"
                        step="0.01"
                        class="w-24 h-8 px-2 text-end bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                      />
                    </td>

                    <td class="px-2 py-2 text-center">
                      <input
                        v-model="row.can_purchase"
                        @change="onCanPurchaseChange(row)"
                        type="checkbox"
                        class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>

                    <td class="px-2 py-2 text-center">
                      <input
                        v-model="row.can_sell"
                        @change="onCanSellChange(row)"
                        type="checkbox"
                        class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>

                    <td class="px-2 py-2 text-center">
                      <input
                        type="radio"
                        name="default-purchase-unit"
                        :checked="row.is_default_purchase"
                        @change="setDefaultPurchase(row)"
                        class="border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>

                    <td class="px-2 py-2 text-center">
                      <input
                        type="radio"
                        name="default-sale-unit"
                        :checked="row.is_default_sale"
                        @change="setDefaultSale(row)"
                        class="border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>

                    <td class="px-2 py-2 text-center">
                      <button
                        v-if="row.unit_id !== form.base_unit_id"
                        type="button"
                        @click="removeUnitRow(row.unit_id)"
                        class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 class="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-if="unitRows.length > 1 && baseUnit" class="px-3.5 py-2 border-t border-slate-100 bg-slate-50/70 flex flex-wrap gap-2 text-[10px] text-slate-600 font-mono">
              <span
                v-for="row in unitRows.filter(r => r.unit_id !== form.base_unit_id)"
                :key="row.unit_id"
                class="px-2 py-0.5 rounded bg-white border border-slate-200"
              >
                1 {{ unitById(row.unit_id)?.code ?? unitLabel(row.unit_id) }} = {{ row.conversion_factor }} {{ baseUnit.code }}
              </span>
            </div>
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
