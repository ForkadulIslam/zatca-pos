import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { StandardSchemaValidationPipe } from '@nestjs/common';

describe('debug', () => {
  let app: INestApplication<App>;
  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });
  afterAll(async () => await app.close());
  it('invoice', async () => {
    const res = await request(app.getHttpServer()).post('/api/invoices').send({
      salesman_id: 999999,
      items: [{ product_id: 1, quantity: 2 }],
      payment: { method: 'cash', cash_tendered: 20 },
    });
    console.log('STATUS', res.status);
    console.log('BODY', JSON.stringify(res.body));
  });
});