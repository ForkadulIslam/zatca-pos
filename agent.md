# Product Multi-Unit (UoM) System Implementation Plan

This plan upgrades the single hardcoded `unit` enum (`'piece' | 'kg' | 'pack' | 'box' | 'liter'`) into a flexible **per-product Unit of Measure (UoM) & Conversion System** where:
- Every product has **one Base Unit** (e.g. `PCS`, `KG`, `LITER`) in which `stock_quantity` is always stored.
- Each product can define **multiple packaging/trade units** (`Carton`, `Dozen`, `Box`, `Pack`, `Piece`, `KG`, etc.) with **product-specific conversion factors** (e.g. Product A: `1 CTN = 24 PCS`; Product B: `1 CTN = 12 PCS`; Product C: `1 DOZ = 12 PCS`), separate **unit barcodes**, separate **cost/sale prices**, and independent **`can_purchase` / `can_sell`** flags.
- Sales, sales returns, and future supplier purchases/purchase returns all convert cleanly to and from the product's **Base Unit**.

---

## Step 1: Core Data Model & Database Changes (`backend/`)

### 1.1 Master `units` Table (`backend/src/catalog/unit.entity.ts`)
Create a `Unit` entity (`@Entity('units')`):
- `id`: `@PrimaryGeneratedColumn()` (`number`)
- `code`: `varchar(32)`, unique uppercase code (`PCS`, `DOZ`, `BOX`, `CTN`, `PACK`, `KG`, `LITER`)
- `name_en`: `varchar(64)` (`Piece`, `Dozen`, `Box`, `Carton`, `Pack`, `Kilogram`, `Liter`)
- `name_ar`: `varchar(64)` (`حبة`, `درزن`, `علبة`, `كرتون`, `باكيت`, `كيلو`, `لتر`)
- `allow_fraction`: `boolean` (`default: false` — `true` for `KG`, `LITER`; `false` for `PCS`, `DOZ`, `BOX`, `CTN`, `PACK`)
- `created_at` / `updated_at` timestamps

Seed default units on `onApplicationBootstrap()` when `units.count() === 0`:
- `PCS` (`piece` legacy alias), `DOZ`, `BOX` (`box`), `CTN`, `PACK` (`pack`), `KG` (`kg`, `allow_fraction: true`), `LITER` (`liter`, `allow_fraction: true`).

### 1.2 Per-Product Units & Conversions (`backend/src/catalog/product-unit.entity.ts`)
Create `ProductUnitEntity` (`@Entity('product_units')`, `@Index(['product_id', 'unit_id'], { unique: true })`):
- `id`: `@PrimaryGeneratedColumn()` (`number`)
- `product_id`: `int`, `@ManyToOne(() => Product, (p) => p.units, { onDelete: 'CASCADE' })`, `@JoinColumn({ name: 'product_id' })`
- `unit_id`: `int`, `@ManyToOne(() => Unit, { onDelete: 'RESTRICT' })`, `@JoinColumn({ name: 'unit_id' })`
- `conversion_factor`: `decimal(12, 4)` (how many **base units** equal `1` of this unit; e.g. Base `PCS = 1`, `DOZ = 12`, `CTN = 24`)
- `barcode`: `varchar(64)`, `nullable: true`, `@Index({ unique: true })` (allows scanning a carton/pack barcode directly at POS or receiving)
- `sale_price`: `decimal(10, 2)` (VAT-inclusive selling price for 1 of this unit; supports wholesale/dozen pricing instead of `factor * piece_price`)
- `cost_price`: `decimal(10, 2)` (default purchase cost for 1 of this unit)
- `can_sell`: `boolean` (`default: true`) — set `false` when a unit (e.g. `CTN`) is purchase-only
- `can_purchase`: `boolean` (`default: true`) — set `false` when a unit is retail/sale-only
- `is_default_sale`: `boolean` (`default: false`)
- `is_default_purchase`: `boolean` (`default: false`)

### 1.3 Update `Product` Entity (`backend/src/catalog/product.entity.ts`)
- Change `stock_quantity` from `int` to `decimal(12, 3)` (with `toNumber` transformer) so fractional base units (`KG`, `LITER`) and conversions never truncate.
- Add `base_unit_id`: `int`, `@ManyToOne(() => Unit, { onDelete: 'RESTRICT' })`, `@JoinColumn({ name: 'base_unit_id' })`.
- Add `@OneToMany(() => ProductUnitEntity, (pu) => pu.product)` `units?: ProductUnitEntity[]`.
- Keep `unit` (`varchar(32)`, e.g. base unit code or legacy label), `price`, and `cost_price` synchronized with the **base unit** row (`conversion_factor = 1`) for backward compatibility with existing catalog displays and seed data.
- **Bootstrap Backfill**: During `CatalogService.onApplicationBootstrap()`, for any existing `Product` without `base_unit_id` or `product_units` rows:
  1. Map its legacy `unit` (`piece` -> `PCS`, `kg` -> `KG`, `pack` -> `PACK`, `box` -> `BOX`, `liter` -> `LITER`).
  2. Set `product.base_unit_id`.
  3. Create its base `ProductUnitEntity` row (`conversion_factor: 1`, `sale_price: product.price`, `cost_price: product.cost_price`, `can_sell: true`, `can_purchase: true`, `is_default_sale: true`, `is_default_purchase: true`).

### 1.4 Update Invoice Line Snapshots (`invoice-detail.entity.ts` & `invoice-return-detail.entity.ts`)
- Change `unit` from `enum('piece', 'kg', 'pack', 'box', 'liter')` to `varchar(32)` so any unit code (`PCS`, `DOZ`, `CTN`, `BOX`, etc.) can be snapshotted historically.
- Add snapshot columns to both `InvoiceDetailEntity` and `InvoiceReturnDetailEntity`:
  - `unit_id`: `int`, `nullable: true` (for legacy rows)
  - `conversion_factor`: `decimal(12, 4)`, `default: 1`
  - `base_quantity`: `decimal(12, 3)` (`quantity * conversion_factor` — exact base units deducted/restored in stock)
- On `InvoiceReturnDetailEntity`, also store `base_return_quantity` (`return_quantity * conversion_factor`).

---

## Step 2: Backend API & Business Rules (`backend/src/catalog` & `backend/src/invoices`)

### 2.1 Master Units Endpoints (`backend/src/catalog/units.controller.ts`)
- `GET /api/units` — list all units ordered by `name_en`
- `POST /api/units` — create unit (`code`, `name_en`, `name_ar`, `allow_fraction`)
- `PATCH /api/units/:id` — update unit
- `DELETE /api/units/:id` — delete unit (block with `409 Conflict` if referenced by any `products.base_unit_id` or `product_units.unit_id`)

### 2.2 Product & Unit Validation (`backend/src/catalog/dto/product.dto.ts` & `catalog.service.ts`)
Update `createProductSchema` / `updateProductSchema` to accept:
- `base_unit_id: idSchema`
- `units: z.array(productUnitSchema).min(1)` where each entry validates:
  - `unit_id: idSchema`
  - `conversion_factor: z.number().positive().max(100_000)`
  - `barcode: z.string().trim().max(64).optional().nullable()`
  - `sale_price: z.number().min(0).max(9_999_999)`
  - `cost_price: z.number().min(0).max(9_99_999)`
  - `can_sell: z.boolean()`
  - `can_purchase: z.boolean()`
  - `is_default_sale: z.boolean().default(false)`
  - `is_default_purchase: z.boolean().default(false)`

Enforce server-side invariants in `CatalogService.createProduct()` / `updateProduct()` inside a DB transaction:
1. Exactly one unit entry must match `base_unit_id`, and its `conversion_factor` **must be `1`**.
2. No duplicate `unit_id` within the same product.
3. At least one unit must have `can_sell === true` or `can_purchase === true`.
4. Ensure at most one `is_default_sale` (must have `can_sell: true`) and at most one `is_default_purchase` (must have `can_purchase: true`).
5. Sync `products.price`, `products.cost_price`, and `products.unit` from the base unit row, and persist all `product_units` rows (handling unique barcode `1062` errors cleanly).
6. Eagerly/consistently return `base_unit` and `units` (with joined `unit` metadata) on `GET /api/products`, `GET /api/products/:id`, and `GET /api/products/barcode/:barcode`.

### 2.3 Barcode Lookup Enhancement (`GET /api/products/barcode/:barcode`)
- Search `product_units.barcode` first; if matched, return `{ ...product, matched_unit_id: matchedUnit.unit_id }` (or reject/warn on frontend if `!matchedUnit.can_sell`).
- Fallback to `products.barcode` or `products.sku` (matching the default sale unit / base unit).

### 2.4 Invoice & Return Stock Math (`backend/src/invoices/invoices.service.ts`)
1. **`createInvoiceSchema` (`invoiceItemSchema`)**:
   - Accept optional `unit_id: idSchema.optional()`.
2. **`priceInvoice()`**:
   - Look up the requested `ProductUnitEntity` by `(product_id, unit_id)` (defaulting to `is_default_sale` or `base_unit_id` if omitted).
   - Reject with `400 Bad Request` if the unit does not exist for that product or **`can_sell === false`** (e.g., blocks selling a purchase-only Carton).
   - Validate integer quantity when `!unit.allow_fraction`.
   - Price the line using **`productUnit.sale_price`** (`Math.round(productUnit.sale_price * item.quantity * 100) - itemDiscountCents`).
   - Compute **`baseQuantity = fromMilli(toMilli(item.quantity) * toMilliFactor)`** (i.e. `quantity * conversion_factor`), and accumulate `stockNeeded` in **Base Units** per `product_id`.
   - Snapshot `unit_id`, `unit` (`unit.code`), `conversion_factor`, and `base_quantity` onto `InvoiceDetailEntity`, and compute `costPriceTotal` using `productUnit.cost_price * item.quantity` (or `(product.cost_price * base_quantity)`).
3. **`update()` (`PUT /api/invoices/:id`)**:
   - Compute stock delta using **`line.base_quantity`** (instead of raw `line.quantity`) so editing a sale that changes units (e.g., `1 DOZ` -> `10 PCS`) adjusts Base Unit stock accurately (`12 - 10 = +2 PCS` returned to shelf).
4. **`createReturn()` (`POST /api/invoices/returns`)**:
   - Validate `return_quantity` against `orig.quantity` (in the sold unit), and restore stock in Base Units:
     `baseReturnQty = return_quantity * orig.conversion_factor`.
   - Snapshot `unit_id`, `unit`, `conversion_factor`, `base_quantity`, and `base_return_quantity` on `InvoiceReturnDetailEntity`.
5. **Future Purchase / Purchase Return Compatibility**:
   - Purchase endpoints will filter `product_units` where `can_purchase === true`, convert `received_qty * conversion_factor` into Base Units for `stock_quantity`, and compute base unit `avg_cost = unit_cost / conversion_factor`.

---

## Step 3: Frontend Implementation (`types/`, `stores/`, `pages/admin/`, `components/`)

### 3.1 Types (`types/product.ts` & `types/cart.ts` & `types/order.ts`)
- Add `Unit` interface (`id`, `code`, `name_en`, `name_ar`, `allow_fraction`).
- Add `ProductUnitItem` interface (`id`, `product_id`, `unit_id`, `unit`, `conversion_factor`, `barcode`, `sale_price`, `cost_price`, `can_sell`, `can_purchase`, `is_default_sale`, `is_default_purchase`).
- Extend `Product` with `base_unit_id: number`, `base_unit?: Unit`, and `units: ProductUnitItem[]`.
- Update `CartItem` (`types/cart.ts`):
  - Change `id` from `product.id` to a composite cart key string `${product.id}:${unit_id}` so the **same product can exist in the cart twice in different units** (e.g., `1 DOZ` + `3 PCS`).
  - Add `unit_id: number`, `unit_code: string`, `unit_name_en: string`, `unit_name_ar: string`, `conversion_factor: number`, `allow_fraction: boolean`.
- Extend `ServerInvoiceLine` & `ReturnableInvoiceLine` with `unit_id`, `unit_code`, `conversion_factor`, `base_quantity`.

### 3.2 Stores (`stores/products.ts` & `stores/cart.ts`)
- **`stores/products.ts`**:
  - Fetch `/units` alongside `/categories` and `/products` in `fetchCatalog()`, plus CRUD actions `createUnit`, `updateUnit`, `deleteUnit`.
- **`stores/cart.ts`**:
  - Update `addItem(product, unitOption?, quantity = 1)` to pick the matching `ProductUnitItem` (or default sellable unit `is_default_sale` / first `can_sell` unit) and key the row by `${product.id}:${unit.unit_id}`.
  - Add `changeItemUnit(cartItemId: string, newUnitId: number)` (re-prices `unit_price` to `newUnit.sale_price`, clamps discount, merges if that `(product_id, newUnitId)` already exists in cart).
  - Add helper `usedBaseStock(productId: number)` summing `item.quantity * item.conversion_factor` across all cart lines for that product so POS stock checks prevent overselling across mixed units (e.g. `1 DOZ` + `15 PCS` > `24 PCS` in stock).

### 3.3 Admin Units & Product Modal (`pages/admin/units.vue`, `components/admin/ProductFormModal.vue`, `pages/admin/products.vue`)
- **Create `pages/admin/units.vue`** (and add menu entry under the **Products** sidebar group in `layouts/admin.vue`) to list, add, and edit master units.
- **Upgrade `components/admin/ProductFormModal.vue`**:
  - Replace the single `<select v-model="form.unit">` with:
    1. **Base Unit selector** (`base_unit_id` dropdown from `store.units`).
    2. **Packaging / Units Matrix table** (Add Unit row / Remove Unit row):
       - Columns: `Unit`, `Conversion (in Base Units)`, `Barcode (optional)`, `Cost Price`, `Sale Price`, `Can Purchase`, `Can Sell`, `Default Buy`, `Default Sell`.
       - Lock the Base Unit row's `conversion_factor` to `1` and disable deleting it.
       - Auto-show conversion preview hint (e.g. `1 CTN = 24 PCS`).
- **Update `pages/admin/products.vue`**:
  - Display `stock_quantity` with the Base Unit code (`48 PCS`) plus secondary packaging summary if a larger unit exists (e.g. `2 CTN`), and render compact unit badges (e.g. `CTN (Buy)` / `DOZ (Buy/Sell)` / `PCS (Sell)`).

### 3.4 POS & ERP Selling Screens (`components/pos/`, `composables/`, `pages/admin/erp-invoice.vue`, `pages/admin/return-invoice.vue`)
- **`composables/useBarcodeScanner.ts`**:
  - When `fetchByBarcode` returns `matched_unit_id`, pass that unit into `cartStore.addItem(product, matchedUnit)` and check remaining stock in Base Units (`usedBaseStock(product.id) + matchedUnit.conversion_factor <= product.stock_quantity`).
- **`components/pos/ProductGrid.vue`**:
  - Show default sellable unit & price (`defaultUnit.sale_price` + `unit.code`), and badge cart qty across all units of that product.
- **`components/pos/CartSidebar.vue`**:
  - Display a compact `<select>` unit switcher on each cart line (showing only `product.units.filter(u => u.can_sell)`) if the product has >1 sellable unit (e.g., switch between `PCS` and `DOZ`), or a static unit badge if only 1 sellable unit exists.
  - Set `step="any"` when `item.allow_fraction` is `true`, and `step="1"` otherwise.
- **`composables/useCheckout.ts` & `pages/admin/erp-invoice.vue`**:
  - Send `unit_id` alongside `product_id` and `quantity` in `POST /invoices` / `PUT /invoices/:id`.
  - In `erp-invoice.vue`, add a `UNIT` column (`<select>` filtered to `can_sell === true`) that updates row `unit_price`, gross total, and VAT live when changed.
- **`pages/admin/return-invoice.vue`**:
  - Display the sold unit (`line.unit_code` / `line.product.unit`) on each returnable row and allow returns in that sold unit.

---

## Step 4: Verification Checklist
1. **Backend**: `npm run build`, `npm run lint`, and test:
   - Create Product A (`Base = PCS`, `CTN factor=24, can_purchase=true, can_sell=false`, `PCS factor=1, can_sell=true`).
   - Verify `POST /api/invoices` rejects selling Product A in `CTN` (`400 Bad Request`), and succeeds selling `5 PCS` (deducts `5` from `stock_quantity`).
   - Create Product B (`Base = PCS`, `DOZ factor=12, can_purchase=true, can_sell=true`, `PCS factor=1, can_sell=true`).
   - Sell `1 DOZ` + `2 PCS` on one invoice -> `stock_quantity` drops by `14`, and returning `1 DOZ` restores `12`.
2. **Frontend**: `npx tsc --noEmit` (zero frontend errors) and `npm run build` pass, plus smoke-testing barcode scans for both Carton and Piece barcodes and unit switching in POS Cart & ERP Invoice.
