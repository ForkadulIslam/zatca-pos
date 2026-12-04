# Implementation Plan: Customer Module (Backend + Admin Panel)

Follow the existing NestJS + TypeORM + Zod patterns (`backend/src/company/*`, `backend/src/branch/*`) and Nuxt 3 + Pinia + Tailwind patterns (`pages/admin/branches.vue`, `components/admin/BranchFormModal.vue`, `layouts/admin.vue`, `composables/useLanguage.ts`).

---

## 1. Backend: `Customer` Module (`backend/src/customer/`)

Create a new NestJS module under `backend/src/customer/` exposing `/api/customers` (via the global `api` prefix in `backend/src/main.ts`).

### 1.1 Entity: `backend/src/customer/customer.entity.ts`
Create `@Entity('customers') export class Customer` with:
- `id`: `@PrimaryGeneratedColumn()` (`number`)
- `name`: `@Column({ type: 'varchar', length: 180 })` (`string`, required)
- `vat_number`: `@Index({ unique: true }) @Column({ type: 'varchar', length: 15 })` (`string`, required)
- `street`: `@Column({ type: 'varchar', length: 180 })` (`string`, required)
- `building`: `@Column({ type: 'varchar', length: 20 })` (`string`, required)
- `city`: `@Column({ type: 'varchar', length: 120 })` (`string`, required)
- `postal`: `@Column({ type: 'varchar', length: 20 })` (`string`, required)
- `city_subdivision`: `@Column({ type: 'varchar', length: 120 })` (`string`, required)
- `plot`: `@Column({ type: 'varchar', length: 20 })` (`string`, required)
- `crn`: `@Column({ type: 'varchar', length: 20 })` (`string`, required)
- `phone`: `@Column({ type: 'varchar', length: 32, nullable: true })` (`string | null`, nullable)
- `email`: `@Column({ type: 'varchar', length: 180, nullable: true })` (`string | null`, nullable)
- `created_at`: `@CreateDateColumn({ type: 'datetime', precision: 3, default: () => 'CURRENT_TIMESTAMP(3)' })` (`Date`)
- `updated_at`: `@UpdateDateColumn({ type: 'datetime', precision: 3, default: () => 'CURRENT_TIMESTAMP(3)', onUpdate: 'CURRENT_TIMESTAMP(3)' })` (`Date`)

### 1.2 DTO & Zod Schemas: `backend/src/customer/dto/customer.dto.ts`
Use `zod` (matching `backend/src/company/dto/company.dto.ts`):
```ts
import { z } from 'zod';

const nullableText = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

const nullableEmail = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
  z.string().trim().email().max(180).nullable().optional(),
);

const customerFields = z.object({
  name: z.string().trim().min(1).max(180),
  vat_number: z.string().trim().min(1).max(15),
  street: z.string().trim().min(1).max(180),
  building: z.string().trim().min(1).max(20),
  city: z.string().trim().min(1).max(120),
  postal: z.string().trim().min(1).max(20),
  city_subdivision: z.string().trim().min(1).max(120),
  plot: z.string().trim().min(1).max(20),
  crn: z.string().trim().min(1).max(20),
  phone: nullableText(32),
  email: nullableEmail,
});

export const createCustomerSchema = customerFields;
export const updateCustomerSchema = customerFields.partial();

export type CreateCustomerDto = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;
```
This guarantees:
- `name`, `vat_number`, `street`, `building`, `city`, `postal`, `city_subdivision`, `plot`, and `crn` are all **required**.
- `phone` and `email` default/normalize to `null` when omitted or empty, and return `null` in JSON responses when not set.

### 1.3 Service: `backend/src/customer/customer.service.ts`
Follow `backend/src/branch/branch.service.ts`:
- Inject `@InjectRepository(Customer) private readonly customers: Repository<Customer>`.
- Methods:
  - `findAll(): Promise<Customer[]>` — `this.customers.find({ order: { name: 'ASC' } })`
  - `findOneOrFail(id: number): Promise<Customer>` — throws `NotFoundException` if missing
  - `create(dto: CreateCustomerDto): Promise<Customer>` — saves entity (`phone: dto.phone ?? null`, `email: dto.email ?? null`); catches `isDuplicateEntry(error)` from `../common/typeorm-errors.js` and throws `ConflictException('Customer with this VAT number already exists')`
  - `update(id: number, changes: UpdateCustomerDto): Promise<Customer>` — updates row and returns `findOneOrFail(id)`, translating duplicate VAT errors to `ConflictException`
  - `remove(id: number): Promise<void>` — deletes by `id`, throws `NotFoundException` if `!result.affected`

### 1.4 Controller: `backend/src/customer/customer.controller.ts`
Follow `backend/src/branch/branch.controller.ts` with `@Controller('customers')`:
- `@Get()` -> `findAll()` (returns array of customers with all 11 fields + `id`, `created_at`, `updated_at`)
- `@Get(':id')` -> `findOne(@Param('id', { schema: idSchema }) id: number)`
- `@Post()` -> `create(@Body({ schema: createCustomerSchema }) body: CreateCustomerDto)`
- `@Patch(':id')` -> `update(@Param('id', { schema: idSchema }) id: number, @Body({ schema: updateCustomerSchema }) body: UpdateCustomerDto)`
- `@Delete(':id') @HttpCode(204)` -> `remove(@Param('id', { schema: idSchema }) id: number)`

Expected JSON item shape returned by `GET /api/customers` and `GET /api/customers/:id`:
```json
{
  "id": 1,
  "name": "ABC Trading Company",
  "vat_number": "314374460800003",
  "street": "King Fahd Road",
  "building": "1234",
  "city": "Riyadh",
  "postal": "12211",
  "city_subdivision": "Al Olaya",
  "plot": "0000",
  "crn": "1010123456",
  "phone": null,
  "email": null,
  "created_at": "...",
  "updated_at": "..."
}
```

### 1.5 Module & Registration
1. Create `backend/src/customer/customer.module.ts`:
   - `imports: [TypeOrmModule.forFeature([Customer])]`
   - `controllers: [CustomerController]`
   - `providers: [CustomerService]`
   - `exports: [CustomerService]`
2. Register `CustomerModule` in `backend/src/app.module.ts` `imports` array.

---

## 2. Frontend: Types, Store & Translations

### 2.1 Types: `types/customer.ts`
Create `types/customer.ts`:
```ts
export interface Customer {
  id: number
  name: string
  vat_number: string
  street: string
  building: string
  city: string
  postal: string
  city_subdivision: string
  plot: string
  crn: string
  phone: string | null
  email: string | null
  created_at?: string
  updated_at?: string
}

export type CustomerInput = Omit<Customer, 'id' | 'created_at' | 'updated_at'>
```

### 2.2 Pinia Store: `stores/customers.ts`
Create `useCustomerStore = defineStore('customers', () => { ... })` using `useApi()` and `apiErrorMessage()`:
- State: `customers = ref<Customer[]>([])`, `isLoading = ref(false)`, `isLoaded = ref(false)`, `loadError = ref<string | null>(null)`
- Actions:
  - `fetchCustomers()` -> `GET /customers`
  - `refreshCustomers()` -> calls `fetchCustomers()`
  - `createCustomer(input: CustomerInput)` -> `POST /customers`, then `await refreshCustomers()`
  - `updateCustomer(id: number, input: Partial<CustomerInput>)` -> `PATCH /customers/${id}`, then `await refreshCustomers()`
  - `deleteCustomer(id: number)` -> `DELETE /customers/${id}`, then `await refreshCustomers()`

### 2.3 Translations: `composables/useLanguage.ts`
Add keys to both `ar` and `en` dictionaries:
- `customersTab` (`العملاء` / `Customer`)
- `customerListMenu` (`قائمة العملاء` / `Customer List`)
- `addCustomerMenu` (`إضافة عميل` / `Add Customer`)
- `addCustomer` (`عميل جديد` / `New Customer`)
- `editCustomer` (`تعديل العميل` / `Edit Customer`)
- `searchCustomers` (`ابحث بالاسم أو الرقم الضريبي أو السجل التجاري...` / `Search by name, VAT, or CRN...`)
- `emptyCustomers` (`لا يوجد عملاء بعد` / `No customers yet`)
- `emptyCustomersDesc` (`أضف أول عميل لإصدار الفواتير الضريبية` / `Add your first customer for B2B tax invoices`)
- `confirmDeleteCustomer` (`هل تريد حذف هذا العميل؟` / `Delete this customer?`)
- Field labels (reuse existing `vatNumberLabel`, `crnLabel`, `cityLabel`, `citySubdivisionLabel`, `streetLabel`, `buildingLabel`, `postalLabel`, `plotLabel` where already defined, and add `customerNameLabel`, `phoneLabel`, `emailLabel`).

---

## 3. Frontend: Admin UI (`Customer` Page, Modal & Sidebar)

### 3.1 Form Modal: `components/admin/CustomerFormModal.vue`
Follow `components/admin/BranchFormModal.vue` using `.admin-input` styling from `assets/css/main.css`:
- Props: `isOpen: boolean`, `customer: Customer | null`, `submitting: boolean`, `errorMessage: string`
- Emits: `close`, `submit(payload: CustomerInput)`
- Form fields:
  - Required: `name`, `vat_number`, `crn`, `street`, `building`, `city`, `city_subdivision`, `postal`, `plot`
  - Optional (nullable): `phone`, `email` — convert empty strings `""` to `null` before emitting `submit` so the API receives `null` when left blank.

### 3.2 Admin Page: `pages/admin/customers.vue`
Follow `pages/admin/branches.vue` with `definePageMeta({ layout: 'admin' })`:
- On `onMounted`, call `customerStore.fetchCustomers()`.
- Support `?new=1` query param watcher (same pattern as `branches.vue` lines 76–88) to open the create modal from the sidebar.
- Header bar with search input (`name`, `vat_number`, `crn`, `city`, `phone`), **Refresh** button, and **Add Customer** button.
- Display customers in a responsive table/cards showing: `name`, `vat_number`, `crn`, address (`street`, `building`, `city_subdivision`, `city`, `postal`, `plot`), `phone` (`—` when `null`), `email` (`—` when `null`), plus **Edit** and **Delete** buttons.
- Wire `<CustomerFormModal>` for create/update and `confirm(t('confirmDeleteCustomer'))` for delete.

### 3.3 Admin Sidebar: `layouts/admin.vue`
1. Add Customer links to `businessItems` (or a dedicated Customer nav item in `layouts/admin.vue` with label `t('customersTab')` = `"Customer"`):
   - `{ to: '/admin/customers', label: t('customersTab'), icon: Users, view: 'list', target: 'customers' }`
   - `{ to: '/admin/customers?new=1', label: t('addCustomerMenu'), icon: PlusCircle, view: 'new', target: 'customers' }`
2. Update `inBusiness` computed to include `route.path.startsWith('/admin/customers')`.
3. Update `pageTitle` computed to return `route.query.new === '1' ? t('addCustomer') : t('customersTab')` when `route.path.startsWith('/admin/customers')`.

---

## 4. Verification Checklist

1. `GET /api/customers` returns `200 OK` with JSON objects containing `name`, `vat_number`, `street`, `building`, `city`, `postal`, `city_subdivision`, `plot`, `crn`, `phone` (`null` if unset), and `email` (`null` if unset).
2. `POST /api/customers` rejects missing `crn` or any required ZATCA address/VAT field with `400 Bad Request`, and accepts `phone: null`, `email: null`.
3. In the Admin panel sidebar, **Customer** navigates to `/admin/customers`, lists customers from `GET /api/customers`, and supports creating, editing, and deleting customers.
