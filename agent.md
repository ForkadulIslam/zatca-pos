# Implementation Plan: Admin Sidebar "POS" Menu & Daily POS Report

Do **not** modify anything unrelated to this feature. Follow the existing codebase patterns in Nuxt 3 + Pinia (`layouts/admin.vue`, `composables/useLanguage.ts`, `composables/useApi.ts`) and NestJS + TypeORM (`backend/src/invoices/*`).

---

## 1. Backend: Add `GET /api/invoices/pos` Endpoint

### 1.1 `backend/src/invoices/invoices.service.ts`
Add a `findPosInvoices()` method (or extract a shared private helper `hydrateInvoices(headers: InvoiceEntity[]): Promise<Invoice[]>` used by both `findAll()` and `findPosInvoices()` to avoid duplicating the `details` lookup + `toRecord` mapping):

1. Query `this.invoices.find({ where: { invoice_type: 'POS' }, order: { created_at: 'DESC' } })`.
2. If `headers.length === 0`, return `[]`.
3. Fetch matching lines from `this.details` where `invoice_id: In(headers.map(h => h.id))` ordered by `line_number: 'ASC'`, group by `invoice_id`, and map each header with `this.toRecord(header, ...)`.

### 1.2 `backend/src/invoices/invoices.controller.ts`
Add a `@Get('pos')` route **before** `@Get(':id')` (so `'pos'` is not matched as `:id`):

```ts
@Get('pos')
findAllPos() {
  return this.invoicesService.findPosInvoices();
}
```

Because `backend/src/main.ts` sets `app.setGlobalPrefix('api')`, this exposes `GET /api/invoices/pos`.

---

## 2. Frontend Translations: `composables/useLanguage.ts`

Add/update keys in **both** the `ar` object (around line 109) and the `en` object (around line 300):

### Arabic (`ar`)
- Update `navPos`: `'POS'` (or `'نقطة البيع (POS)'` — if the user wants literal `"POS"`, set `navPos: 'POS'`)
- Add:
  - `posOnScreenMenu: 'على الشاشة'`
  - `dailyPosReportMenu: 'تقرير نقاط البيع اليومي'`
  - `dailyPosReportTitle: 'تقرير نقاط البيع اليومي'`
  - `invoiceNumber: 'رقم الفاتورة'`
  - `invoiceDate: 'التاريخ والوقت'`
  - `cashier: 'البائع'`
  - `paymentMethod: 'طريقة الدفع'`
  - `noPosInvoices: 'لا توجد فواتير نقاط بيع حتى الآن'`

### English (`en`)
- Update `navPos: 'POS'`
- Add:
  - `posOnScreenMenu: 'On Screen'`
  - `dailyPosReportMenu: 'Daily POS Report'`
  - `dailyPosReportTitle: 'Daily POS Report'`
  - `invoiceNumber: 'Invoice #'`
  - `invoiceDate: 'Date & Time'`
  - `cashier: 'Cashier'`
  - `paymentMethod: 'Payment'`
  - `noPosInvoices: 'No POS invoices found'`

---

## 3. Admin Sidebar Menu: `layouts/admin.vue`

Replace the single "Point of Sale" `<button>` (lines 194–203) with a collapsible **POS** menu group matching the exact pattern of `productsGroupOpen` (lines 205–242) and `businessGroupOpen` (lines 244–281):

### 3.1 Script (`<script setup lang="ts">`)
1. Import `FileBarChart` (or `Receipt` / `BarChart3`) and `Monitor` from `lucide-vue-next` if needed for submenu icons.
2. Add state:
   ```ts
   const posGroupOpen = ref(false)
   ```
3. Add `posItems` computed list:
   ```ts
   const posItems = computed(() => [
     { to: '/', label: t('posOnScreenMenu'), icon: Monitor, path: '/' },
     { to: '/admin/pos-report', label: t('dailyPosReportMenu'), icon: FileBarChart, path: '/admin/pos-report' }
   ])
   ```
4. Add `inPos` computed & update the `watch(() => route.path, ...)`:
   ```ts
   const inPos = computed(() => route.path.startsWith('/admin/pos-report'))
   ```
   Inside the `watch(() => route.path, ...)` callback:
   ```ts
   if (inPos.value) posGroupOpen.value = true
   ```
5. Update `pageTitle` computed (around lines 73–90) to handle `/admin/pos-report`:
   ```ts
   if (route.path.startsWith('/admin/pos-report')) {
     return t('dailyPosReportTitle')
   }
   ```
6. Remove the unused `goToPos()` function (lines 138–140) if no longer referenced.

### 3.2 Template (`<nav>`)
Replace lines 194–203 with:
```html
        <!-- POS group -->
        <div class="pt-1">
          <button
            class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-colors"
            :class="inPos ? 'text-white bg-white/10' : 'text-slate-300 hover:bg-white/10 hover:text-white'"
            @click="posGroupOpen = !posGroupOpen"
            :aria-expanded="posGroupOpen"
          >
            <ShoppingCart class="w-4 h-4 shrink-0 text-emerald-400" />
            <span class="flex-1 text-start">{{ t('navPos') }}</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/25 font-bold">
              {{ t('online') }}
            </span>
            <ChevronDown
              class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              :class="posGroupOpen ? 'rotate-180' : ''"
            />
          </button>

          <div
            class="grid transition-all duration-200 ease-in-out"
            :class="posGroupOpen ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'"
          >
            <div class="overflow-hidden">
              <div class="space-y-1 ms-4 ps-3 border-s border-white/10">
                <NuxtLink
                  v-for="item in posItems"
                  :key="item.to"
                  :to="item.to"
                  class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors border"
                  :class="route.path === item.path
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-100'"
                >
                  <component :is="item.icon" class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{{ item.label }}</span>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>
```

- Clicking **POS** toggles `posGroupOpen` to show **On Screen** and **Daily POS Report**.
- Clicking **On Screen** navigates via `<NuxtLink to="/">` to the existing POS screen (`pages/index.vue`).
- Clicking **Daily POS Report** navigates via `<NuxtLink to="/admin/pos-report">` to the new report page.

---

## 4. New Admin Page: `pages/admin/pos-report.vue`

Create `pages/admin/pos-report.vue` using `definePageMeta({ layout: 'admin' })`:

1. **Data Fetching:**
   - Call `const { get } = useApi()` and fetch `get<ServerInvoice[]>('/invoices/pos')` on `onMounted` (and on a Refresh button click).
   - Handle loading (`isLoading`), error (`errorMsg` via `apiErrorMessage(err)`), and empty states.
   - Import `ServerInvoice` from `~/types/order`.

2. **Optional Date Filter (Client-side):**
   - Provide a date input (defaulting to today or empty/"All" so all `POS` invoices from `/api/invoices/pos` can be viewed, or a toggle for Today vs All) so the user can inspect both all POS invoices returned by the endpoint and daily totals.

3. **Summary Cards:**
   - Compute from the displayed `POS` invoices:
     - Total Invoices (`invoices.length`)
     - Total Subtotal (`subtotal`)
     - Total VAT (`tax_amount`)
     - Total Discounts (`discount_amount`)
     - Grand Total (`grand_total`)

4. **Invoices Table:**
   - Columns: `invoice_number`, `created_at` (formatted), `isRtl ? cashier_name_ar : cashier_name_en`, `payment.method`, `subtotal`, `tax_amount`, `discount_amount`, `grand_total`.
   - Use `font-mono tabular-nums` and `.toFixed(2)` for currency amounts (`t('sar')`), matching existing admin pages (`pages/admin/products.vue`).

---

## 5. Verification Checklist

1. Open `/admin/products` and confirm the sidebar shows **POS** instead of "Point of Sale".
2. Click **POS** and confirm the submenu expands with **On Screen** and **Daily POS Report**.
3. Click **On Screen** -> confirms navigation to `/` (the POS screen).
4. Return to `/admin/products`, click **POS** -> **Daily POS Report** -> confirms navigation to `/admin/pos-report`.
5. Confirm `GET /api/invoices/pos` returns HTTP 200 with only `invoice_type === 'POS'` rows from `invoices` and that the report table and summary cards render accurately.
