import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Repository, type EntityManager } from 'typeorm';
import { Category } from './category.entity.js';
import type { Category as CategoryRecord, Product as ProductRecord } from './catalog.types.js';
import type { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';
import type { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import type { ProductQuery } from './dto/product-query.dto.js';
import { Product } from './product.entity.js';

const DATA_DIR = join(import.meta.dirname, '..', '..', 'data');

/** The POS grid always shows a virtual "all" tab; it is not a stored category. */
const ALL_CATEGORY: CategoryRecord = {
  id: 'cat-all',
  name_en: 'All Items',
  name_ar: 'جميع الأصناف',
  icon: 'LayoutGrid',
};

function readSeedFile<T>(fileName: string): T {
  return JSON.parse(readFileSync(join(DATA_DIR, fileName), 'utf8')) as T;
}

/** MySQL driver error numbers we translate into API responses. */
function driverErrno(error: unknown): number | undefined {
  for (let current = error as { errno?: number; cause?: unknown } | undefined; current; ) {
    if (typeof current.errno === 'number') return current.errno;
    current = current.cause as typeof current;
  }
  return undefined;
}

const isDuplicateEntry = (error: unknown) => driverErrno(error) === 1062;
const isForeignKeyViolation = (error: unknown) => driverErrno(error) === 1451;
const isMissingReference = (error: unknown) => driverErrno(error) === 1452;

@Injectable()
export class CatalogService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
  ) {}

  /** First run against an empty database loads the bundled demo catalog. */
  async onApplicationBootstrap(): Promise<void> {
    if ((await this.categories.count()) === 0) {
      const seedCategories = readSeedFile<CategoryRecord[]>('categories.json').filter(
        (category) => category.id !== ALL_CATEGORY.id,
      );
      await this.categories.insert(
        seedCategories.map((category) => ({ ...category, icon: category.icon ?? null })),
      );
    }

    if ((await this.products.count()) === 0) {
      const seedProducts = readSeedFile<ProductRecord[]>('products.json');
      await this.products.insert(
        seedProducts.map((product) => ({
          ...product,
          image: product.image ?? null,
          color: product.color ?? null,
        })),
      );
    }
  }

  async getCategories(): Promise<CategoryRecord[]> {
    const stored = await this.categories.find({ order: { name_en: 'ASC' } });
    return [ALL_CATEGORY, ...stored];
  }

  async findProducts({ category_id, q }: ProductQuery = {}): Promise<Product[]> {
    const query = this.products.createQueryBuilder('product');

    if (category_id && category_id !== ALL_CATEGORY.id) {
      query.andWhere('product.category_id = :category_id', { category_id });
    }

    if (q) {
      query.andWhere(
        `(product.name_en LIKE :like OR product.name_ar LIKE :like
          OR product.barcode LIKE :like OR product.sku LIKE :like)`,
        { like: `%${q}%` },
      );
    }

    return query.orderBy('product.name_en', 'ASC').getMany();
  }

  /** `manager` lets a caller read inside its own transaction (invoice checkout). */
  async findByIdOrFail(id: string, manager?: EntityManager): Promise<Product> {
    const repository = manager ? manager.getRepository(Product) : this.products;
    const product = await repository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Product ${id} was not found`);
    }
    return product;
  }

  async findByBarcodeOrSku(code: string): Promise<Product> {
    const trimmed = code.trim();
    const product = await this.products
      .createQueryBuilder('product')
      .where('product.barcode = :trimmed OR LOWER(product.sku) = :needle', {
        trimmed,
        needle: trimmed.toLowerCase(),
      })
      .getOne();
    if (!product) {
      throw new NotFoundException(`No product matches barcode or SKU "${code}"`);
    }
    return product;
  }

  async createProduct(dto: CreateProductDto): Promise<Product> {
    const product = this.products.create({
      id: `prod-${randomUUID()}`,
      name_en: dto.name_en,
      name_ar: dto.name_ar,
      barcode: dto.barcode,
      sku: dto.sku,
      category_id: dto.category_id,
      price: dto.price,
      cost_price: dto.cost_price,
      vat_rate: dto.vat_rate,
      unit: dto.unit,
      stock_quantity: dto.stock_quantity,
      image: dto.image ?? null,
      color: dto.color ?? null,
    });

    try {
      return await this.products.save(product);
    } catch (error) {
      throw this.translateWriteError(error, dto.barcode, dto.sku, dto.category_id);
    }
  }

  async updateProduct(id: string, changes: UpdateProductDto): Promise<Product> {
    if (Object.keys(changes).length === 0) {
      return this.findByIdOrFail(id);
    }

    try {
      const result = await this.products.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Product ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw this.translateWriteError(error, changes.barcode, changes.sku, changes.category_id);
    }

    return this.findByIdOrFail(id);
  }

  async deleteProduct(id: string): Promise<void> {
    const result = await this.products.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Product ${id} was not found`);
    }
  }

  async createCategory(dto: CreateCategoryDto): Promise<Category> {
    return this.categories.save(
      this.categories.create({
        id: `cat-${randomUUID()}`,
        name_en: dto.name_en,
        name_ar: dto.name_ar,
        icon: dto.icon ?? null,
      }),
    );
  }

  async updateCategory(id: string, changes: UpdateCategoryDto): Promise<Category> {
    const category = await this.findCategoryOrFail(id);
    Object.assign(category, changes);
    return this.categories.save(category);
  }

  async deleteCategory(id: string): Promise<void> {
    try {
      const result = await this.categories.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Category ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isForeignKeyViolation(error)) {
        throw new ConflictException('Category still has products assigned to it');
      }
      throw error;
    }
  }

  /** Fails fast when a sale asks for more units than are on hand. */
  async assertStockAvailable(
    productId: string,
    quantity: number,
    manager?: EntityManager,
  ): Promise<void> {
    const product = await this.findByIdOrFail(productId, manager);
    if (product.stock_quantity < quantity) {
      throw new BadRequestException(
        `Insufficient stock for ${product.name_en}: ${product.stock_quantity} available, ${quantity} requested`,
      );
    }
  }

  /**
   * Deducts sold quantities after a sale has been validated. The stock check is
   * part of the UPDATE so two concurrent sales cannot oversell the last unit.
   */
  async decreaseStock(
    productId: string,
    quantity: number,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager ? manager.getRepository(Product) : this.products;
    const result = await repository
      .createQueryBuilder()
      .update(Product)
      .set({ stock_quantity: () => 'stock_quantity - :quantity' })
      .where('id = :productId AND stock_quantity >= :quantity', { productId, quantity })
      .execute();

    if (!result.affected) {
      await this.assertStockAvailable(productId, quantity, manager);
      throw new BadRequestException(`Stock for product ${productId} changed during checkout`);
    }
  }

  private async findCategoryOrFail(id: string): Promise<Category> {
    const category = await this.categories.findOneBy({ id });
    if (!category) {
      throw new NotFoundException(`Category ${id} was not found`);
    }
    return category;
  }

  private translateWriteError(
    error: unknown,
    barcode?: string,
    sku?: string,
    categoryId?: string,
  ): Error {
    if (isDuplicateEntry(error)) {
      return new ConflictException(
        `A product with barcode ${barcode ?? ''} or SKU ${sku ?? ''} already exists`.trim(),
      );
    }
    if (isMissingReference(error)) {
      return new BadRequestException(`Category ${categoryId ?? ''} was not found`.trim());
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
