<script setup lang="ts">
import {
  Printer,
  PlusCircle,
  CheckCircle,
  X
} from 'lucide-vue-next'
import QRCode from 'qrcode'
import type { Invoice } from '~/types/order'
import { useLanguage } from '~/composables/useLanguage'
import { formatVatRates } from '~/utils/money'
import { formatQuantity } from '~/utils/units'

const props = defineProps<{
  invoice: Invoice | null
  isOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'new-sale'): void
}>()

const { t, isRtl } = useLanguage()
const qrCanvasRef = ref<HTMLCanvasElement | null>(null)

const companyDetails = computed(() => props.invoice?.company_details ?? null)
const sellerCrn = computed(() => companyDetails.value?.crn?.trim() || '')
const sellerPhone = computed(() => companyDetails.value?.phone?.trim() || '')
const sellerVat = computed(() => companyDetails.value?.vat_number?.trim() || props.invoice?.vat_number || '')

/** Rates actually charged on this invoice, e.g. "15%" or "0% / 15%". */
const vatLabel = computed(() => {
  const rates = [...new Set((props.invoice?.items ?? []).map(item => item.product.vat_rate ?? 0))]
  return formatVatRates(rates.sort((a, b) => a - b))
})

watch([() => props.isOpen, () => props.invoice], async ([open, inv]) => {
  if (open && inv) {
    await nextTick()
    if (qrCanvasRef.value) {
      const sellerName = inv.company_name?.trim() || inv.branch_name_en || ''
      const qrData = inv.qr_code_data || `Seller: ${sellerName}\nVAT: ${inv.vat_number}\nDate: ${inv.created_at}\nTotal: ${inv.grand_total.toFixed(2)} SAR\nVAT: ${inv.tax_amount.toFixed(2)} SAR\nInvoice: ${inv.invoice_number}`

      QRCode.toCanvas(qrCanvasRef.value, qrData, {
        width: 140,
        margin: 1,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      })
    }
  }
})

function triggerPrint() {
  window.print()
}

function handleKeydown(e: KeyboardEvent) {
  if (!props.isOpen) return
  if (e.key === 'Enter') {
    e.preventDefault()
    triggerPrint()
  } else if (e.key === 'Escape') {
    emit('new-sale')
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div
    v-if="isOpen && invoice"
    data-scanner-ignore
    class="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-fade-in print:static print:block print:p-0 print:bg-white print:backdrop-blur-none"
  >
    <div class="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95dvh] border border-slate-200 print:static print:block print:max-w-none print:max-h-none print:overflow-visible print:border-0 print:shadow-none print:rounded-none">
      <!-- Success Header (hidden on print) -->
      <div class="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-4 flex items-center justify-between shrink-0 print:hidden">
        <div class="flex items-center space-x-2 rtl:space-x-reverse">
          <CheckCircle class="w-5 h-5 text-emerald-100" />
          <h3 class="font-bold text-sm">{{ isRtl ? 'تمت عملية البيع بنجاح' : 'Sale Completed Successfully' }}</h3>
        </div>
        <button
          @click="emit('new-sale')"
          class="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors"
        >
          <X class="w-5 h-5" />
        </button>
      </div>
      <!-- Printable 80mm Thermal Receipt Simulation -->
      <div class="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 flex justify-center print:overflow-visible print:p-0 print:bg-white print:block">
        <div
          id="thermal-receipt"
          class="w-full max-w-[320px] bg-white p-5 rounded-xl shadow-sm border border-slate-200 text-slate-900 font-mono text-xs space-y-3 print:max-w-none print:shadow-none print:border-0 print:rounded-none"
        >
          <!-- Store Header -->
          <div class="text-center border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
            <h2 class="font-black text-base tracking-tight text-slate-900 font-sans">
              {{ invoice.company_name?.trim() || (isRtl ? invoice.branch_name_ar : invoice.branch_name_en) }}
            </h2>
            <p class="text-[10px] text-slate-600 font-sans mt-0.5">
              {{ isRtl ? invoice.branch_name_ar : invoice.branch_name_en }}
            </p>
            <p v-if="invoice.branch_location" class="text-[10px] text-slate-500 font-sans">
              {{ invoice.branch_location }}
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
            <div class="mt-2 text-[11px] font-bold text-emerald-900 bg-emerald-50 py-1 rounded font-sans print:bg-transparent print:border print:border-black">
              {{ t('receiptTitle') }}
            </div>
            <p class="text-[9px] text-slate-500 mt-1 tracking-wider">{{ isRtl ? 'SIMPLIFIED TAX INVOICE' : 'فاتورة ضريبية مبسطة' }}</p>
          </div>
          <!-- Metadata -->
          <div class="text-[11px] space-y-1 border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
            <div class="flex justify-between gap-2">
              <span class="text-slate-500 font-sans">{{ t('invoiceNo') }}:</span>
              <span class="font-bold tabular-nums">{{ invoice.invoice_number }}</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-slate-500 font-sans">{{ t('date') }}:</span>
              <span class="tabular-nums">{{ new Date(invoice.created_at).toLocaleDateString() }} {{ new Date(invoice.created_at).toLocaleTimeString() }}</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-slate-500 font-sans">{{ t('cashier') }}:</span>
              <span class="font-sans font-semibold">{{ invoice.cashier_name }}</span>
            </div>
          </div>
          <!-- Items Table -->
          <div class="border-b border-dashed border-slate-300 pb-3">
            <table class="w-full text-start text-[11px]">
              <thead>
                <tr class="text-slate-600 border-b border-slate-300 font-sans">
                  <th class="py-1 text-start">{{ t('item') }}</th>
                  <th class="py-1 text-center">{{ t('qty') }}</th>
                  <th class="py-1 text-end">{{ t('total') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="item in invoice.items" :key="item.id" class="break-inside-avoid">
                  <td class="py-1.5 pe-1 font-sans font-medium">
                    <div>{{ isRtl ? item.product.name_ar : item.product.name_en }}</div>
                    <div v-if="(isRtl ? item.product.name_en : item.product.name_ar) && (isRtl ? item.product.name_en : item.product.name_ar) !== (isRtl ? item.product.name_ar : item.product.name_en)" class="text-[10px] text-slate-700 font-sans">
                      {{ isRtl ? item.product.name_en : item.product.name_ar }}
                    </div>
                    <div class="text-[9px] text-slate-500 font-mono tabular-nums">@ {{ item.unit_price.toFixed(2) }}</div>
                  </td>
                  <td class="py-1.5 text-center font-bold tabular-nums whitespace-nowrap">
                    {{ formatQuantity(item.quantity) }}<span class="text-[9px] text-slate-500 font-sans"> {{ item.unit_code }}</span>
                  </td>
                  <td class="py-1.5 text-end font-bold font-mono tabular-nums">
                    {{ ((item.unit_price * item.quantity) - item.discount_amount).toFixed(2) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- Totals Breakdown -->
          <div class="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
            <div class="flex justify-between">
              <span class="text-slate-600 font-sans">{{ t('subtotalExclTax') }}:</span>
              <span class="tabular-nums">{{ invoice.subtotal.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div class="flex justify-between text-slate-600">
              <span class="font-sans">
                {{ t('vatRate') }}<template v-if="vatLabel"> ({{ vatLabel }})</template>:
              </span>
              <span class="tabular-nums">{{ invoice.tax_amount.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div v-if="invoice.discount_amount > 0" class="flex justify-between text-rose-600 font-bold">
              <span class="font-sans">{{ t('discountTotal') }}:</span>
              <span class="tabular-nums">-{{ invoice.discount_amount.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div class="flex justify-between text-xs font-black pt-1.5 border-t border-slate-300 text-slate-900">
              <span class="font-sans">{{ t('netPayable') }}:</span>
              <span class="tabular-nums">{{ invoice.grand_total.toFixed(2) }} {{ t('sar') }}</span>
            </div>
          </div>
          <!-- Payment Info -->
          <div class="text-[11px] space-y-0.5 border-b border-dashed border-slate-300 pb-3 break-inside-avoid">
            <div class="flex justify-between font-bold">
              <span class="font-sans">{{ isRtl ? 'طريقة السداد:' : 'Payment:' }}</span>
              <span class="uppercase">{{ invoice.payment.method }}</span>
            </div>
            <div v-if="invoice.payment.cash_tendered" class="flex justify-between text-slate-600">
              <span class="font-sans">{{ t('tenderedAmount') }}:</span>
              <span class="tabular-nums">{{ invoice.payment.cash_tendered.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div v-if="invoice.payment.cash_change" class="flex justify-between text-slate-600">
              <span class="font-sans">{{ t('changeDue') }}:</span>
              <span class="tabular-nums">{{ invoice.payment.cash_change.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div v-if="invoice.payment.card_ref" class="flex justify-between text-slate-600">
              <span class="font-sans">{{ isRtl ? 'مرجع مدى:' : 'Mada Ref:' }}</span>
              <span>{{ invoice.payment.card_ref }}</span>
            </div>
          </div>
          <!-- ZATCA QR Code & Footer Note -->
          <div class="flex flex-col items-center pt-1 text-center space-y-2 break-inside-avoid">
            <canvas ref="qrCanvasRef" class="w-28 h-28 border border-slate-200 rounded p-1 bg-white print:border-0"></canvas>
            <p class="text-[9px] text-slate-500 font-sans max-w-[240px] leading-tight">
              {{ t('zatcaComplianceNotice') }}
            </p>
            <p class="text-[10px] font-bold text-slate-800 font-sans">
              {{ t('thanksCustomer') }}
            </p>
          </div>
        </div>
      </div>
      <!-- Action Buttons (hidden on print) -->
      <div class="p-3 sm:p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-2 sm:gap-3 shrink-0 print:hidden">
        <button
          @click="triggerPrint"
          class="flex-1 h-12 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse shadow-md"
        >
          <Printer class="w-4 h-4" />
          <span>{{ t('printReceipt') }}</span>
        </button>
        <button
          @click="emit('new-sale')"
          class="flex-1 h-12 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse shadow-md shadow-emerald-600/20"
        >
          <PlusCircle class="w-4 h-4" />
          <span>{{ t('newSale') }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
