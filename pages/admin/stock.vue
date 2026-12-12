<script setup lang="ts">
import {
  Boxes,
  Search,
  X,
  Plus,
  Minus,
  Package,
  PackagePlus,
  PackageMinus,
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle
} from 'lucide-vue-next'
import { useProductStore } from '~/stores/products'
import { useLanguage } from '~/composables/useLanguage'
import { formatQuantity } from '~/utils/units'
import type { Product } from '~/types/product'

definePageMeta({ layout: 'admin' })

const store = useProductStore()
const { t, isRtl } = useLanguage()

const LOW_STOCK_LIMIT = 10

onMounted(() => {
  void store.fetchCatalog()
})

type StockUnit = {
  unit_id: number | null
  code: string
  name_en: string
  name_ar: string
  conversion_factor: number
  allow_fraction: boolean
}

function stockUnits(product: Product): StockUnit[] {
  const rows = product.units ?? []
  if (rows.length === 0) {
    return [{
      unit_id: product.base_unit_id ?? null,
      code: product.base_unit?.code ?? product.unit,
      name_en: product.base_unit?.name_en ?? product.unit,
      name_ar: product.base_unit?.name_ar ?? product.unit,
      conversion_factor: 1,
      allow_fraction: product.base_unit?.allow_fraction ?? false
    }]
  }
  return rows
    .map(row => ({
      unit_id: row.unit_id,
      code: row.unit?.code ?? String(row.unit_id),
      name_en: row.unit?.name_en ?? row.unit?.code ?? '',
      name_ar: row.unit?.name_ar ?? row.unit?.code ?? '',
      conversion_factor: row.conversion_factor > 0 ? row.conversion_factor : 1,
      allow_fraction: row.unit?.allow_fraction ?? false
    }))
    .sort((a, b) => a.conversion_factor - b.conversion_factor)
}

function baseCode(product: Product): string {
  return product.base_unit?.code ?? product.unit
}

function unitEquivalent(product: Product, unit: StockUnit): string {
  const raw = Math.max(0, product.stock_quantity) / unit.conversion_factor
  const value = unit.allow_fraction ? Math.floor(raw * 1000) / 1000 : Math.floor(raw)
  return formatQuantity(value)
}

// ---------- Filters ----------
const search = ref('')
const filter = ref<'all' | 'low' | 'out'>('all')

const filteredProducts = computed(() => {
  const q = search.value.trim().toLowerCase()
  let list = store.products
  if (q) {
    list = list.filter(p =>
      p.name_en.toLowerCase().includes(q) ||
      p.name_ar.toLowerCase().includes(q) ||
      p.barcode.includes(q) ||
      p.sku.toLowerCase().includes(q)
    )
  }
  if (filter.value === 'low') {
    list = list.filter(p => p.stock_quantity > 0 && p.stock_quantity <= LOW_STOCK_LIMIT)
  } else if (filter.value === 'out') {
    list = list.filter(p => p.stock_quantity <= 0)
  }
  return [...list].sort((a, b) => a.stock_quantity - b.stock_quantity || a.name_en.localeCompare(b.name_en))
})

const counts = computed(() => ({
  total: store.products.length,
  out: store.products.filter(p => p.stock_quantity <= 0).length,
  low: store.products.filter(p => p.stock_quantity > 0 && p.stock_quantity <= LOW_STOCK_LIMIT).length
}))

// ---------- Adjustment modal ----------
const adjusting = ref<Product | null>(null)
const mode = ref<'add' | 'remove' | 'set'>('add')
const unitId = ref<number | null>(null)
const quantity = ref(1)
const saving = ref(false)
const error = ref('')
const success = ref('')
let successTimer: ReturnType<typeof setTimeout> | null = null

const modalUnits = computed<StockUnit[]>(() => (adjusting.value ? stockUnits(adjusting.value) : []))

const selectedUnit = computed<StockUnit | null>(() => {
  if (!adjusting.value) return null
  return modalUnits.value.find(u => u.unit_id === unitId.value) ?? modalUnits.value[0] ?? null
})

const baseQuantity = computed(() => {
  const factor = selectedUnit.value?.conversion_factor ?? 1
  return Math.round(quantity.value * factor * 1000) / 1000
})

const resultingStock = computed(() => {
  if (!adjusting.value) return 0
  const current = adjusting.value.stock_quantity
  if (mode.value === 'set') return baseQuantity.value
  if (mode.value === 'add') return Math.round((current + baseQuantity.value) * 1000) / 1000
  return Math.round((current - baseQuantity.value) * 1000) / 1000
})

function openAdjust(product: Product, initialMode: 'add' | 'remove' | 'set' = 'add') {
  adjusting.value = product
  mode.value = initialMode
  unitId.value = product.base_unit_id ?? stockUnits(product)[0]?.unit_id ?? null
  quantity.value = 1
  error.value = ''
}

function changeQuantity(delta: number) {
  const step = selectedUnit.value?.allow_fraction ? 0.5 : 1
  const next = Math.round((quantity.value + delta * step) * 1000) / 1000
  quantity.value = Math.max(0, next)
}

async function confirmAdjust() {
  if (!adjusting.value || !selectedUnit.value || saving.value) return
  error.value = ''

  const qty = Number(quantity.value) || 0
  if (mode.value !== 'set' && qty <= 0) {
    error.value = isRtl.value ? 'أدخل كمية أكبر من صفر' : 'Enter a quantity greater than zero'
    return
  }
  if (!selectedUnit.value.allow_fraction && Math.abs(qty - Math.round(qty)) > 1e-6) {
    error.value = isRtl.value
      ? `${selectedUnit.value.code} يقبل أرقاماً صحيحة فقط`
      : `${selectedUnit.value.code} accepts whole numbers only`
    return
  }
  if (resultingStock.value < 0) {
    error.value = isRtl.value ? 'لا يمكن أن يصبح المخزون أقل من صفر' : 'Stock cannot go below zero'
    return
  }

  saving.value = true
  try {
    await store.adjustStock(adjusting.value.id, {
      unit_id: selectedUnit.value.unit_id ?? undefined,
      quantity: qty,
      mode: mode.value
    })
    const name = isRtl.value ? adjusting.value.name_ar : adjusting.value.name_en
    success.value = `${name} — ${t('stockUpdated')}`
    if (successTimer) clearTimeout(successTimer)
    successTimer = setTimeout(() => { success.value = '' }, 3500)
    adjusting.value = null
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    saving.value = false
  }
}

const modeOptions = computed(() => [
  { value: 'add' as const, label: t('stockAdd'), icon: PackagePlus, tone: 'emerald' },
  { value: 'remove' as const, label: t('stockRemove'), icon: PackageMinus, tone: 'amber' },
  { value: 'set' as const, label: t('stockSet'), icon: ClipboardCheck, tone: 'blue' }
])
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-3">
    <!-- Toolbar -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
          <Boxes class="w-5 h-5" />
        </div>
        <div>
          <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">{{ t('stockTab') }}</h2>
          <p class="text-[11px] text-slate-500">
            {{ isRtl ? 'استلم، اخصم أو صحح الكميات بأي وحدة' : 'Receive, write off or correct stock in any unit' }}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 flex-wrap text-[11px] font-bold">
        <span class="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 tabular-nums">
          {{ counts.total }} {{ t('items') }}
        </span>
        <span class="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 tabular-nums">
          {{ counts.low }} {{ t('lowStockLabel') }}
        </span>
        <span class="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 tabular-nums">
          {{ counts.out }} {{ t('outOfStock') }}
        </span>
      </div>
    </div>

    <!-- Success banner -->
    <div
      v-if="success"
      class="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
    >
      <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ success }}</span>
    </div>

    <!-- Search & filters -->
    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 space-y-2.5">
      <div class="relative flex items-center">
        <Search class="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          v-model="search"
          type="text"
          :placeholder="t('searchPlaceholder')"
          class="w-full h-10 ps-9 pe-9 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500 focus:bg-white"
        />
        <button
          v-if="search"
          @click="search = ''"
          class="absolute end-2 p-1 text-slate-400 hover:text-slate-700"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          v-for="option in [
            { value: 'all' as const, label: isRtl ? 'الكل' : 'All' },
            { value: 'low' as const, label: t('lowStockLabel') },
            { value: 'out' as const, label: t('outOfStock') }
          ]"
          :key="option.value"
          @click="filter = option.value"
          class="px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors"
          :class="filter === option.value
            ? 'bg-slate-900 text-white border-slate-900'
            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <!-- Empty -->
    <div
      v-if="filteredProducts.length === 0"
      class="bg-white rounded-2xl border border-slate-200/90 p-10 text-center text-slate-400"
    >
      <Package class="w-10 h-10 mx-auto stroke-1 text-slate-300 mb-2" />
      <p class="text-sm font-bold text-slate-600">{{ isRtl ? 'لا توجد منتجات' : 'No products' }}</p>
    </div>

    <!-- Table (desktop) -->
    <div v-else class="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <table class="w-full text-xs">
        <thead class="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
          <tr>
            <th class="text-start font-bold px-4 py-2.5">{{ isRtl ? 'المنتج' : 'Product' }}</th>
            <th class="text-start font-bold px-4 py-2.5">{{ isRtl ? 'الوحدات' : 'Units' }}</th>
            <th class="text-end font-bold px-4 py-2.5">{{ t('currentStock') }}</th>
            <th class="text-center font-bold px-4 py-2.5">{{ isRtl ? 'إجراء' : 'Action' }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="product in filteredProducts" :key="product.id" class="hover:bg-slate-50/70">
            <td class="px-4 py-2.5">
              <p class="font-bold text-slate-800">{{ isRtl ? product.name_ar : product.name_en }}</p>
              <p class="text-[10px] text-slate-400 font-mono">{{ product.sku }} · {{ product.barcode }}</p>
            </td>
            <td class="px-4 py-2.5">
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="unit in stockUnits(product)"
                  :key="unit.unit_id ?? 'base'"
                  class="px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-mono"
                >
                  {{ unit.code }} ×{{ formatQuantity(unit.conversion_factor) }}
                </span>
              </div>
            </td>
            <td class="px-4 py-2.5 text-end">
              <span
                class="inline-flex px-2 py-1 rounded-full text-[11px] font-bold tabular-nums border"
                :class="product.stock_quantity > LOW_STOCK_LIMIT
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                  : product.stock_quantity > 0
                    ? 'bg-amber-50 text-amber-700 border-amber-200/60'
                    : 'bg-rose-50 text-rose-700 border-rose-200/60'"
              >
                {{ formatQuantity(product.stock_quantity) }} {{ baseCode(product) }}
              </span>
              <div class="text-[10px] text-slate-400 font-mono mt-1 tabular-nums">
                <span v-for="(unit, index) in stockUnits(product).filter(u => u.conversion_factor !== 1)" :key="unit.unit_id ?? 'u'">
                  {{ index > 0 ? ' · ' : '' }}≈ {{ unitEquivalent(product, unit) }} {{ unit.code }}
                </span>
              </div>
            </td>
            <td class="px-4 py-2.5 text-center">
              <button
                @click="openAdjust(product)"
                class="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <Boxes class="w-3.5 h-3.5" />
                {{ t('stockAdjustTitle') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Cards (mobile) -->
    <div v-if="filteredProducts.length > 0" class="md:hidden space-y-2">
      <div
        v-for="product in filteredProducts"
        :key="product.id"
        class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 space-y-2"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="font-bold text-slate-800 text-sm truncate">{{ isRtl ? product.name_ar : product.name_en }}</p>
            <p class="text-[10px] text-slate-400 font-mono">{{ product.sku }} · {{ product.barcode }}</p>
          </div>
          <span
            class="shrink-0 inline-flex px-2 py-1 rounded-full text-[10px] font-bold tabular-nums border"
            :class="product.stock_quantity > LOW_STOCK_LIMIT
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
              : product.stock_quantity > 0
                ? 'bg-amber-50 text-amber-700 border-amber-200/60'
                : 'bg-rose-50 text-rose-700 border-rose-200/60'"
          >
            {{ formatQuantity(product.stock_quantity) }} {{ baseCode(product) }}
          </span>
        </div>

        <div class="flex items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1">
            <span
              v-for="unit in stockUnits(product)"
              :key="unit.unit_id ?? 'base'"
              class="px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-mono"
            >
              {{ unit.code }} ×{{ formatQuantity(unit.conversion_factor) }}
            </span>
          </div>
          <button
            @click="openAdjust(product)"
            class="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <Boxes class="w-3.5 h-3.5" />
            {{ t('stockAdjustTitle') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Adjustment modal -->
    <Teleport to="body">
      <div
        v-if="adjusting && selectedUnit"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-sm"
        @click.self="adjusting = null"
      >
        <div class="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div class="flex items-start justify-between gap-2 p-4 border-b border-slate-200 bg-slate-50">
            <div class="min-w-0">
              <h3 class="font-black text-slate-900 text-sm sm:text-base truncate">
                {{ isRtl ? adjusting.name_ar : adjusting.name_en }}
              </h3>
              <p class="text-[11px] text-slate-500 mt-0.5">
                {{ t('currentStock') }}:
                <b class="font-mono text-slate-800">{{ formatQuantity(adjusting.stock_quantity) }} {{ baseCode(adjusting) }}</b>
              </p>
            </div>
            <button
              @click="adjusting = null"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <div class="p-4 space-y-3">
            <!-- Mode -->
            <div class="grid grid-cols-3 gap-1.5">
              <button
                v-for="option in modeOptions"
                :key="option.value"
                @click="mode = option.value"
                class="flex flex-col items-center gap-1 p-2 rounded-xl border text-[10px] font-bold transition-all"
                :class="mode === option.value
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'"
              >
                <component :is="option.icon" class="w-4 h-4" />
                <span class="text-center leading-tight">{{ option.label }}</span>
              </button>
            </div>

            <!-- Unit -->
            <label class="block">
              <span class="block text-[11px] font-bold text-slate-600 mb-1">{{ t('unit') }}</span>
              <select
                v-model="unitId"
                class="w-full h-10 px-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:border-emerald-500"
              >
                <option v-for="unit in modalUnits" :key="unit.unit_id ?? 'base'" :value="unit.unit_id">
                  {{ unit.code }} — {{ isRtl ? unit.name_ar : unit.name_en }}
                  (1 {{ unit.code }} = {{ formatQuantity(unit.conversion_factor) }} {{ baseCode(adjusting) }})
                </option>
              </select>
            </label>

            <!-- Quantity -->
            <div class="flex items-center justify-between gap-3">
              <span class="text-xs font-bold text-slate-700">{{ t('stockQuantity') }}</span>
              <div class="flex items-center gap-2">
                <button
                  @click="changeQuantity(-1)"
                  class="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center active:scale-95"
                >
                  <Minus class="w-4 h-4" />
                </button>
                <input
                  v-model.number="quantity"
                  type="number"
                  min="0"
                  :step="selectedUnit.allow_fraction ? '0.001' : '1'"
                  class="w-24 h-10 text-center font-black text-sm bg-white border border-slate-200 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-500"
                />
                <button
                  @click="changeQuantity(1)"
                  class="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center active:scale-95"
                >
                  <Plus class="w-4 h-4" />
                </button>
              </div>
            </div>

            <!-- Preview -->
            <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] space-y-1 font-mono tabular-nums">
              <div class="flex justify-between">
                <span class="text-slate-500">{{ isRtl ? 'الكمية بالوحدة الأساسية' : 'Quantity in base unit' }}</span>
                <span class="font-bold text-slate-800">{{ formatQuantity(baseQuantity) }} {{ baseCode(adjusting) }}</span>
              </div>
              <div class="flex justify-between text-sm font-black">
                <span class="text-slate-600 font-sans">{{ t('newStock') }}</span>
                <span :class="resultingStock < 0 ? 'text-rose-600' : 'text-emerald-700'">
                  {{ formatQuantity(resultingStock) }} {{ baseCode(adjusting) }}
                </span>
              </div>
            </div>

            <div v-if="error" class="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
              <span>{{ error }}</span>
            </div>

            <button
              @click="confirmAdjust"
              :disabled="saving || resultingStock < 0"
              class="w-full h-12 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99]"
            >
              <CheckCircle2 class="w-5 h-5" />
              {{ saving ? t('saving') : t('save') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
