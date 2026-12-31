<script setup lang="ts">
definePageMeta({ layout: 'admin' })

const printStyleId = 'letterhead-sample-print'
function updatePrintStyle() {
  if (typeof document === 'undefined') return
  let style = document.getElementById(printStyleId) as HTMLStyleElement | null
  if (!style) {
    style = document.createElement('style')
    style.id = printStyleId
    document.head.appendChild(style)
  }
  style.textContent = `
    @media print {
      @page { size: A4 portrait; margin: 0; }
      body { background: #fff; }
      .no-print { display: none !important; }
      .lh-header { position: fixed; top: 0; left: 0; right: 0; width: 100%; height: auto; z-index: 1; }
      .lh-footer { position: fixed; bottom: 0; left: 0; right: 0; width: 100%; height: auto; z-index: 1; }
      .lh-watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 52%; opacity: 0.08; z-index: 0; pointer-events: none; }
      .lh-body { position: relative; z-index: 2; padding: 42mm 16mm 34mm 16mm; }
    }
  `
}
onMounted(updatePrintStyle)
onUnmounted(() => {
  if (typeof document !== 'undefined') document.getElementById(printStyleId)?.remove()
})

function triggerPrint() {
  updatePrintStyle()
  window.print()
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-4">
    <div class="no-print bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
      <div>
        <h2 class="font-black text-slate-900 text-sm sm:text-base leading-tight">Letterhead print sample</h2>
        <p class="text-[11px] text-slate-500">Header + footer images, transparent logo watermark, sample invoice content.</p>
      </div>
      <button type="button" @click="triggerPrint"
        class="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2">
        Print
      </button>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div class="lh-page relative bg-white" style="min-height: 297mm;">
        <img class="lh-header" src="/letterhead/header.jpg" alt="Header" />
        <img class="lh-footer" src="/letterhead/footer.png" alt="Footer" />
        <img class="lh-watermark" src="/letterhead/logo.png" alt="" />

        <div class="lh-body">
          <div class="border-b-2 border-slate-900 pb-3 space-y-1">
            <h1 class="text-xl font-black leading-tight">AIR HOME COMPANY.</h1>
            <p class="text-xs text-slate-500">شركة إير هوم</p>
            <p class="text-[11px] text-slate-600">CR No.: 7051072366 · VAT No.: 314101727700003</p>
          </div>

          <div class="pt-4 grid grid-cols-2 gap-3 text-[11px]">
            <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Invoice</p>
              <p class="text-base font-black text-slate-900">INV-20261230-0001</p>
              <p class="text-slate-500">Date: 30 Dec 2026</p>
              <p class="text-slate-500">Cashier: Admin</p>
            </div>
            <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer</p>
              <p class="font-bold text-slate-800">Sample Customer</p>
              <p class="text-slate-500">VAT: 300000000000003</p>
            </div>
          </div>

          <div class="pt-4">
            <table class="w-full text-[11px] border border-slate-200">
              <thead class="bg-slate-100">
                <tr class="text-slate-600">
                  <th class="px-2 py-2 text-start font-bold w-8">#</th>
                  <th class="px-2 py-2 text-start font-bold">Product</th>
                  <th class="px-2 py-2 text-center font-bold">Qty</th>
                  <th class="px-2 py-2 text-end font-bold">Unit price</th>
                  <th class="px-2 py-2 text-end font-bold">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="i in 8" :key="i" class="border-t border-slate-200">
                  <td class="px-2 py-1.5 font-mono text-slate-500">{{ i }}</td>
                  <td class="px-2 py-1.5 font-semibold text-slate-900">Sample product {{ i }}</td>
                  <td class="px-2 py-1.5 text-center font-mono">{{ i }}</td>
                  <td class="px-2 py-1.5 text-end font-mono">10.00</td>
                  <td class="px-2 py-1.5 text-end font-mono font-bold">{{ (i * 10).toFixed(2) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="flex justify-end pt-4">
            <div class="w-64 space-y-1 text-xs">
              <div class="flex justify-between gap-2">
                <span class="text-slate-600">Subtotal</span>
                <span class="font-mono">360.00 SAR</span>
              </div>
              <div class="flex justify-between gap-2 text-slate-600">
                <span>VAT (15%)</span>
                <span class="font-mono">54.00 SAR</span>
              </div>
              <div class="flex justify-between gap-2 pt-1.5 mt-1 border-t border-slate-300 text-sm font-black">
                <span>Total</span>
                <span class="font-mono">414.00 SAR</span>
              </div>
            </div>
          </div>

          <div class="pt-6 mt-6 border-t border-slate-200 text-center">
            <p class="text-xs font-bold text-slate-700">Thank you for your business.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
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
