<script setup lang="ts">
import { 
  Printer, 
  PlusCircle, 
  CheckCircle, 
  X,
  Share2
} from 'lucide-vue-next'
import QRCode from 'qrcode'
import type { Invoice } from '~/types/order'
import { useLanguage } from '~/composables/useLanguage'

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

watch([() => props.isOpen, () => props.invoice], async ([open, inv]) => {
  if (open && inv) {
    await nextTick()
    if (qrCanvasRef.value) {
      // Build ZATCA TLV or readable QR representation
      const qrData = `Seller: Al-Reda Grocery\nVAT: ${inv.vat_number}\nDate: ${inv.created_at}\nTotal: ${inv.grand_total.toFixed(2)} SAR\nVAT: ${inv.tax_amount.toFixed(2)} SAR\nInvoice: ${inv.invoice_number}`
      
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

// Shortcut (Enter prints, Esc closes/new sale)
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
    class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
  >
    <div class="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-200">
      <!-- Success Header -->
      <div class="bg-brand-600 text-white p-4 flex items-center justify-between shrink-0">
        <div class="flex items-center space-x-2 rtl:space-x-reverse">
          <CheckCircle class="w-5 h-5 text-brand-200" />
          <h3 class="font-bold text-sm">{{ isRtl ? 'تمت عملية البيع بنجاح' : 'Sale Completed Successfully' }}</h3>
        </div>
        <button 
          @click="emit('new-sale')" 
          class="p-1 rounded-lg text-white/80 hover:text-white hover:bg-brand-700 transition-colors"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Printable 80mm Thermal Receipt Simulation -->
      <div class="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 flex justify-center">
        <div 
          id="thermal-receipt"
          class="w-full max-w-[320px] bg-white p-5 rounded-lg shadow-sm border border-slate-200 text-slate-800 font-mono text-xs space-y-3"
        >
          <!-- Store Header -->
          <div class="text-center border-b border-dashed border-slate-300 pb-3">
            <h2 class="font-black text-base tracking-tight text-slate-900">
              {{ isRtl ? 'بقالة الرضا والبركة' : 'Al-Reda Grocery' }}
            </h2>
            <p class="text-[10px] text-slate-600 font-sans mt-0.5">
              {{ isRtl ? 'مؤسسة البيع بالتجزئة للمواد الغذائية' : 'Food Retail Establishment' }}
            </p>
            <p class="text-[10px] text-slate-500 font-sans">
              {{ invoice.branch_name_ar }} - الرياض
            </p>
            <div class="mt-2 text-[11px] font-bold text-brand-800 bg-brand-50 py-0.5 rounded">
              {{ t('receiptTitle') }}
            </div>
            <p class="text-[9px] text-slate-500 mt-0.5">SIMPLIFIED TAX INVOICE</p>
          </div>

          <!-- Metadata -->
          <div class="text-[11px] space-y-1 border-b border-dashed border-slate-300 pb-3">
            <div class="flex justify-between">
              <span class="text-slate-500">{{ t('vatNumber') }}:</span>
              <span class="font-bold">{{ invoice.vat_number }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">{{ t('invoiceNo') }}:</span>
              <span class="font-bold">{{ invoice.invoice_number }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">{{ t('date') }}:</span>
              <span>{{ new Date(invoice.created_at).toLocaleDateString() }} {{ new Date(invoice.created_at).toLocaleTimeString() }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">{{ t('cashier') }}:</span>
              <span>{{ invoice.cashier_name }}</span>
            </div>
          </div>

          <!-- Items Table -->
          <div class="border-b border-dashed border-slate-300 pb-3">
            <table class="w-full text-start text-[11px]">
              <thead>
                <tr class="text-slate-500 border-b border-slate-200">
                  <th class="py-1 text-start">{{ t('item') }}</th>
                  <th class="py-1 text-center">{{ t('qty') }}</th>
                  <th class="py-1 text-end">{{ t('total') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="item in invoice.items" :key="item.id">
                  <td class="py-1.5 pe-1 font-sans font-medium">
                    <div>{{ isRtl ? item.product.name_ar : item.product.name_en }}</div>
                    <div class="text-[9px] text-slate-400 font-mono">@ {{ item.unit_price.toFixed(2) }}</div>
                  </td>
                  <td class="py-1.5 text-center font-bold">{{ item.quantity }}</td>
                  <td class="py-1.5 text-end font-bold font-mono">
                    {{ ((item.unit_price * item.quantity) - item.discount_amount).toFixed(2) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Totals Breakdown -->
          <div class="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
            <div class="flex justify-between">
              <span class="text-slate-600">{{ t('subtotalExclTax') }}:</span>
              <span>{{ invoice.subtotal.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div class="flex justify-between text-slate-600">
              <span>{{ t('vatRate') }}:</span>
              <span>{{ invoice.tax_amount.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div v-if="invoice.discount_amount > 0" class="flex justify-between text-rose-600 font-bold">
              <span>{{ t('discountTotal') }}:</span>
              <span>-{{ invoice.discount_amount.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div class="flex justify-between text-xs font-black pt-1 border-t border-slate-200 text-slate-900">
              <span>{{ t('netPayable') }}:</span>
              <span>{{ invoice.grand_total.toFixed(2) }} {{ t('sar') }}</span>
            </div>
          </div>

          <!-- Payment Info -->
          <div class="text-[11px] space-y-0.5 border-b border-dashed border-slate-300 pb-3">
            <div class="flex justify-between font-bold">
              <span>{{ isRtl ? 'طريقة السداد:' : 'Payment:' }}</span>
              <span class="uppercase">{{ invoice.payment.method }}</span>
            </div>
            <div v-if="invoice.payment.cash_tendered" class="flex justify-between text-slate-600">
              <span>{{ t('tenderedAmount') }}:</span>
              <span>{{ invoice.payment.cash_tendered.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div v-if="invoice.payment.cash_change" class="flex justify-between text-slate-600">
              <span>{{ t('changeDue') }}:</span>
              <span>{{ invoice.payment.cash_change.toFixed(2) }} {{ t('sar') }}</span>
            </div>
            <div v-if="invoice.payment.card_ref" class="flex justify-between text-slate-600">
              <span>{{ isRtl ? 'مرجع مدى:' : 'Mada Ref:' }}</span>
              <span>{{ invoice.payment.card_ref }}</span>
            </div>
          </div>

          <!-- ZATCA QR Code & Footer Note -->
          <div class="flex flex-col items-center pt-1 text-center space-y-2">
            <canvas ref="qrCanvasRef" class="w-28 h-28 border border-slate-200 rounded p-1 bg-white"></canvas>
            <p class="text-[9px] text-slate-400 font-sans max-w-[240px] leading-tight">
              {{ t('zatcaComplianceNotice') }}
            </p>
            <p class="text-[10px] font-bold text-slate-700 font-sans">
              {{ t('thanksCustomer') }}
            </p>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
        <button
          @click="triggerPrint"
          class="flex-1 h-12 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-sm transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse shadow-md"
        >
          <Printer class="w-4 h-4" />
          <span>{{ t('printReceipt') }}</span>
        </button>

        <button
          @click="emit('new-sale')"
          class="flex-1 h-12 bg-brand-600 hover:bg-brand-500 text-white rounded-xl font-bold text-sm transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse shadow-md shadow-brand-600/20"
        >
          <PlusCircle class="w-4 h-4" />
          <span>{{ t('newSale') }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
