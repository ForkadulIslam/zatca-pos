<script setup lang="ts">
import {
  Printer,
  Eye,
  X,
  FileText,
  Receipt
} from 'lucide-vue-next'
import { useLanguage } from '~/composables/useLanguage'
import { useTenancyStore } from '~/stores/tenancy'
import { useSupplierStore } from '~/stores/suppliers'
import { formatQuantity } from '~/utils/units'
import type { Purchase, PurchaseLine } from '~/types/purchase'

type PreviewMode = 'a4' | 'pos'

interface PreviewLine {
  key: string
  title: string
  titleAr: string
  sku: string
  unit: string
  quantity: number
  unitCost: number
  discount: number
  vatRate: number
  net: number
  tax: number
  gross: number
}

const props = withDefaults(defineProps<{
  purchase: Purchase | null
  isOpen: boolean
  previewMode?: PreviewMode
}>(), {
  previewMode: 'a4'
})

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t, isRtl } = useLanguage()
const tenancyStore = useTenancyStore()
const supplierStore = useSupplierStore()

const mode = ref<PreviewMode>(props.previewMode)
const purchase = computed(() => props.purchase)

const company = computed(() => tenancyStore.company)
const supplier = computed(() =>
  props.purchase
    ? supplierStore.suppliers.find((row) => row.id === props.purchase!.supplier_id) ?? null
    : null
)

const companyAddress = computed(() => {
  const c = company.value
  if (!c) return ''
  return [c.plot, c.building, c.street, c.city_subdivision, c.city, c.postal]
    .filter((part) => Boolean(part && part.trim()))
    .join(' · ')
})

const supplierAddress = computed(() => {
  const s = supplier.value
  if (!s) return ''
  return [s.plot, s.building, s.street, s.city_subdivision, s.city, s.postal]
    .filter((part) => Boolean(part && part.trim()))
    .join(' · ')
})

function lineName(line: PurchaseLine): string {
  const en = line.product_name_en?.trim() ?? ''
  const ar = line.product_name_ar?.trim() ?? ''
  return (isRtl.value ? (ar || en) : (en || ar)) || ''
}

const lines = computed<PreviewLine[]>(() => {
  const p = props.purchase
  if (!p) return []
  return p.items.map((line, index) => ({
    key: `line-${index}`,
    title: lineName(line),
    titleAr: line.product_name_ar?.trim() ?? '',
    sku: line.sku || line.barcode || '',
    unit: line.unit || '',
    quantity: line.quantity,
    unitCost: line.unit_cost,
    discount: line.discount_amount || 0,
    vatRate: line.vat_rate || 0,
    net: line.net_amount,
    tax: line.tax_amount,
    gross: line.line_total
  }))
})

const hasLineDiscount = computed(() => lines.value.some((line) => line.discount > 0))

function vatLabel(rate: number): string {
  return `${Number((rate * 100).toFixed(2))}%`
}

function money(value: number): string {
  return (Number.isFinite(value) ? value : 0).toFixed(2)
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`
}

function paidLabel(): string {
  return props.purchase?.paid_status === 'Due' ? t('due') : t('paid')
}

function paymentLabel(): string {
  const method = props.purchase?.payment_method
  return method === 'bank' ? t('bankTransfer') : method ? t(method) : ''
}

watch(
  [() => props.isOpen, () => props.purchase],
  ([open, p]) => {
    if (!open || !p) return
    mode.value = props.previewMode
    if (!tenancyStore.isLoaded) void tenancyStore.fetchAll()
    if (!supplierStore.isLoaded) void supplierStore.fetchSuppliers()
  },
  { immediate: true }
)

const PRINT_STYLE_ID = 'purchase-print-page'
function updatePrintPageStyle() {
  if (typeof document === 'undefined') return
  let style = document.getElementById(PRINT_STYLE_ID) as HTMLStyleElement | null
  if (!props.isOpen) {
    style?.remove()
    return
  }
  if (!style) {
    style = document.createElement('style')
    style.id = PRINT_STYLE_ID
    document.head.appendChild(style)
  }
  style.textContent = mode.value === 'a4'
    ? `@media print {
      @page { size: A4 portrait; margin: 0; }
      body { background: #fff; }
      .no-print { display: none !important; }
      .lh-header { position: fixed; top: 0; left: 0; right: 0; width: 100%; height: auto; z-index: 1; }
      .lh-footer { position: fixed; bottom: 0; left: 0; right: 0; width: 100%; height: auto; z-index: 1; }
      .lh-watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 52%; opacity: 0.08; z-index: 0; pointer-events: none; }
      .lh-body { position: relative; z-index: 2; padding: 42mm 16mm 34mm 16mm; }
    }`
    : '@page { size: 80mm auto; margin: 2mm; }'
}

watch([() => props.isOpen, mode], updatePrintPageStyle, { immediate: true })

onUnmounted(() => {
  if (typeof document !== 'undefined') {
    document.getElementById(PRINT_STYLE_ID)?.remove()
  }
})

function triggerPrint() {
  updatePrintPageStyle()
  window.print()
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && purchase"
      data-invoice-layer
      class="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-6 bg-slate-900/60 backdrop-blur-sm print:static print:block print:p-0 print:bg-white print:backdrop-blur-none"
      @keydown.esc="emit('close')"
    >
      <div
        data-invoice-card
        class="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[96dvh] border border-slate-200 print:static print:block print:max-w-none print:max-h-none print:overflow-visible print:border-0 print:shadow-none print:rounded-none"
      >
        <!-- Top bar (screen only) -->
        <div
          data-invoice-chrome
          class="shrink-0 px-4 py-3 flex items-center justify-between gap-2 text-white bg-slate-900 print:hidden"
        >
          <div class="flex items-center gap-2 min-w-0">
            <Eye class="w-5 h-5 text-slate-300 shrink-0" />
            <h3 class="font-bold text-sm truncate">{{ t('purchasePreviewTitle') }}</h3>
            <span class="hidden sm:inline text-[11px] font-mono text-slate-300 truncate" dir="ltr">
              · {{ purchase.purchase_number }}
            </span>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors shrink-0"
            :title="t('closeBtn')"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Format controls (screen only) -->
        <div
          data-invoice-chrome
          class="shrink-0 px-3 sm:px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center gap-2 print:hidden"
        >
          <div class="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              class="h-8 px-3 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors"
              :class="mode === 'a4' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
              @click="mode = 'a4'"
            >
              <FileText class="w-3.5 h-3.5" />
              <span>{{ t('previewA4') }}</span>
            </button>
            <button
              type="button"
              class="h-8 px-3 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors"
              :class="mode === 'pos' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
              @click="mode = 'pos'"
            >
              <Receipt class="w-3.5 h-3.5" />
              <span>{{ t('previewPos') }}</span>
            </button>
          </div>
          <div class="flex-1"></div>
        </div>

        <!-- Preview scroll area -->
        <div
          data-invoice-scroll
          class="flex-1 min-h-0 overflow-auto p-3 sm:p-5 bg-slate-100 print:overflow-visible print:p-0 print:bg-white print:block"
        >
          <!-- ============ A4 preview ============ -->
          <div
            v-if="mode === 'a4'"
            data-print-root="a4"
            class="lh-page relative bg-white text-slate-900"
          >
            <img class="lh-header" src="/letterhead/header.jpg" alt="Header" />
            <img class="lh-footer" src="/letterhead/footer.png" alt="Footer" />
            <img class="lh-watermark" src="/letterhead/logo.png" alt="" />
            <div class="lh-body">
            <!-- Company header -->
            <div class="border-b-2 border-slate-900 pb-4 space-y-1">
              <h1 class="text-xl sm:text-2xl font-black leading-tight break-words">
                {{ company?.name || 'Advance ERP' }}
              </h1>
              <p v-if="companyAddress" class="text-xs text-slate-500 break-words">{{ companyAddress }}</p>
              <p class="text-xs text-slate-600 break-words">
                <span v-if="company?.crn">
                  <span class="font-bold">{{ t('crnLabel') }}:</span>
                  <span class="font-mono font-bold" dir="ltr">{{ company.crn }}</span>
                </span>
                <span v-if="company?.crn && company?.phone" class="mx-1.5">·</span>
                <span v-if="company?.phone">
                  <span class="font-bold">{{ t('phoneLabel') }}:</span>
                  <span class="font-mono font-bold" dir="ltr">{{ company.phone }}</span>
                </span>
                <span v-if="(company?.crn || company?.phone) && company?.vat_number" class="mx-1.5">·</span>
                <span v-if="company?.vat_number">
                  <span class="font-bold">{{ t('vatNumber') }}:</span>
                  <span class="font-mono font-bold" dir="ltr">{{ company.vat_number }}</span>
                </span>
              </p>
            </div>

            <!-- Supplier info -->
            <div class="pt-4">
              <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('supplierLabel') }}</p>
                <div class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-slate-600">
                  <p class="text-xs font-bold text-slate-800 break-words">{{ purchase.supplier_name || '—' }}</p>
                  <p>
                    <span class="font-bold">{{ t('codeLabel') }}:</span>
                    <span class="font-mono" dir="ltr">{{ purchase.supplier_code }}</span>
                  </p>
                  <p v-if="purchase.supplier_vat_number">
                    <span class="font-bold">{{ t('vatNumber') }}:</span>
                    <span class="font-mono" dir="ltr">{{ purchase.supplier_vat_number }}</span>
                  </p>
                  <p v-if="supplier?.crn">
                    <span class="font-bold">{{ t('crnLabel') }}:</span>
                    <span class="font-mono" dir="ltr">{{ supplier.crn }}</span>
                  </p>
                  <p v-if="supplier?.phone">
                    <span class="font-bold">{{ t('phoneLabel') }}:</span>
                    <span class="font-mono" dir="ltr">{{ supplier.phone }}</span>
                  </p>
                </div>
                <p v-if="supplierAddress" class="text-[11px] text-slate-500 mt-0.5 break-words">
                  {{ supplierAddress }}
                </p>
              </div>
            </div>

            <!-- Purchase summary -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-4">
              <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p class="text-base sm:text-lg font-black text-slate-900 leading-tight">{{ t('purchaseInvoiceTitle') }}</p>
                <p class="text-[11px] font-semibold text-slate-500">{{ t('purchaseInvoiceSubtitle') }}</p>
                <dl class="text-[11px] space-y-0.5 pt-1.5">
                  <div class="flex justify-between gap-2">
                    <dt class="text-slate-500">{{ t('purchaseNumberLabel') }}:</dt>
                    <dd class="font-mono font-bold" dir="ltr">{{ purchase.purchase_number }}</dd>
                  </div>
                  <div v-if="purchase.supplier_invoice_no" class="flex justify-between gap-2">
                    <dt class="text-slate-500">{{ t('supplierInvoiceNo') }}:</dt>
                    <dd class="font-mono font-bold" dir="ltr">{{ purchase.supplier_invoice_no }}</dd>
                  </div>
                  <div class="flex justify-between gap-2">
                    <dt class="text-slate-500">{{ t('purchaseDateLabel') }}:</dt>
                    <dd class="font-mono">{{ formatDateTime(purchase.created_at) }}</dd>
                  </div>
                </dl>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <div class="flex items-center justify-between gap-2">
                  <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">{{ t('paymentMethod') }}</p>
                  <span
                    class="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold"
                    :class="purchase.paid_status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'"
                  >
                    {{ paidLabel() }}
                  </span>
                </div>
                <p class="text-xs font-bold text-slate-800 uppercase">{{ paymentLabel() }}</p>
                <p v-if="purchase.notes" class="text-[11px] text-slate-600 mt-1 break-words">
                  <span class="font-bold">{{ t('notes') }}:</span> {{ purchase.notes }}
                </p>
              </div>
            </div>

            <!-- Line items -->
            <div class="pt-4">
              <p class="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">{{ t('purchaseLines') }}</p>
              <table class="w-full text-[11px] border-collapse border-2 border-slate-400">
                <thead class="bg-gradient-to-r from-indigo-600 to-blue-600">
                  <tr class="text-white">
                    <th class="px-2 py-2 text-start font-bold w-8 border border-slate-400">#</th>
                    <th class="px-2 py-2 text-start font-bold border border-slate-400">{{ t('productLabel') }}</th>
                    <th class="px-2 py-2 text-center font-bold border border-slate-400">{{ t('qty') }}</th>
                    <th class="px-2 py-2 text-center font-bold hidden sm:table-cell border border-slate-400">{{ t('unit') }}</th>
                    <th class="px-2 py-2 text-end font-bold border border-slate-400">{{ t('unitCost') }}</th>
                    <th v-if="hasLineDiscount" class="px-2 py-2 text-end font-bold border border-slate-400">{{ t('discount') }}</th>
                    <th class="px-2 py-2 text-center font-bold border border-slate-400">{{ t('vatRate') }}</th>
                    <th class="px-2 py-2 text-end font-bold border border-slate-400">{{ t('total') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(line, idx) in lines" :key="line.key" class="align-top">
                    <td class="px-2 py-1.5 font-mono text-slate-500 border border-slate-400">{{ idx + 1 }}</td>
                    <td class="px-2 py-1.5 border border-slate-400">
                      <p class="font-semibold text-slate-900 break-words">{{ line.title }}</p>
                      <p v-if="line.sku" class="text-[9px] text-slate-400 font-mono" dir="ltr">{{ line.sku }}</p>
                    </td>
                    <td class="px-2 py-1.5 text-center font-mono tabular-nums whitespace-nowrap border border-slate-400">
                      {{ formatQuantity(line.quantity) }}<span v-if="line.unit" class="sm:hidden text-[9px] text-slate-500"> {{ line.unit }}</span>
                    </td>
                    <td class="px-2 py-1.5 text-center whitespace-nowrap hidden sm:table-cell border border-slate-400">{{ line.unit }}</td>
                    <td class="px-2 py-1.5 text-end font-mono tabular-nums whitespace-nowrap border border-slate-400">{{ money(line.unitCost) }}</td>
                    <td v-if="hasLineDiscount" class="px-2 py-1.5 text-end font-mono tabular-nums whitespace-nowrap border border-slate-400">
                      {{ line.discount > 0 ? `-${money(line.discount)}` : '—' }}
                    </td>
                    <td class="px-2 py-1.5 text-center font-mono tabular-nums whitespace-nowrap border border-slate-400">{{ money(line.tax) }}</td>
                    <td class="px-2 py-1.5 text-end font-mono font-bold tabular-nums whitespace-nowrap border border-slate-400">{{ money(line.gross) }}</td>
                  </tr>
                  <tr v-if="lines.length === 0">
                    <td :colspan="hasLineDiscount ? 8 : 7" class="px-2 py-4 text-center text-slate-400 border border-slate-400">
                      {{ t('purchaseLines') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Totals -->
            <div class="flex justify-end pt-4 break-inside-avoid">
              <div class="w-full sm:w-64 shrink-0">
                <table class="w-full text-xs border-collapse border-2 border-slate-400">
                  <tbody>
                    <tr class="border-b border-slate-400">
                      <td class="px-2 py-1 text-slate-600">{{ t('subtotalExclTax') }}</td>
                      <td class="px-2 py-1 text-end font-mono tabular-nums">{{ money(purchase.subtotal) }} {{ t('sar') }}</td>
                    </tr>
                    <tr v-if="purchase.discount_amount > 0" class="border-b border-slate-400 text-rose-600">
                      <td class="px-2 py-1">{{ t('discountTotal') }}</td>
                      <td class="px-2 py-1 text-end font-mono tabular-nums">-{{ money(purchase.discount_amount) }} {{ t('sar') }}</td>
                    </tr>
                    <tr class="border-b border-slate-400 text-slate-600">
                      <td class="px-2 py-1">{{ t('vatRate') }}</td>
                      <td class="px-2 py-1 text-end font-mono tabular-nums">{{ money(purchase.tax_amount) }} {{ t('sar') }}</td>
                    </tr>
                    <tr class="bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-black">
                      <td class="px-2 py-1.5">{{ t('grandTotal') }}</td>
                      <td class="px-2 py-1.5 text-end font-mono tabular-nums">{{ money(purchase.grand_total) }} {{ t('sar') }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            </div>
          </div>

          <!-- ============ POS 80mm preview ============ -->
          <div
            v-else
            data-print-root="pos"
            class="mx-auto w-full max-w-[320px] bg-white text-slate-900 font-mono text-xs rounded-xl border border-slate-200 shadow-sm p-5 space-y-3"
          >
            <!-- Store header -->
            <div class="text-center border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
              <h2 class="font-black text-lg tracking-tight text-slate-900 font-sans break-words">
                {{ company?.name || 'Advance ERP' }}
              </h2>
              <div class="mt-1 text-[10px] text-slate-600 font-sans space-y-0.5 print:text-black">
                <p v-if="company?.crn">
                  {{ t('crnLabel') }}: <span class="font-bold" dir="ltr">{{ company.crn }}</span>
                </p>
                <p v-if="company?.phone">
                  {{ t('phoneLabel') }}: <span class="font-bold" dir="ltr">{{ company.phone }}</span>
                </p>
                <p v-if="company?.vat_number">
                  {{ t('vatNumber') }}: <span class="font-bold" dir="ltr">{{ company.vat_number }}</span>
                </p>
              </div>
              <div class="mt-2 text-sm font-bold text-emerald-900 bg-emerald-50 py-1 rounded font-sans print:bg-transparent print:border print:border-black">
                {{ t('purchaseInvoiceTitle') }}
              </div>
              <p class="text-[10px] text-slate-600 mt-1 tracking-wider">{{ t('purchaseInvoiceSubtitle') }}</p>
              <span
                class="mt-1 inline-flex px-2 py-0.5 rounded text-[11px] font-bold font-sans"
                :class="purchase.paid_status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
              >
                {{ paidLabel() }}
              </span>
            </div>

            <!-- Metadata -->
            <div class="text-xs space-y-1 border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
              <div class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('purchaseNumberLabel') }}:</span>
                <span class="font-bold tabular-nums" dir="ltr">{{ purchase.purchase_number }}</span>
              </div>
              <div v-if="purchase.supplier_invoice_no" class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('supplierInvoiceNo') }}:</span>
                <span class="font-bold tabular-nums" dir="ltr">{{ purchase.supplier_invoice_no }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('purchaseDateLabel') }}:</span>
                <span class="tabular-nums">{{ formatDateTime(purchase.created_at) }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('supplierLabel') }}:</span>
                <span class="font-sans font-semibold text-end break-words">{{ purchase.supplier_name }}</span>
              </div>
              <div v-if="purchase.supplier_vat_number" class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('vatNumber') }}:</span>
                <span class="font-bold" dir="ltr">{{ purchase.supplier_vat_number }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('paymentMethod') }}:</span>
                <span class="font-sans font-semibold uppercase">{{ paymentLabel() }}</span>
              </div>
            </div>

            <!-- Items -->
            <div class="border-b border-dashed border-slate-300 pb-3">
              <table class="w-full text-start text-xs">
                <thead>
                  <tr class="text-slate-600 border-b border-slate-300 font-sans">
                    <th class="py-1 text-start">{{ t('item') }}</th>
                    <th class="py-1 text-center">{{ t('qty') }}</th>
                    <th class="py-1 text-end">{{ t('total') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  <tr v-for="line in lines" :key="line.key" class="break-inside-avoid">
                    <td class="py-1.5 pe-1 font-sans font-semibold">
                      <div class="break-words">{{ line.title }}</div>
                      <div
                        v-if="line.titleAr && line.titleAr !== line.title"
                        class="text-xs font-arabic font-medium text-slate-800 break-words leading-snug"
                        dir="rtl"
                      >
                        {{ line.titleAr }}
                      </div>
                      <div class="text-[10px] text-slate-600 font-mono tabular-nums">
                        @ {{ money(line.unitCost) }}<span v-if="line.discount > 0"> · -{{ money(line.discount) }}</span>
                      </div>
                    </td>
                    <td class="py-1.5 text-center font-bold tabular-nums whitespace-nowrap">
                      {{ formatQuantity(line.quantity) }}<span v-if="line.unit" class="text-[10px] text-slate-600 font-sans"> {{ line.unit }}</span>
                    </td>
                    <td class="py-1.5 text-end font-bold font-mono tabular-nums whitespace-nowrap">
                      {{ money(line.gross) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Totals -->
            <div class="space-y-1 text-xs border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
              <div class="flex justify-between">
                <span class="text-slate-600 font-sans">{{ t('subtotalExclTax') }}:</span>
                <span class="tabular-nums">{{ money(purchase.subtotal) }} {{ t('sar') }}</span>
              </div>
              <div v-if="purchase.discount_amount > 0" class="flex justify-between text-rose-600 font-bold">
                <span class="font-sans">{{ t('discountTotal') }}:</span>
                <span class="tabular-nums">-{{ money(purchase.discount_amount) }} {{ t('sar') }}</span>
              </div>
              <div class="flex justify-between text-slate-600">
                <span class="font-sans">{{ t('vatRate') }}:</span>
                <span class="tabular-nums">{{ money(purchase.tax_amount) }} {{ t('sar') }}</span>
              </div>
              <div class="flex justify-between text-sm font-black pt-1.5 border-t border-slate-300 text-slate-900">
                <span class="font-sans">{{ t('grandTotal') }}:</span>
                <span class="tabular-nums">{{ money(purchase.grand_total) }} {{ t('sar') }}</span>
              </div>
            </div>

            <p v-if="purchase.notes" class="text-[11px] text-slate-600 font-sans break-words">
              {{ t('notes') }}: {{ purchase.notes }}
            </p>
          </div>
        </div>

        <!-- Actions (screen only) -->
        <div
          data-invoice-chrome
          class="shrink-0 p-3 sm:p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-2 sm:gap-3 print:hidden"
        >
          <button
            type="button"
            class="flex-1 h-12 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-md"
            @click="triggerPrint"
          >
            <Printer class="w-4 h-4" />
            <span>{{ t('printBtn') }}</span>
          </button>
          <button
            type="button"
            class="h-12 px-4 bg-white hover:bg-slate-50 text-slate-700 rounded-xl font-bold text-xs sm:text-sm border border-slate-200 transition-colors flex items-center justify-center gap-2"
            @click="emit('close')"
          >
            <X class="w-4 h-4" />
            <span>{{ t('closeBtn') }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.lh-page { width: 210mm; margin: 0 auto; position: relative; min-height: 297mm; }
@media screen {
  .lh-page { box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
  .lh-header { position: absolute; top: 0; left: 0; right: 0; width: 100%; height: auto; z-index: 1; }
  .lh-footer { position: absolute; bottom: 0; left: 0; right: 0; width: 100%; height: auto; z-index: 1; }
  .lh-watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 52%; opacity: 0.08; z-index: 0; pointer-events: none; }
  .lh-body { position: relative; z-index: 2; padding: 42mm 16mm 34mm 16mm; }
}
</style>
