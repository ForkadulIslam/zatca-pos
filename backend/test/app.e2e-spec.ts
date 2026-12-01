import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('Bakala POS API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports service health', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);

    expect(response.body).toMatchObject({ status: 'ok', service: 'bakala-pos-api' });
  });

  it('serves the seeded catalog', async () => {
    const categories = await request(app.getHttpServer()).get('/api/categories').expect(200);
    expect(categories.body.length).toBeGreaterThan(0);

    const products = await request(app.getHttpServer()).get('/api/products?q=milk').expect(200);
    expect(products.body.length).toBeGreaterThan(0);
    expect(products.body[0]).toMatchObject({ category_id: expect.any(String) });
  });

  it('builds a cash invoice with VAT breakdown, change and ZATCA QR', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/invoices')
      .send({
        cashier_id: 'csh-01',
        items: [{ product_id: 'prod-101', quantity: 2 }],
        payment: { method: 'cash', cash_tendered: 20 },
      })
      .expect(201);

    expect(response.body).toMatchObject({
      invoice_number: expect.stringMatching(/^INV-\d{8}-0001$/),
      subtotal: 10.43,
      tax_amount: 1.57,
      grand_total: 12,
      vat_number: '300078912300003',
      payment: { method: 'cash', cash_tendered: 20, cash_change: 8 },
    });
    expect(response.body.qr_code_data).toEqual(expect.any(String));
  });

  it('rejects a split payment that does not match the total', async () => {
    await request(app.getHttpServer())
      .post('/api/invoices')
      .send({
        cashier_id: 'csh-01',
        items: [{ product_id: 'prod-101', quantity: 1 }],
        payment: { method: 'split', cash_amount: 2, card_amount: 2 },
      })
      .expect(400);
  });

  it('authenticates a cashier by PIN', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ pin: '1234' })
      .expect(200);

    expect(response.body.cashier).toMatchObject({ id: 'csh-01', role: 'cashier' });
  });

  it('creates, updates and deletes a category and its products', async () => {
    const category = await request(app.getHttpServer())
      .post('/api/categories')
      .send({ name_en: 'Frozen Foods', name_ar: 'مأكولات مجمدة', icon: 'Snowflake' })
      .expect(201);
    expect(category.body).toMatchObject({ id: expect.stringMatching(/^cat-/), icon: 'Snowflake' });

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
      id: expect.stringMatching(/^prod-/),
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
});
