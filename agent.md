# `createReturn` Walkthrough & Number Conversion Analysis

This document explains the invoice return endpoint (`POST /api/invoices/returns`) starting at `InvoicesController.createReturn` (`backend/src/invoices/invoices.controller.ts:54-57`) and implemented in `InvoicesService.createReturn` (`backend/src/invoices/invoices.service.ts:343-538`).

---

## 1. End-to-End Walkthrough of `createReturn`

### Entry Point (`invoices.controller.ts:54-57`)
- Route: `POST /api/invoices/returns`
- Validation: `StandardSchemaValidationPipe` validates the request body against `createInvoiceReturnSchema` (`backend/src/invoices/dto/create-invoice-return.dto.ts`):
  - `original_invoice_id`: positive integer (`idSchema`)
  - `salesman_id`: positive integer (`idSchema`)
  - `paid_status`: optional `'Paid' | 'Due'`
  - `return_reason`: optional string (max 255 chars)
  - `items`: 1–200 items, each `{ original_detail_id: idSchema, return_quantity: number (> 0, <= 10000) }`
  - `payment`: optional `PaymentDetails`

### Step-by-Step Execution in `InvoicesService.createReturn` (`invoices.service.ts:343-538`)

1. **Resolve Staff & Branch (`lines 344-345`)**
   - Loads `salesman` (`SalesmanService.findOneOrFail`) and `branch` (`BranchService.findOneOrFail`).
   - Fails fast with `404` if either is invalid before opening the write transaction.

2. **Merge Duplicate Line Requests (`lines 348-354`)**
   - Accumulates requested quantities in a `Map<number, number>` keyed by `original_detail_id` (converted via `toMilli`).
   - If the caller submits the same `original_detail_id` twice in `items`, they are summed so the remaining-quantity check cannot be bypassed by splitting quantities across two entries.

3. **Generate Return Invoice Number (`lines 356-357`)**
   - Generates `RET-YYYYMMDD-XXXX` via `nextInvoiceNumber(createdAt, 'RET')`.

4. **Open Atomic Database Transaction (`lines 359-537`)**
   Everything below runs inside `this.dataSource.transaction`:

   - **4a. Lock Original Invoice (`lines 360-370`)**
     - Fetches the original `InvoiceEntity` with `lock: { mode: 'pessimistic_write' }` (`SELECT ... FOR UPDATE`).
     - Prevents two concurrent return requests from racing and returning more than what was sold.
     - Throws `404` if not found, or `400` if `original.invoice_type === 'INV-RET'` (a return cannot itself be returned).

   - **4b. Load Original Lines & Prior Returns (`lines 372-377`)**
     - Fetches `InvoiceDetailEntity` rows for `original.id`.
     - Calls `sumPriorReturns(original.id, manager)` (`lines 540-575`) to sum previously returned quantity (`qtyMilliByDetail`), refunded gross (`grossCentsByDetail`), and refunded discount (`discountCentsByDetail`) per `original_detail_id`.

   - **4c. Validate Remaining Quantities & Price Each Line (`lines 388-456`)**
     - Verifies each `original_detail_id` belongs to `original.id`.
     - Computes `remainingMilli = soldMilli - alreadyReturnedMilli` and rejects `returnMilli <= 0 || returnMilli > remainingMilli` with `400 Bad Request`.
     - Computes `refundGrossCents`, `refundDiscountCents`, `netCents`, and `lineTaxCents` strictly from the original invoice snapshot (`orig.line_total`, `orig.discount_amount`, `orig.vat_rate`) — never from current catalog prices.
     - Accumulates `subtotalCents`, `taxCents`, `grandCents`, `discountCents`, `stockToRestore`, and builds `InvoiceReturnDetailEntity` payload rows.

   - **4d. Build & Validate Refund Payment (`lines 458-466`)**
     - `paidStatus` defaults to `dto.paid_status ?? original.paid_status ?? 'Paid'`.
     - If `dto.payment` is omitted:
       - `'Due'` -> `{ method: 'cash', cash_tendered: 0 }` (credit note adjustment, no cash payout)
       - `'Paid'` + original `'card'` -> `{ method: 'card' }`
       - `'Paid'` otherwise -> `{ method: 'cash', cash_tendered: fromCents(grandCents) }`
     - Calls `this.buildPayment(paymentInput, grandCents, paidStatus)` to validate payment rules.

   - **4e. Compute Cost & Restore Stock (`lines 468-486`)**
     - Loads `Product` rows for all returned `product_id`s in a single `In(...)` query.
     - Sums `costPriceTotal += (product.cost_price ?? 0) * row.return_quantity`.
     - Calls `this.catalogService.increaseStock(productId, quantity, manager)` for each existing product (if a product was retired/deleted after the original sale, stock restoration is safely skipped rather than failing the customer refund).

   - **4f. Save Return Header & Lines (`lines 488-524`)**
     - Inserts `InvoiceEntity` with `invoice_type: 'INV-RET'`, `original_invoice_id: original.id`, `invoice_reference: original.invoice_number`, `return_reason`, customer/sales snapshots, totals, and ZATCA Phase 1 TLV QR payload.
     - Inserts `InvoiceReturnDetailEntity` rows linked to `savedHeader.id` and `orig.id`.

   - **4g. Post Accounting Reversal (`lines 526-534`, `postReturnAccounting` `577-686`)**
     - Reads `account_links` for `'Credit Sales Return'` (when `paidStatus === 'Due'`) or `'Cash Sales Return'` (when `paidStatus === 'Paid'`).
     - Inserts 5 balanced `AccountTransactionDetail` rows reversing Sales, VAT, Cash/AR, Stock, and COS.

   - **4h. Return Hydrated API Response (`line 536`)**
     - Calls `this.toRecord(savedHeader, rows)` so the controller returns the complete `Invoice` JSON contract.

---

## 2. Number Conversion Analysis: Needed vs. Overly Complicated?

### A. Quantity Conversion: `toMilli` / `fromMilli` (`* 1000` / `/ 1000`, `lines 58-59`)
- **What it does**: Converts decimal quantities (e.g., `1.250 kg`) into integer thousandths (`1250`) before subtracting, comparing, or prorating, and converts back with `Math.round(milli) / 1000`.
- **Why it exists**:
  - `invoice_details.quantity` and `invoice_return_details.return_quantity` are `DECIMAL(12,3)` in MySQL (supporting 3 decimal places for weighed goods like `kg` / `liter`).
  - In IEEE-754 floating-point JavaScript, `0.3 - 0.1 === 0.19999999999999998`. Without integer scaling, returning `0.2` after an earlier `0.1` return against `0.3` sold would fail `0.2 <= 0.19999999999999998` and fail `0.2 === 0.19999999999999998`.
- **Verdict**: **Needed** whenever fractional `DECIMAL(12,3)` quantities are supported, and very lightweight (2 lines).
  - *Caveat in current codebase*: `products.stock_quantity` is still `int` until the Stock Management refactor, so `increaseStock()` currently rounds/coerces fractional returns at the `products` table level. Once `products.stock_quantity` becomes `decimal(12,3)`, `toMilli`/`fromMilli` already matches it end-to-end.

### B. Money Conversion: `toCents` / `fromCents` / `splitInclusiveVat` (`* 100` / `/ 100`, `common/money.ts`)
- **What it does**: Converts SAR amounts into integer halalas (`12.34 SAR` -> `1234` cents) for addition, subtraction, proration, and VAT splitting (`netCents = Math.round(grossCents / (1 + vatRate))`, `taxCents = grossCents - netCents`).
- **Why it exists**:
  - Prevents JavaScript binary float drift (e.g. `10.43 + 1.57 = 12.000000000000002`).
  - Guarantees `subtotal + tax_amount === grand_total` to the exact halala (`0.01 SAR`), which is required for ZATCA invoicing and double-entry accounting (`Total Debits === Total Credits`).
  - Matches `priceInvoice()` in the same service and `utils/money.ts` on the frontend.
- **Verdict**: **Strictly needed** (industry standard for financial calculations; not over-engineered).

### C. Final-Remaining-Unit Remainder Settlement (`lines 412-419`)
```ts
const refundGrossCents =
  returnMilli === remainingMilli
    ? Math.max(0, origGrossCents - alreadyRefundedCents)
    : Math.round((origGrossCents * returnMilli) / soldMilli);
```
- **Why it exists**:
  - Suppose 3 units sold for `10.00 SAR` (`1000` cents) after a discount (`3.3333...` SAR per unit).
  - Returning 1 unit twice refunds `333 + 333 = 666` cents (`6.66 SAR`).
  - On the 3rd (final) unit, `Math.round(1000 / 3)` would give `333` again (`9.99 SAR` total — missing `0.01 SAR`).
  - Detecting `returnMilli === remainingMilli` settles `1000 - 666 = 334` cents so cumulative refunds equal the exact `10.00 SAR` paid.
- **Verdict**: **Needed** because partial returns are supported. Without it, multi-step full returns leave 1-halala discrepancies in customer balances and VAT.

### D. Minor Simplification / Cleanup Notes
1. **`refundDiscountCents` remainder tracking (`lines 408-419, 568-571`)**:
   - `discount_amount` on a return detail is informational (already baked into `orig.line_total`). Tracking `discountCentsByDetail` keeps partial-return `discount_amount` sums exact to `0.01 SAR`, though it doesn't affect `grandTotal` or accounting. It's harmless, or could be simplified if exact historical discount parity isn't needed.
2. **`costPriceTotal` uses raw float math (`lines 479, 533`)**:
   - Currently computes `(product.cost_price ?? 0) * row.return_quantity` in floats and rounds at the end (`Math.round(costPriceTotal * 100) / 100`). Accumulating in cents (`costCents += Math.round((product.cost_price ?? 0) * row.return_quantity * 100)` then `fromCents(costCents)`) would make it consistent with `subtotal`, `taxAmount`, and `grandTotal`.
3. **`cost_price` source (`line 479`)**:
   - Reads current `product.cost_price` because `invoice_details` does not snapshot `cost_price` yet (planned for the Stock Management phase).

### Overall Summary
The number conversions in `createReturn()` are **not overly complicated** — they are the minimum integer-arithmetic safeguards (`toMilli` for 3-decimal quantities, `toCents` + `splitInclusiveVat` for 2-decimal SAR/halalas, and remainder settlement on final partial return) required to guarantee exact ZATCA VAT totals, balanced accounting entries, and bug-free partial return limits.
