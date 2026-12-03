# Frontend Refactor Instructions: Sync Numeric Auto-Increment IDs (`catalog` & `invoices`)

Apply these changes to the Nuxt 3 frontend so it matches the refactored NestJS backend where `categories.id`, `products.id`, `products.category_id`, `invoices.id`, `invoices.cashier_id`, `invoice_details.id`, `invoice_details.product_id`, and `invoice_details.category_id` are `number` (`int`) instead of `string`, and the synthetic "All Items" category ID is `0` (instead of `'cat-all'`).

Do **not** modify `backend/` files in this task.

---

## Step 1: Update TypeScript Contracts (`types/`)

### 1.1 `types/product.ts`
- Change `Product.id` from `string` to `number`.
- Change `Product.category_id` from `string` to `number`.
- Change `Category.id` from `string` to `number`.
- Keep `ProductInput = Omit<Product, 'id'>` and `CategoryInput = Omit<Category, 'id'>`.

### 1.2 `types/cart.ts`
- Change `CartItem.id` from `string` to `number` (it stores `product.id`).

### 1.3 `types/order.ts`
- Change `Invoice.id` from `string` to `number`.
- Change `Invoice.cashier_id` from `string` to `number`.
- Change `ServerInvoiceLine.id` from `string` to `number`.
- Change `ServerInvoice.id` from `string` to `number`.
- Change `ServerInvoice.cashier_id` from `string` to `number`.

---

## Step 2: Update Pinia Stores (`stores/`)

### 2.1 `stores/products.ts`
1. Define a constant matching the backend synthetic "All Items" category:
   ```ts
   export const ALL_CATEGORY_ID = 0
   ```
2. Change `selectedCategory` (`line 9`):
   ```ts
   const selectedCategory = ref<number>(ALL_CATEGORY_ID)
   ```
3. Update `filteredProducts` (`lines 19–21`):
   ```ts
   if (selectedCategory.value !== ALL_CATEGORY_ID) {
     result = result.filter(p => p.category_id === selectedCategory.value)
   }
   ```
4. Change ID parameter types from `string` to `number`:
   - `updateProduct(id: number, input: Partial<ProductInput>)`
   - `deleteProduct(id: number)`
   - `updateCategory(id: number, input: Partial<CategoryInput>)`
   - `deleteCategory(id: number)`
   - `setCategory(categoryId: number)`

### 2.2 `stores/cart.ts`
- Change product ID parameter types from `string` to `number`:
  - `updateQuantity(productId: number, quantity: number)`
  - `increment(productId: number)`
  - `decrement(productId: number)`
  - `removeItem(productId: number)`
  - `setItemDiscount(productId: number, discountSar: number)`
- Keep `heldCarts` (`id: string`, `'HOLD-...'`) and `recallCart(holdId: string)` unchanged—they are client-only hold keys.

---

## Step 3: Update POS Screen Components (`components/pos/`)

### 3.1 `components/pos/ProductGrid.vue`
1. **Replace `'cat-*'` ID maps with icon-based lookups (`lines 36–52`, `165`, `183`)**:
   - Currently `categoryIconByCatId` and `categoryAccentByCatId` are keyed by `'cat-dairy'`, `'cat-beverages'`, etc., which no longer match numeric `product.category_id` (`1, 2, 3...`).
   - Add a helper that finds the product's category from `productStore.categories`:
     ```ts
     const categoryAccentByIcon: Record<string, string> = {
       Milk: 'from-sky-500 to-blue-600',
       Coffee: 'from-cyan-500 to-teal-600',
       Utensils: 'from-amber-500 to-orange-600',
       Cookie: 'from-rose-500 to-pink-600',
       Apple: 'from-emerald-500 to-green-600',
       Sparkles: 'from-indigo-500 to-violet-600'
     }

     function productCategory(categoryId: number) {
       return productStore.categories.find(c => c.id === categoryId)
     }

     function getProductIcon(categoryId: number) {
       const iconName = productCategory(categoryId)?.icon || ''
       return categoryIconMap[iconName] || Package
     }

     function getProductAccent(categoryId: number): string {
       const iconName = productCategory(categoryId)?.icon || ''
       return categoryAccentByIcon[iconName] || 'from-emerald-500 to-teal-500'
     }
     ```
   - Update template bindings (`lines 165`, `183`):
     - `:class="getProductAccent(product.category_id)"`
     - `:is="getProductIcon(product.category_id)"`
2. **Update helper parameter types & `'cat-all'` check (`lines 54–61`)**:
   - `function getCartQty(productId: number): number`
   - `function getCategoryCount(catId: number): number`:
     ```ts
     if (catId === ALL_CATEGORY_ID) return productStore.products.length
     return productStore.products.filter(p => p.category_id === catId).length
     ```
     (Import `ALL_CATEGORY_ID` from `'~/stores/products'` or compare `catId === 0`.)

### 3.2 `composables/useCheckout.ts`
- Verify `toReceiptInvoice(row: ServerInvoice, useArabicName: boolean)`:
  - `row.id`, `row.cashier_id`, and `line.product.id` are now `number`, matching the updated `Invoice` and `CartItem` interfaces in `types/order.ts` and `types/cart.ts`.
- Verify `submitInvoice`:
  - Sends `items: cartStore.items.map(item => ({ product_id: item.product.id, quantity: item.quantity, discount_amount: item.discount_amount }))` where `product_id` is now `number` (matches backend `idSchema`).

---

## Step 4: Update Admin Catalog Pages & Modals (`pages/admin/`, `components/admin/`)

### 4.1 `pages/admin/categories.vue`
- Line 35: Replace `c.id !== 'cat-all'` with `c.id !== ALL_CATEGORY_ID` (`c.id !== 0`).
- Line 37: Change `function productCount(categoryId: string): number` to `function productCount(categoryId: number): number`.

### 4.2 `pages/admin/products.vue`
- Line 26: Change `const categoryFilter = ref('')` to:
  ```ts
  const categoryFilter = ref<number | ''>('')
  ```
- Lines 39–41: Update filter comparison:
  ```ts
  if (categoryFilter.value !== '') {
    rows = rows.filter(p => p.category_id === Number(categoryFilter.value))
  }
  ```
- Line 55: Replace `c.id !== 'cat-all'` with `c.id !== ALL_CATEGORY_ID` (`c.id !== 0`).
- Line 57: Change `function categoryName(categoryId: string): string` to `function categoryName(categoryId: number): string`.

### 4.3 `components/admin/ProductFormModal.vue`
- Line 29 (`emptyForm`): Change `category_id: ''` to `category_id: 0`.
- Lines 79–82 (`submit`): Update check to:
  ```ts
  if (!form.value.category_id || form.value.category_id <= 0) {
    localError.value = t('selectCategory')
    return
  }
  ```
- Line 93 (`emit('save', ...)`): Pass `category_id: Number(form.value.category_id)`.
- Lines 157–158 (`<select>`): Match `SalesmanFormModal.vue` pattern:
  ```html
  <select v-model.number="form.category_id" required class="admin-input">
    <option :value="0" disabled>{{ t('selectCategory') }}</option>
  ```

---

## Step 5: Verify Frontend Build & Type Checking

Run from the repository root (`d:\nodeapp\zatca-pos`):
1. Search for any remaining `'cat-all'`, `'cat-'`, or `'prod-'` string assumptions in frontend files (`pages/`, `components/`, `stores/`, `composables/`, `types/`) — ensure none remain.
2. Run TypeScript check on frontend files (`npx.cmd tsc --noEmit` filtered outside `backend/`) — must report **zero** frontend TypeScript errors.
3. Run `npm.cmd run build` — must complete with exit code `0`.
4. Smoke-test end-to-end against the running NestJS backend:
   - POS screen loads categories (`All Items` with `id: 0` + numeric DB categories) and products, filters by category, and displays category icons/accents.
   - Adding/incrementing/decrementing/removing cart items and scanning barcodes work.
   - Admin `/admin/categories` and `/admin/products` create, edit, filter, and delete with numeric IDs.
   - Checkout (`POST /api/invoices`) succeeds with numeric `salesman_id` and `product_id`, and displays the receipt.
