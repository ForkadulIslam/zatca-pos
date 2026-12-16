import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { DEFAULT_SALESMAN_PASSWORD } from './../src/salesman/dto/salesman.dto.js';

describe('Advance POS API (e2e)', () => {
  let app: INestApplication<App>;

  // Unique per run: company/branch/salesman codes are unique in the database.
  const suffix = String(Date.now()).slice(-8);
  let companyId: number;
  let companyLoginId: string;
  let companyVat: string;
  let branchId: number;
  let salesmanId: number;
  let salesmanCode: string;
  let seedProductId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();

    // Unique per run: VAT, custom ID and login ID are unique in the database.
    companyLoginId = `company-${suffix}`;
    companyVat = `3${suffix}000000`;

    const company = await request(app.getHttpServer())
      .post('/api/companies')
      .send({
        name: 'Test Company',
        vat_number: companyVat,
        crn: `CRN-${suffix}`,
        custom_id: `CUS-${suffix}`,
        model: 'Retail',
        industry: 'Grocery',
        city: 'Riyadh',
        city_subdivision: 'Olaya',
        street: 'King Fahd Road',
        building: '12',
        postal: '12345',
        plot: '7',
        login_id: companyLoginId,
        password: 'test-password',
      })
      .expect(201);
    companyId = company.body.id;

    const branch = await request(app.getHttpServer())
      .post('/api/branches')
      .send({
        company_id: company.body.id,
        code: `BR-${suffix}`,
        name: 'Main Branch',
        location: 'Riyadh',
      })
      .expect(201);
    branchId = branch.body.id;

    salesmanCode = `SM-${suffix}`;
    const salesman = await request(app.getHttpServer())
      .post('/api/salesmen')
      .send({
        company_id: company.body.id,
        branch_id: branch.body.id,
        code: salesmanCode,
        name: 'Test Cashier',
        phone: '0555555555',
        password: 'salesman-password',
      })
      .expect(201);
    salesmanId = salesman.body.id;

    const products = await request(app.getHttpServer())
      .get('/api/products?q=6281007010015')
      .expect(200);
    seedProductId = products.body[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports service health', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);

    expect(response.body).toMatchObject({ status: 'ok', service: 'advance-pos-api' });
  });

  it('serves the seeded catalog', async () => {
    const categories = await request(app.getHttpServer()).get('/api/categories').expect(200);
    expect(categories.body.length).toBeGreaterThan(0);
    expect(categories.body[0]).toMatchObject({ id: 0, name_en: 'All Items' });

    const products = await request(app.getHttpServer()).get('/api/products?q=milk').expect(200);
    expect(products.body.length).toBeGreaterThan(0);
    expect(products.body[0]).toMatchObject({
      id: expect.any(Number),
      category_id: expect.any(Number),
    });
  });

  it('builds a cash invoice with VAT breakdown, change and ZATCA QR', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/invoices')
      .send({
        salesman_id: salesmanId,
        items: [{ product_id: seedProductId, quantity: 2 }],
        payment: { method: 'cash', cash_tendered: 20 },
      })
      .expect(201);

    expect(response.body).toMatchObject({
      id: expect.any(Number),
      invoice_number: expect.stringMatching(/^INV-\d{8}-\d{4}$/),
      cashier_id: salesmanId,
      subtotal: 10.43,
      tax_amount: 1.57,
      grand_total: 12,
      // The invoice snapshots the fixed business VAT, not the tenant company's.
      vat_number: '300078912300003',
      payment: { method: 'cash', cash_tendered: 20, cash_change: 8 },
    });
    expect(response.body.qr_code_data).toEqual(expect.any(String));
  });

  it('edits a POS invoice, keeping its number and moving only the stock difference', async () => {
    const catalog = await request(app.getHttpServer())
      .get('/api/products?q=6281007010015')
      .expect(200);
    const stockBefore = catalog.body[0].stock_quantity as number;

    const created = await request(app.getHttpServer())
      .post('/api/invoices')
      .send({
        salesman_id: salesmanId,
        items: [{ product_id: seedProductId, quantity: 2 }],
        payment: { method: 'cash', cash_tendered: 20 },
      })
      .expect(201);

    const afterSale = await request(app.getHttpServer())
      .get('/api/products?q=6281007010015')
      .expect(200);
    expect(afterSale.body[0].stock_quantity).toBe(stockBefore - 2);

    const updated = await request(app.getHttpServer())
      .put(`/api/invoices/${created.body.id}`)
      .send({
        salesman_id: salesmanId,
        items: [{ product_id: seedProductId, quantity: 1 }],
        payment: { method: 'card', card_ref: 'MADA-EDIT' },
      })
      .expect(200);

    expect(updated.body).toMatchObject({
      id: created.body.id,
      invoice_number: created.body.invoice_number,
      created_at: created.body.created_at,
      grand_total: 6,
      payment: { method: 'card', card_ref: 'MADA-EDIT' },
    });

    const afterEdit = await request(app.getHttpServer())
      .get('/api/products?q=6281007010015')
      .expect(200);
    expect(afterEdit.body[0].stock_quantity).toBe(stockBefore - 1);
  });

  it('rejects a split payment that does not match the total', async () => {
    await request(app.getHttpServer())
      .post('/api/invoices')
      .send({
        salesman_id: salesmanId,
        items: [{ product_id: seedProductId, quantity: 1 }],
        payment: { method: 'split', cash_amount: 2, card_amount: 2 },
      })
      .expect(400);
  });

  it('authenticates a salesman by code and password', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login/salesman')
      .send({ code: salesmanCode, password: 'salesman-password' })
      .expect(200);

    expect(response.body.user).toMatchObject({ id: salesmanId, role: 'salesman' });
  });

  it('creates, updates and deletes a category and its products', async () => {
    const category = await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name_en: 'Frozen Foods', name_ar: 'مأكولات مجمدة', icon: 'Snowflake' })
      .expect(201);
    expect(category.body).toMatchObject({ id: expect.any(Number), icon: 'Snowflake' });

    const productPayload = {
      name_en: 'Frozen Peas 1kg',
      name_ar: 'بازلاء مجمدة 1 كجم',
      barcode: '9900000000011',
      sku: 'TST-PEA-1KG',
      category_id: category.body.id,
      price: 9.5,
      cost_price: 7,
      unit: 'pack' as const,
      stock_quantity: 5,
    };

    const created = await request(app.getHttpServer())
      .post('/api/products')
      .send(productPayload)
      .expect(201);
    expect(created.body).toMatchObject({
      id: expect.any(Number),
      category_id: category.body.id,
      price: 9.5,
      vat_rate: 0.15,
      stock_quantity: 5,
    });

    const updated = await request(app.getHttpServer())
      .patch(`/api/products/${created.body.id}`)
      .send({ price: 11.25, stock_quantity: 2 })
      .expect(200);
    expect(updated.body).toMatchObject({ price: 11.25, stock_quantity: 2, sku: 'TST-PEA-1KG' });

    await request(app.getHttpServer())
      .post('/api/products')
      .send({ ...productPayload, sku: 'TST-PEA-OTHER' })
      .expect(409);

    // A category that still owns products cannot be removed.
    await request(app.getHttpServer()).delete(`/api/categories/${category.body.id}`).expect(409);

    await request(app.getHttpServer()).delete(`/api/products/${created.body.id}`).expect(204);
    await request(app.getHttpServer()).delete(`/api/categories/${category.body.id}`).expect(204);
    await request(app.getHttpServer()).get(`/api/products/${created.body.id}`).expect(404);
  });

  it('rejects a change-password request without a bearer token', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/change-password')
      .send({ current_password: 'test-password', new_password: 'next-password' })
      .expect(401);
  });

  it('changes the company admin password only with the current password', async () => {
    const auth = await request(app.getHttpServer())
      .post('/api/auth/login/company')
      .send({ login_id: companyLoginId, password: 'test-password' })
      .expect(200);
    const authorization = `Bearer ${auth.body.access_token}`;

    await request(app.getHttpServer())
      .post('/api/auth/change-password')
      .set('Authorization', authorization)
      .send({ current_password: 'wrong-password', new_password: 'next-password' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/change-password')
      .set('Authorization', authorization)
      .send({ current_password: 'test-password', new_password: 'next-password' })
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/auth/login/company')
      .send({ login_id: companyLoginId, password: 'next-password' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/login/company')
      .send({ login_id: companyLoginId, password: 'test-password' })
      .expect(401);
  });

  it('changes the salesman password only with the current password', async () => {
    const auth = await request(app.getHttpServer())
      .post('/api/auth/login/salesman')
      .send({ code: salesmanCode, password: 'salesman-password' })
      .expect(200);
    const authorization = `Bearer ${auth.body.access_token}`;

    await request(app.getHttpServer())
      .post('/api/auth/change-password')
      .set('Authorization', authorization)
      .send({ current_password: 'wrong-password', new_password: 'salesman-password-2' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/change-password')
      .set('Authorization', authorization)
      .send({ current_password: 'salesman-password', new_password: 'salesman-password-2' })
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/auth/login/salesman')
      .send({ code: salesmanCode, password: 'salesman-password-2' })
      .expect(200);
  });

  it('keeps the salesman password on an update that omits it', async () => {
    const code = `SM-PWD-${suffix}`;
    const created = await request(app.getHttpServer())
      .post('/api/salesmen')
      .send({
        company_id: companyId,
        branch_id: branchId,
        code,
        name: 'Stable Cashier',
        phone: '0555555557',
        password: 'stable-password',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/salesmen/${created.body.id}`)
      .send({ name: 'Renamed Cashier' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/login/salesman')
      .send({ code, password: 'stable-password' })
      .expect(200);

    await request(app.getHttpServer()).delete(`/api/salesmen/${created.body.id}`).expect(204);
  });

  it('creates a salesman with the default password when none is supplied', async () => {
    const code = `SM-DEF-${suffix}`;
    const created = await request(app.getHttpServer())
      .post('/api/salesmen')
      .send({
        company_id: companyId,
        branch_id: branchId,
        code,
        name: 'Default Cashier',
        phone: '0555555556',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/auth/login/salesman')
      .send({ code, password: DEFAULT_SALESMAN_PASSWORD })
      .expect(200);

    await request(app.getHttpServer()).delete(`/api/salesmen/${created.body.id}`).expect(204);
  });

  it('creates accounts and lists them with their level', async () => {
    // Numeric and unique per run: `suffix` doubles as a root code, its child appends a digit.
    const rootCode = suffix;
    const childCode = `${suffix}1`;

    const root = await request(app.getHttpServer())
      .post('/api/accounts')
      .send({ code: rootCode, name: 'Test Asset' })
      .expect(201);
    expect(root.body).toMatchObject({ code: rootCode, account: 'Test Asset', level: 1 });

    const child = await request(app.getHttpServer())
      .post('/api/accounts')
      .send({ code: childCode, name: 'Test Sub Asset', parent_id: root.body.id })
      .expect(201);
    expect(child.body).toMatchObject({ code: childCode, account: 'Test Sub Asset', level: 2 });

    await request(app.getHttpServer())
      .post('/api/accounts')
      .send({ code: rootCode, name: 'Duplicate Code' })
      .expect(409);

    const list = await request(app.getHttpServer()).get('/api/accounts').expect(200);
    expect(list.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: root.body.id, code: rootCode, level: 1 }),
        expect.objectContaining({ id: child.body.id, code: childCode, level: 2 }),
      ]),
    );
  });

  it('supports multi-unit products, barcode lookup, stock conversion and return restoration', async () => {
    const unitsRes = await request(app.getHttpServer()).get('/api/units').expect(200);
    const unitsList = unitsRes.body as Array<{ id: number; code: string }>;
    const pcs = unitsList.find((u) => u.code === 'PCS')!;
    const doz = unitsList.find((u) => u.code === 'DOZ')!;
    const ctn = unitsList.find((u) => u.code === 'CTN')!;
    expect(pcs && doz && ctn).toBeTruthy();

    const category = await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name_en: `UoM Cat ${suffix}`, name_ar: `تصنيف ${suffix}` })
      .expect(201);

    const pcsBarcode = `88${suffix}01`;
    const dozBarcode = `88${suffix}02`;
    const ctnBarcode = `88${suffix}03`;

    const productRes = await request(app.getHttpServer())
      .post('/api/products')
      .send({
        name_en: `Juice Box ${suffix}`,
        name_ar: `عصير ${suffix}`,
        barcode: pcsBarcode,
        sku: `UOM-${suffix}`,
        category_id: category.body.id,
        base_unit_id: pcs.id,
        price: 3,
        cost_price: 2,
        stock_quantity: 50,
        units: [
          {
            unit_id: pcs.id,
            conversion_factor: 1,
            barcode: pcsBarcode,
            sale_price: 3,
            cost_price: 2,
            can_sell: true,
            can_purchase: true,
            is_default_sale: true,
            is_default_purchase: false,
          },
          {
            unit_id: doz.id,
            conversion_factor: 12,
            barcode: dozBarcode,
            sale_price: 32,
            cost_price: 22,
            can_sell: true,
            can_purchase: true,
            is_default_sale: false,
            is_default_purchase: false,
          },
          {
            unit_id: ctn.id,
            conversion_factor: 24,
            barcode: ctnBarcode,
            sale_price: 60,
            cost_price: 40,
            can_sell: false,
            can_purchase: true,
            is_default_sale: false,
            is_default_purchase: true,
          },
        ],
      })
      .expect(201);

    const productId = productRes.body.id as number;
    expect(productRes.body.units).toHaveLength(3);

    // Packaging barcode resolves the exact unit.
    const scanDoz = await request(app.getHttpServer())
      .get(`/api/products/barcode/${dozBarcode}`)
      .expect(200);
    expect(scanDoz.body).toMatchObject({ id: productId, matched_unit_id: doz.id });

    // Selling a purchase-only unit (Carton) is rejected.
    await request(app.getHttpServer())
      .post('/api/invoices')
      .send({
        salesman_id: salesmanId,
        items: [{ product_id: productId, unit_id: ctn.id, quantity: 1 }],
        payment: { method: 'cash', cash_tendered: 100 },
      })
      .expect(400);

    // Selling 1 DOZ (32) + 2 PCS (6) = 38 SAR, deducting 12 + 2 = 14 base PCS.
    const saleRes = await request(app.getHttpServer())
      .post('/api/invoices')
      .send({
        salesman_id: salesmanId,
        items: [
          { product_id: productId, unit_id: doz.id, quantity: 1 },
          { product_id: productId, unit_id: pcs.id, quantity: 2 },
        ],
        payment: { method: 'cash', cash_tendered: 50 },
      })
      .expect(201);
    expect(saleRes.body.grand_total).toBe(38);

    const afterSale = await request(app.getHttpServer())
      .get(`/api/products/${productId}`)
      .expect(200);
    expect(afterSale.body.stock_quantity).toBe(36);

    // Return the 1 DOZ line -> restores 12 base PCS (36 + 12 = 48).
    const returnable = await request(app.getHttpServer())
      .get(`/api/invoices/${saleRes.body.id}/returnable`)
      .expect(200);
    const dozLine = (returnable.body.lines as Array<{ original_detail_id: number; unit_id: number }>)
      .find((l) => l.unit_id === doz.id)!;

    const retRes = await request(app.getHttpServer())
      .post('/api/invoices/returns')
      .send({
        original_invoice_id: saleRes.body.id,
        salesman_id: salesmanId,
        items: [{ original_detail_id: dozLine.original_detail_id, return_quantity: 1 }],
      })
      .expect(201);
    expect(retRes.body.grand_total).toBe(32);

    const afterReturn = await request(app.getHttpServer())
      .get(`/api/products/${productId}`)
      .expect(200);
    expect(afterReturn.body.stock_quantity).toBe(48);
  });
});
