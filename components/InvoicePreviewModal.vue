<script setup lang="ts">
import {
  Printer,
  PlusCircle,
  CheckCircle,
  Eye,
  X,
  FileText,
  Receipt
} from 'lucide-vue-next'
import QRCode from 'qrcode'
import type { Invoice, ServerInvoice, ServerInvoiceLine, ServerQuotation } from '~/types/order'
import type { CartItem } from '~/types/cart'
import type { Product } from '~/types/product'
import { useLanguage } from '~/composables/useLanguage'
import { formatVatRates } from '~/utils/money'
import { formatQuantity } from '~/utils/units'

type PreviewInvoice = Invoice | ServerInvoice | ServerQuotation
type PreviewMode = 'a4' | 'pos'
type VatMode = 'included' | 'excluded'

/** One printable line, built the same way from POS and ERP invoice shapes. */
interface PreviewLine {
  key: string
  productName: string
  /** Arabic product name, always printed under the English name on POS receipts. */
  productNameAr: string
  sku: string
  unitCode: string
  quantity: number
  /** Unit price as sold (VAT inclusive). */
  unitPrice: number
  /** Line discount as stored (VAT inclusive). */
  discount: number
  vatRate: number
  /** Line net after discount, excluding VAT. */
  net: number
  /** Line VAT amount. */
  tax: number
  /** Line total after discount, including VAT. */
  gross: number
  title: string
}

const props = withDefaults(defineProps<{
  invoice: PreviewInvoice | null
  isOpen: boolean
  /** Format shown when the modal opens. */
  previewMode?: PreviewMode
  /** Shows the green sale-completed header. */
  success?: boolean
  /** Replaces the Close button with New Sale. */
  showNewSale?: boolean
}>(), {
  previewMode: 'a4',
  success: false,
  showNewSale: false
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'new-sale'): void
}>()

const { t, isRtl } = useLanguage()

const invoice = computed(() => props.invoice)
const mode = ref<PreviewMode>(props.previewMode)
const vatMode = ref<VatMode>('included')

const qrDataUrl = ref('')
let qrToken = 0

function isServerInvoice(inv: PreviewInvoice): inv is ServerInvoice | ServerQuotation {
  return 'cashier_name_en' in inv
}

function isQuotationInvoice(inv: PreviewInvoice): inv is ServerQuotation {
  return 'quotation_number' in inv
}


function splitGross(gross: number, rate: number): { net: number; tax: number } {
  const safeGross = Math.max(0, gross)
  const net = Math.round((safeGross / (1 + rate)) * 100) / 100
  return { net, tax: Math.round((safeGross - net) * 100) / 100 }
}

function productNameOf(product: Product): string {
  const en = product.name_en?.trim() ?? ''
  const ar = product.name_ar?.trim() ?? ''
  return (isRtl.value ? (ar || en) : (en || ar)) || ''
}

function branchNameOf(inv: PreviewInvoice): string {
  const en = inv.branch_name_en?.trim() ?? ''
  const ar = inv.branch_name_ar?.trim() ?? ''
  return (isRtl.value ? (ar || en) : (en || ar)) || ''
}

const companyName = computed(() => invoice.value?.company_name?.trim() || '')
const branchName = computed(() => (invoice.value ? branchNameOf(invoice.value) : ''))

const cashierName = computed(() => {
  const inv = invoice.value
  if (!inv) return ''
  if (isServerInvoice(inv)) {
    return (isRtl.value ? (inv.cashier_name_ar || inv.cashier_name_en) : (inv.cashier_name_en || inv.cashier_name_ar)) || ''
  }
  return inv.cashier_name || ''
})

const customerName = computed(() => invoice.value?.customer_name?.trim() || '')
const invoiceNumber = computed(() => {
  const inv = invoice.value
  if (!inv) return ''
  return (inv as any).quotation_number || (inv as any).invoice_number || ''
})

const branchLocation = computed(() => invoice.value?.branch_location?.trim() || '')
const companyDetails = computed(() => invoice.value?.company_details ?? null)
const customerDetails = computed(() => invoice.value?.customer_details ?? null)
const sellerVat = computed(() => companyDetails.value?.vat_number?.trim() || invoice.value?.vat_number || '')
const sellerCrn = computed(() => companyDetails.value?.crn?.trim() || '')
const sellerPhone = computed(() => companyDetails.value?.phone?.trim() || '')

function addressLine(parts: Array<string | null | undefined>): string {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(' · ')
}

const companyAddress = computed(() => {
  const c = companyDetails.value
  if (!c) return ''
  return addressLine([
    c.plot ? `${t('plotLabel')}: ${c.plot}` : '',
    c.building ? `${t('buildingLabel')}: ${c.building}` : '',
    c.street ? `${t('streetLabel')}: ${c.street}` : '',
    c.city_subdivision ? `${t('citySubdivisionLabel')}: ${c.city_subdivision}` : '',
    c.city ? `${t('cityLabel')}: ${c.city}` : '',
    c.postal ? `${t('postalLabel')}: ${c.postal}` : ''
  ])
})

const customerAddress = computed(() => {
  const c = customerDetails.value
  if (!c) return ''
  return addressLine([
    c.plot ? `${t('plotLabel')}: ${c.plot}` : '',
    c.building ? `${t('buildingLabel')}: ${c.building}` : '',
    c.street ? `${t('streetLabel')}: ${c.street}` : '',
    c.city_subdivision ? `${t('citySubdivisionLabel')}: ${c.city_subdivision}` : '',
    c.city ? `${t('cityLabel')}: ${c.city}` : '',
    c.postal ? `${t('postalLabel')}: ${c.postal}` : ''
  ])
})

/** Raw lines without the editable title; recomputed only when the invoice changes. */
const baseLines = computed<Omit<PreviewLine, 'title'>[]>(() => {
  const inv = invoice.value
  if (!inv) return []
  return inv.items.map((row, index) => {
    const key = `line-${index}`
    if (isServerInvoice(inv)) {
      const line = row as ServerInvoiceLine
      const rate = line.product.vat_rate ?? 0
      const grossFallback = Math.max(0, line.unit_price * line.quantity - (line.discount_amount || 0))
      const split = splitGross(grossFallback, rate)
      const net = Number.isFinite(line.net_amount) ? line.net_amount : split.net
      const tax = Number.isFinite(line.tax_amount) ? line.tax_amount : split.tax
      const gross = Number.isFinite(line.line_total) ? line.line_total : net + tax
      return {
        key,
        productName: productNameOf(line.product),
        productNameAr: line.product.name_ar?.trim() ?? '',
        sku: line.product.sku || line.product.barcode || '',
        unitCode: line.unit_code || line.product.unit || '',
        quantity: line.quantity,
        unitPrice: line.unit_price,
        discount: line.discount_amount || 0,
        vatRate: rate,
        net,
        tax,
        gross
      }
    }
    const item = row as CartItem
    const rate = item.product.vat_rate ?? 0
    const gross = Math.max(0, item.unit_price * item.quantity - (item.discount_amount || 0))
    const split = splitGross(gross, rate)
    return {
      key,
      productName: productNameOf(item.product),
      productNameAr: item.product.name_ar?.trim() ?? '',
      sku: item.product.sku || item.product.barcode || '',
      unitCode: item.unit_code || item.product.unit || '',
      quantity: item.quantity,
      unitPrice: item.unit_price,
      discount: item.discount_amount || 0,
      vatRate: rate,
      net: split.net,
      tax: split.tax,
      gross
    }
  })
})

const lines = computed<PreviewLine[]>(() =>
  baseLines.value.map(line => ({
    ...line,
    title: line.productName
  }))
)

const showVat = computed(() => vatMode.value === 'included')
const hasLineDiscount = computed(() => lines.value.some(line => line.discount > 0))

const vatRatesLabel = computed(() =>
  formatVatRates([...new Set(lines.value.map(line => line.vatRate))].sort((a, b) => a - b))
)

const totals = computed(() => {
  const inv = invoice.value
  if (!inv) return { subtotal: 0, tax: 0, discount: 0, grand: 0, net: 0 }
  return {
    subtotal: inv.subtotal,
    tax: inv.tax_amount,
    discount: inv.discount_amount,
    grand: inv.grand_total,
    net: inv.subtotal
  }
})

const isErp = computed(() => invoice.value?.invoice_type === 'ERP')
const isReturn = computed(() => invoice.value?.invoice_type === 'INV-RET')
const isQuotation = computed(() => !!invoice.value && 'quotation_number' in invoice.value)

const invoiceHeading = computed(() => {
  if (isQuotation.value) return t('quotationTab') || 'Quotation'
  if (isReturn.value) return t('creditNoteTitle')
  return isErp.value ? t('taxInvoiceTitle') : t('receiptTitle')
})
const invoiceSubheading = computed(() => {
  if (isQuotation.value) return t('quotationTab') || 'Quotation'
  if (isReturn.value) return t('creditNoteSubtitle')
  return isErp.value ? t('taxInvoiceSubtitle') : t('receiptSubtitle')
})
const complianceNotice = computed(() =>
  isReturn.value ? t('zatcaCreditNoteNotice') : t('zatcaComplianceNotice')
)

function displayUnitPrice(line: PreviewLine): number {
  return showVat.value ? line.unitPrice : line.unitPrice / (1 + line.vatRate)
}

function displayDiscount(line: PreviewLine): number {
  return showVat.value ? line.discount : line.discount / (1 + line.vatRate)
}

function displayLineTotal(line: PreviewLine): number {
  return showVat.value ? line.gross : line.net
}

function money(value: number): string {
  return value.toFixed(2)
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`
}

function paidLabel(inv: PreviewInvoice): string {
  return inv.paid_status === 'Due' ? t('due') : t('paid')
}

async function renderQr(inv: PreviewInvoice) {
  if (isQuotationInvoice(inv)) return
  const token = ++qrToken
  qrDataUrl.value = ''
  try {
    const seller = inv.company_name?.trim() || inv.branch_name_en || ''
    const data = inv.qr_code_data
      || `Seller: ${seller}\nVAT: ${inv.vat_number}\nDate: ${inv.created_at}\nTotal: ${inv.grand_total.toFixed(2)} SAR\nVAT: ${inv.tax_amount.toFixed(2)} SAR\nInvoice: ${inv.invoice_number}`
    const url = await QRCode.toDataURL(data, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' }
    })
    if (token === qrToken) qrDataUrl.value = url
  } catch {
    // Without QR data the rest of the invoice still prints.
    if (token === qrToken) qrDataUrl.value = ''
  }
}

// Each open starts clean: invoice defaults and VAT included.
watch(
  [() => props.isOpen, () => props.invoice],
  ([open, inv]) => {
    if (!open || !inv) return
    mode.value = props.previewMode
    vatMode.value = 'included'
    void renderQr(inv)
  },
  { immediate: true }
)

// The active format controls the paper size while the preview is open.
const PRINT_STYLE_ID = 'invoice-print-page'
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
  qrToken++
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
      v-if="isOpen && invoice"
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
          class="shrink-0 px-4 py-3 flex items-center justify-between gap-2 text-white print:hidden"
          :class="success ? 'bg-gradient-to-r from-emerald-600 to-teal-600' : 'bg-slate-900'"
        >
          <div class="flex items-center gap-2 min-w-0">
            <CheckCircle v-if="success" class="w-5 h-5 text-emerald-100 shrink-0" />
            <Eye v-else class="w-5 h-5 text-slate-300 shrink-0" />
            <h3 class="font-bold text-sm truncate">
              {{ success ? (isRtl ? 'تمت عملية البيع بنجاح' : 'Sale Completed Successfully') : t('invoicePreviewTitle') }}
            </h3>
            <span v-if="!success" class="hidden sm:inline text-[11px] font-mono text-slate-300 truncate" dir="ltr">
              · {{ invoiceNumber }}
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

        <!-- Format, VAT and edit controls (screen only) -->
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

          <div class="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              class="h-8 px-3 rounded-lg text-[11px] font-bold transition-colors"
              :class="vatMode === 'included' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
              @click="vatMode = 'included'"
            >
              {{ t('vatIncluded') }}
            </button>
            <button
              type="button"
              class="h-8 px-3 rounded-lg text-[11px] font-bold transition-colors"
              :class="vatMode === 'excluded' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
              @click="vatMode = 'excluded'"
            >
              {{ t('vatExcluded') }}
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
              <!-- Row 1: Seller / company info -->
              <div class="border-b-2 border-slate-900 pb-4">
                <div class="flex items-start justify-between gap-4">
                  <div class="space-y-1 flex-1 min-w-0">
                <h1 class="text-xl sm:text-2xl font-black leading-tight break-words text-[#05954c]">
                  {{ companyName || branchName }}
                </h1>
                <p v-if="branchName && companyName" class="text-sm font-bold text-slate-700 break-words">
                  {{ branchName }}
                </p>
                <p v-if="branchLocation" class="text-xs text-slate-500 break-words">
                  {{ branchLocation }}
                </p>
                <p class="text-xs text-slate-600 break-words">
                  <span v-if="sellerCrn">
                    <span class="font-bold">{{ t('crnLabel') }}:</span>
                    <span class="font-mono font-bold" dir="ltr">{{ sellerCrn }}</span>
                  </span>
                  <span v-if="sellerCrn && sellerPhone" class="mx-1.5">·</span>
                  <span v-if="sellerPhone">
                    <span class="font-bold">{{ t('phoneLabel') }}:</span>
                    <span class="font-mono font-bold" dir="ltr">{{ sellerPhone }}</span>
                  </span>
                  <span v-if="(sellerCrn || sellerPhone) && sellerVat" class="mx-1.5">·</span>
                  <span>
                    <span class="font-bold">{{ t('vatNumber') }}:</span>
                    <span class="font-mono font-bold" dir="ltr">{{ sellerVat }}</span>
                  </span>
                </p>
                  </div>
                  <div class="shrink-0 text-end">
                    <img
                      v-if="qrDataUrl && !isQuotation"
                      :src="qrDataUrl"
                      alt="ZATCA QR"
                      class="w-24 h-24 border border-slate-200 p-1 bg-white"
                    >
                  </div>
                </div>
              </div>

              <!-- Row 2: Invoice info -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-0 pt-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-300">
                <div class="pr-3 py-2 text-start">
                  <div class="flex items-center justify-between gap-2">
                    <p class="text-base sm:text-lg font-black leading-tight" :class="isErp ? 'text-[#E51C24]' : 'text-slate-900'">{{ invoiceHeading }}</p>
                    <span
                      v-if="invoice.paid_status"
                      class="inline-flex px-2.5 py-1 rounded-md text-[10px] font-bold shrink-0"
                      :class="invoice.paid_status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'"
                    >
                      {{ paidLabel(invoice) }}
                    </span>
                  </div>
                  <p class="text-[11px] font-semibold text-[#E51C24]">{{ invoiceSubheading }}</p>
                  <dl class="text-[11px] space-y-0.5 pt-1.5">
                    <div class="flex justify-between gap-2">
                      <dt class="text-slate-500">{{ t('invoiceNo') }}:</dt>
                      <dd class="font-mono font-bold" dir="ltr">{{ invoiceNumber }}</dd>
                    </div>
                    <div v-if="invoice.invoice_reference" class="flex justify-between gap-2">
                      <dt class="text-slate-500">{{ t('originalInvoiceLabel') }}:</dt>
                      <dd class="font-mono font-bold" dir="ltr">{{ invoice.invoice_reference }}</dd>
                    </div>
                    <div v-if="invoice.return_reason" class="flex justify-between gap-2">
                      <dt class="text-slate-500">{{ t('returnReasonPrintLabel') }}:</dt>
                      <dd class="font-semibold break-words text-end">{{ invoice.return_reason }}</dd>
                    </div>
                    <div class="flex justify-between gap-2">
                      <dt class="text-slate-500">{{ t('date') }}:</dt>
                      <dd class="font-mono">{{ formatDateTime(invoice.created_at) }}</dd>
                    </div>
                    <div class="flex justify-between gap-2">
                      <dt class="text-slate-500">{{ t('cashier') }}:</dt>
                      <dd class="font-semibold">{{ cashierName }}</dd>
                    </div>
                    <div v-if="!isQuotation" class="flex justify-between gap-2">
                      <dt class="text-slate-500">{{ t('invoiceTypeLabel') }}:</dt>
                      <dd class="font-mono font-bold">{{ invoice.invoice_type }}</dd>
                    </div>

                  </dl>
                </div>
                <div v-if="customerName || customerDetails" class="px-3 py-2 text-[11px] space-y-0.5 text-end">
                  <p class="text-xs font-bold text-slate-800 break-words">
                    Customer Name: {{ customerDetails?.name }}
                  </p>
                  <p class="text-slate-600 break-words">
                    <span v-if="customerDetails?.vat_number">
                      <span class="font-bold">{{ t('vatNumber') }}:</span>
                      <span class="font-mono" dir="ltr">{{ customerDetails.vat_number }}</span>
                    </span>
                    <span v-if="customerDetails?.vat_number && (customerDetails?.crn || invoice.customer_id)" class="mx-1.5">·</span>
                    <span v-if="customerDetails?.crn">
                      <span class="font-bold">{{ t('crnLabel') }}:</span>
                      <span class="font-mono" dir="ltr">{{ customerDetails.crn }}</span>
                    </span>
                    <span v-if="!customerDetails && invoice.customer_id" class="text-[10px] text-slate-500 font-mono" dir="ltr">
                      #{{ invoice.customer_id }}
                    </span>
                  </p>
                  <p v-if="customerAddress" class="text-slate-500 break-words">
                    Address: {{ customerAddress }}
                  </p>
                </div>
              </div>

              <!-- Row 4: Line items -->
              <div class="pt-4">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                  <p class="text-[11px] font-bold uppercase tracking-wider text-slate-500">{{ t('invoiceLineItems') }}</p>
                  <p class="text-[10px] font-bold text-slate-500">{{ showVat ? t('vatIncluded') : t('vatExcluded') }}</p>
                </div>
                <table class="w-full text-[11px] border-collapse border-2 border-slate-400">
                  <thead class="bg-gradient-to-r from-[#F58A16] to-[#D46E0D]">
                    <tr class="text-white">
                      <th class="px-2 py-2 text-start font-bold w-8 border border-slate-400">#</th>
                      <th class="px-2 py-2 text-start font-bold border border-slate-400">{{ t('productLabel') }}</th>
                      <th class="px-2 py-2 text-center font-bold border border-slate-400">{{ t('qty') }}</th>
                      <th class="px-2 py-2 text-center font-bold hidden sm:table-cell border border-slate-400">{{ t('unit') }}</th>
                      <th class="px-2 py-2 text-end font-bold border border-slate-400">{{ t('unitPriceLabel') }}</th>
                      <th v-if="hasLineDiscount" class="px-2 py-2 text-end font-bold border border-slate-400">{{ t('discount') }}</th>
                      <th v-if="showVat" class="px-2 py-2 text-end font-bold border border-slate-400">{{ t('vatAmount') }}</th>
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
                        {{ formatQuantity(line.quantity) }}<span v-if="line.unitCode" class="sm:hidden text-[9px] text-slate-500"> {{ line.unitCode }}</span>
                      </td>
                      <td class="px-2 py-1.5 text-center whitespace-nowrap hidden sm:table-cell border border-slate-400">{{ line.unitCode }}</td>
                      <td class="px-2 py-1.5 text-end font-mono tabular-nums whitespace-nowrap border border-slate-400">{{ money(displayUnitPrice(line)) }}</td>
                      <td v-if="hasLineDiscount" class="px-2 py-1.5 text-end font-mono tabular-nums whitespace-nowrap border border-slate-400">
                        {{ line.discount > 0 ? `-${money(displayDiscount(line))}` : '—' }}
                      </td>
                      <td v-if="showVat" class="px-2 py-1.5 text-end font-mono tabular-nums whitespace-nowrap border border-slate-400">{{ money(line.tax) }}</td>
                      <td class="px-2 py-1.5 text-end font-mono font-bold tabular-nums whitespace-nowrap border border-slate-400">{{ money(displayLineTotal(line)) }}</td>
                    </tr>
                    <tr v-if="lines.length === 0">
                      <td :colspan="hasLineDiscount ? (showVat ? 8 : 7) : (showVat ? 7 : 6)" class="px-2 py-4 text-center text-slate-400 border border-slate-400">
                        {{ t('cartEmpty') }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- QR, totals and footer -->
              <div class="flex flex-col sm:flex-row justify-between gap-4 pt-4 break-inside-avoid">
                <div class="flex-1 min-w-0 text-[10px] text-slate-700 space-y-1">
                  <p class="text-[11px] font-bold text-slate-900">{{ t('termsConditionsTitle') }}</p>
                  <p class="whitespace-pre-line leading-snug">{{ t('termsConditions') }}</p>
                </div>
                <div class="w-full sm:w-64 shrink-0">
                  <table class="w-full text-xs border-collapse border-2 border-slate-400">
                    <tbody>
                      <tr class="border-b border-slate-400">
                        <td class="px-2 py-1 text-slate-600">{{ t('subtotalExclTax') }}</td>
                        <td class="px-2 py-1 text-end font-mono tabular-nums">{{ money(totals.subtotal) }} {{ t('sar') }}</td>
                      </tr>
                      <tr v-if="totals.discount > 0" class="border-b border-slate-400 text-rose-600">
                        <td class="px-2 py-1">{{ t('discountTotal') }}</td>
                        <td class="px-2 py-1 text-end font-mono tabular-nums">-{{ money(totals.discount) }} {{ t('sar') }}</td>
                      </tr>
                      <tr v-if="showVat" class="border-b border-slate-400 text-slate-600">
                        <td class="px-2 py-1">{{ t('vatRate') }}<template v-if="vatRatesLabel"> ({{ vatRatesLabel }})</template></td>
                        <td class="px-2 py-1 text-end font-mono tabular-nums">{{ money(totals.tax) }} {{ t('sar') }}</td>
                      </tr>
                      <tr class="bg-gradient-to-r from-[#F58A16] to-[#D46E0D] text-white font-black">
                        <td class="px-2 py-1.5">{{ showVat ? t('netPayable') : t('totalExclVat') }}</td>
                        <td class="px-2 py-1.5 text-end font-mono tabular-nums">{{ money(showVat ? totals.grand : totals.net) }} {{ t('sar') }}</td>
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
                {{ companyName || branchName }}
              </h2>
              <p v-if="branchName && companyName" class="text-xs text-slate-700 font-sans mt-0.5 break-words">
                {{ branchName }}
              </p>
              <p v-if="branchLocation" class="text-xs text-slate-600 font-sans break-words">
                {{ branchLocation }}
              </p>
              <div class="mt-1 text-[10px] text-slate-600 font-sans space-y-0.5 print:text-black">
                <p v-if="sellerCrn">
                  {{ t('crnLabel') }}: <span class="font-bold" dir="ltr">{{ sellerCrn }}</span>
                </p>
                <p v-if="sellerPhone">
                  {{ t('phoneLabel') }}: <span class="font-bold" dir="ltr">{{ sellerPhone }}</span>
                </p>
                <p>
                  {{ t('vatNumber') }}: <span class="font-bold" dir="ltr">{{ sellerVat }}</span>
                </p>
              </div>
              <div class="mt-2 text-sm font-bold text-emerald-900 bg-emerald-50 py-1 rounded font-sans print:bg-transparent print:border print:border-black">
                {{ invoiceHeading }}
              </div>
              <p class="text-[10px] text-slate-600 mt-1 tracking-wider">{{ invoiceSubheading }}</p>
              <span
                v-if="invoice.paid_status"
                class="mt-1 inline-flex px-2 py-0.5 rounded text-[11px] font-bold font-sans"
                :class="invoice.paid_status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
              >
                {{ paidLabel(invoice) }}
              </span>
            </div>

            <!-- Metadata -->
            <div class="text-xs space-y-1 border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
              <div class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('invoiceNo') }}:</span>
                <span class="font-bold tabular-nums" dir="ltr">{{ invoiceNumber }}</span>
              </div>
              <div v-if="invoice.invoice_reference" class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('originalInvoiceLabel') }}:</span>
                <span class="font-bold tabular-nums" dir="ltr">{{ invoice.invoice_reference }}</span>
              </div>
              <div v-if="invoice.return_reason" class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('returnReasonPrintLabel') }}:</span>
                <span class="font-sans font-semibold text-end break-words">{{ invoice.return_reason }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('date') }}:</span>
                <span class="tabular-nums">{{ formatDateTime(invoice.created_at) }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('cashier') }}:</span>
                <span class="font-sans font-semibold">{{ cashierName }}</span>
              </div>
              <div v-if="customerName" class="flex justify-between gap-2">
                <span class="text-slate-500 font-sans">{{ t('customerNameLabel') }}:</span>
                <span class="font-sans font-semibold text-end break-words">{{ customerName }}</span>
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
                        v-if="line.productNameAr && line.productNameAr !== line.title"
                        class="text-xs font-arabic font-medium text-slate-800 break-words leading-snug"
                        dir="rtl"
                      >
                        {{ line.productNameAr }}
                      </div>
                      <div class="text-[10px] text-slate-600 font-mono tabular-nums">
                        @ {{ money(displayUnitPrice(line)) }}<span v-if="line.discount > 0"> · -{{ money(displayDiscount(line)) }}</span>
                      </div>
                    </td>
                    <td class="py-1.5 text-center font-bold tabular-nums whitespace-nowrap">
                      {{ formatQuantity(line.quantity) }}<span v-if="line.unitCode" class="text-[10px] text-slate-600 font-sans"> {{ line.unitCode }}</span>
                    </td>
                    <td class="py-1.5 text-end font-bold font-mono tabular-nums whitespace-nowrap">
                      {{ money(displayLineTotal(line)) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Totals -->
            <div class="space-y-1 text-xs border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
              <div class="flex justify-between">
                <span class="text-slate-600 font-sans">{{ t('subtotalExclTax') }}:</span>
                <span class="tabular-nums">{{ money(totals.subtotal) }} {{ t('sar') }}</span>
              </div>
              <div v-if="showVat" class="flex justify-between text-slate-600">
                <span class="font-sans">
                  {{ t('vatRate') }}<template v-if="vatRatesLabel"> ({{ vatRatesLabel }})</template>:
                </span>
                <span class="tabular-nums">{{ money(totals.tax) }} {{ t('sar') }}</span>
              </div>
              <div v-if="totals.discount > 0" class="flex justify-between text-rose-600 font-bold">
                <span class="font-sans">{{ t('discountTotal') }}:</span>
                <span class="tabular-nums">-{{ money(totals.discount) }} {{ t('sar') }}</span>
              </div>
              <div v-if="!showVat" class="text-[10px] text-slate-600 font-sans">{{ t('vatExcluded') }}</div>
              <div class="flex justify-between text-sm font-black pt-1.5 border-t border-slate-300 text-slate-900">
                <span class="font-sans">{{ showVat ? t('netPayable') : t('totalExclVat') }}:</span>
                <span class="tabular-nums">{{ money(showVat ? totals.grand : totals.net) }} {{ t('sar') }}</span>
              </div>
            </div>

            <!-- Payment -->
            <div class="text-xs space-y-0.5 border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
              <div class="flex justify-between font-bold">
                <span class="font-sans">{{ t('paymentMethod') }}:</span>
                <span class="uppercase">{{ t(invoice.payment.method) }}</span>
              </div>
              <div v-if="invoice.payment.cash_tendered" class="flex justify-between text-slate-600">
                <span class="font-sans">{{ t('tenderedAmount') }}:</span>
                <span class="tabular-nums">{{ money(invoice.payment.cash_tendered) }} {{ t('sar') }}</span>
              </div>
              <div v-if="invoice.payment.cash_change" class="flex justify-between text-slate-600">
                <span class="font-sans">{{ t('changeDue') }}:</span>
                <span class="tabular-nums">{{ money(invoice.payment.cash_change) }} {{ t('sar') }}</span>
              </div>
              <div v-if="invoice.payment.card_ref" class="flex justify-between text-slate-600">
                <span class="font-sans">{{ t('cardRefLabel') }}:</span>
                <span class="font-mono" dir="ltr">{{ invoice.payment.card_ref }}</span>
              </div>
            </div>

            <!-- QR and footer -->
            <div class="flex flex-col items-center pt-1 text-center space-y-2 break-inside-avoid">
              <img
                v-if="qrDataUrl && !isQuotation"
                :src="qrDataUrl"
                alt="ZATCA QR"
                class="w-28 h-28 border border-slate-200 rounded p-1 bg-white"
              >
              <p v-if="showVat && !isQuotation" class="text-[10px] text-slate-600 font-sans max-w-[250px] leading-snug">
                {{ complianceNotice }}
              </p>
              <p class="text-xs font-bold text-slate-900 font-sans">{{ t('thanksCustomer') }}</p>
            </div>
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
            v-if="showNewSale"
            type="button"
            class="flex-1 h-12 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
            @click="emit('new-sale')"
          >
            <PlusCircle class="w-4 h-4" />
            <span>{{ t('newSale') }}</span>
          </button>
          <button
            v-else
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
