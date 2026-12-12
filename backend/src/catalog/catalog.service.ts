import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource, In, Repository, type EntityManager } from 'typeorm';
import { Category } from './category.entity.js';
import type { Category as CategoryRecord, Product as ProductRecord } from './catalog.types.js';
import type { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';
import type {
  CreateProductDto,
  ProductUnitInputDto,
  StockAdjustDto,
  UpdateProductDto,
} from './dto/product.dto.js';
import type { ProductQuery } from './dto/product-query.dto.js';
import type { CreateUnitDto, UpdateUnitDto } from './dto/unit.dto.js';
import { ProductUnitEntity } from './product-unit.entity.js';
import { Product } from './product.entity.js';
import { Unit } from './unit.entity.js';

const DATA_DIR = join(import.meta.dirname, '..', '..', 'data');

/** The bundled seed files use readable slugs; MySQL assigns the numeric ids. */
type SeedCategory = Omit<CategoryRecord, 'id'> & { id: string };
type SeedProduct = Omit<ProductRecord, 'id' | 'category_id'> & {
  id: string;
  category_id: string;
};

/** The POS grid always shows a virtual "all" tab; it is not a stored category. */
const ALL_CATEGORY_ID = 0;
const ALL_CATEGORY: CategoryRecord = {
  id: ALL_CATEGORY_ID,
  name_en: 'All Items',
  name_ar: 'جميع الأصناف',
  icon: 'LayoutGrid',
};

/** Slug of the virtual "all" tab in `data/categories.json`; never seeded. */
const ALL_CATEGORY_SEED_ID = 'cat-all';

const DEFAULT_UNITS = [
  { code: 'PCS', name_en: 'Piece', name_ar: 'حبة', allow_fraction: false },
  { code: 'DOZ', name_en: 'Dozen', name_ar: 'درزن', allow_fraction: false },
  { code: 'BOX', name_en: 'Box', name_ar: 'علبة', allow_fraction: false },
  { code: 'CTN', name_en: 'Carton', name_ar: 'كرتون', allow_fraction: false },
  { code: 'PACK', name_en: 'Pack', name_ar: 'باكيت', allow_fraction: false },
  { code: 'KG', name_en: 'Kilogram', name_ar: 'كيلو', allow_fraction: true },
  { code: 'LITER', name_en: 'Liter', name_ar: 'لتر', allow_fraction: true },
] as const;

const LEGACY_UNIT_CODE_MAP: Record<string, string> = {
  piece: 'PCS',
  pcs: 'PCS',
  doz: 'DOZ',
  dozen: 'DOZ',
  box: 'BOX',
  ctn: 'CTN',
  carton: 'CTN',
  pack: 'PACK',
  kg: 'KG',
  liter: 'LITER',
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
    @InjectRepository(Unit)
    private readonly units: Repository<Unit>,
    @InjectRepository(ProductUnitEntity)
    private readonly productUnits: Repository<ProductUnitEntity>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * First run against an empty database loads default units and demo catalog.
   * Also backfills `base_unit_id` and base `product_units` rows for any
   * pre-existing products created before multi-unit support.
   */
  async onApplicationBootstrap(): Promise<void> {
    await this.ensureDefaultUnits();

    const seedCategories = readSeedFile<SeedCategory[]>('categories.json').filter(
      (category) => category.id !== ALL_CATEGORY_SEED_ID,
    );
    const categoryIds = new Map<string, number>();
    const categoriesEmpty = (await this.categories.count()) === 0;
    const productsEmpty = (await this.products.count()) === 0;

    if (categoriesEmpty) {
      for (const { id, ...fields } of seedCategories) {
        const saved = await this.categories.save(
          this.categories.create({ ...fields, icon: fields.icon ?? null }),
        );
        categoryIds.set(id, saved.id);
      }
    } else if (productsEmpty) {
      const stored = await this.categories.find();
      for (const seed of seedCategories) {
        const match = stored.find((category) => category.name_en === seed.name_en);
        if (match) categoryIds.set(seed.id, match.id);
      }
    }

    if (productsEmpty) {
      const unitByCode = await this.unitMapByCode();
      for (const { id, category_id: seedCategoryId, ...fields } of readSeedFile<
        SeedProduct[]
      >('products.json')) {
        const categoryId = categoryIds.get(seedCategoryId);
        if (categoryId === undefined) {
          throw new Error(`Seed product ${id} references unknown category ${seedCategoryId}`);
        }
        const baseUnit = this.resolveUnitFromMap(unitByCode, fields.unit);
        const savedProduct = await this.products.save(
          this.products.create({
            ...fields,
            category_id: categoryId,
            base_unit_id: baseUnit.id,
            unit: baseUnit.code,
            image: fields.image ?? null,
            color: fields.color ?? null,
          }),
        );
        await this.productUnits.save(
          this.productUnits.create({
            product_id: savedProduct.id,
            unit_id: baseUnit.id,
            conversion_factor: 1,
            barcode: null,
            sale_price: savedProduct.price,
            cost_price: savedProduct.cost_price,
            can_sell: true,
            can_purchase: true,
            is_default_sale: true,
            is_default_purchase: true,
          }),
        );
      }
    }

    await this.backfillProductUnits();
  }

  private async ensureDefaultUnits(): Promise<void> {
    const existing = await this.units.find();
    const existingCodes = new Set(existing.map((u) => u.code.toUpperCase()));
    for (const def of DEFAULT_UNITS) {
      if (!existingCodes.has(def.code)) {
        await this.units.save(this.units.create(def));
      }
    }
  }

  private async unitMapByCode(): Promise<Map<string, Unit>> {
    const allUnits = await this.units.find();
    return new Map(allUnits.map((u) => [u.code.toUpperCase(), u]));
  }

  private resolveUnitFromMap(unitByCode: Map<string, Unit>, rawUnit?: string | null): Unit {
    const normalized = rawUnit ? rawUnit.trim().toLowerCase() : '';
    const targetCode = LEGACY_UNIT_CODE_MAP[normalized] ?? (rawUnit?.trim().toUpperCase() || 'PCS');
    const found = unitByCode.get(targetCode) ?? unitByCode.get('PCS');
    if (!found) {
      throw new Error('Default unit PCS is missing');
    }
    return found;
  }

  private async backfillProductUnits(): Promise<void> {
    const allProducts = await this.products.find({ relations: { units: true } });
    if (allProducts.length === 0) return;

    const unitByCode = await this.unitMapByCode();
    for (const product of allProducts) {
      let baseUnitId = product.base_unit_id;
      if (!baseUnitId) {
        const baseUnit = this.resolveUnitFromMap(unitByCode, product.unit);
        baseUnitId = baseUnit.id;
        await this.products.update({ id: product.id }, { base_unit_id: baseUnitId, unit: baseUnit.code });
      }
      if (!product.units || product.units.length === 0) {
        await this.productUnits.save(
          this.productUnits.create({
            product_id: product.id,
            unit_id: baseUnitId,
            conversion_factor: 1,
            barcode: null,
            sale_price: product.price,
            cost_price: product.cost_price,
            can_sell: true,
            can_purchase: true,
            is_default_sale: true,
            is_default_purchase: true,
          }),
        );
      }
    }
  }

  // ---------- Master Units ----------

  getUnits(): Promise<Unit[]> {
    return this.units.find({ order: { name_en: 'ASC' } });
  }

  async findUnitOrFail(id: number, manager?: EntityManager): Promise<Unit> {
    const repo = manager ? manager.getRepository(Unit) : this.units;
    const unit = await repo.findOneBy({ id });
    if (!unit) {
      throw new NotFoundException(`Unit ${id} was not found`);
    }
    return unit;
  }

  async createUnit(dto: CreateUnitDto): Promise<Unit> {
    try {
      return await this.units.save(this.units.create(dto));
    } catch (error) {
      if (isDuplicateEntry(error)) {
        throw new ConflictException(`Unit code ${dto.code} already exists`);
      }
      throw error;
    }
  }

  async updateUnit(id: number, changes: UpdateUnitDto): Promise<Unit> {
    const existing = await this.findUnitOrFail(id);
    const oldCode = existing.code;
    Object.assign(existing, changes);
    try {
      const saved = await this.units.save(existing);
      if (changes.code && changes.code !== oldCode) {
        await this.products.update({ base_unit_id: id }, { unit: saved.code });
      }
      return saved;
    } catch (error) {
      if (isDuplicateEntry(error)) {
        throw new ConflictException(`Unit code ${changes.code ?? ''} already exists`.trim());
      }
      throw error;
    }
  }

  async deleteUnit(id: number): Promise<void> {
    try {
      const result = await this.units.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Unit ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isForeignKeyViolation(error)) {
        throw new ConflictException('Unit is still assigned to products');
      }
      throw error;
    }
  }

  // ---------- Categories ----------

  async getCategories(): Promise<CategoryRecord[]> {
    const stored = await this.categories.find({ order: { name_en: 'ASC' } });
    return [ALL_CATEGORY, ...stored];
  }

  // ---------- Products & Product Units ----------

  async findProducts({ category_id, q }: ProductQuery = {}): Promise<Product[]> {
    const query = this.products
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.base_unit', 'baseUnit')
      .leftJoinAndSelect('product.units', 'productUnit')
      .leftJoinAndSelect('productUnit.unit', 'unit');

    if (category_id && category_id !== ALL_CATEGORY_ID) {
      query.andWhere('product.category_id = :category_id', { category_id });
    }

    if (q) {
      query.andWhere(
        `(product.name_en LIKE :like OR product.name_ar LIKE :like
          OR product.barcode LIKE :like OR product.sku LIKE :like
          OR productUnit.barcode LIKE :like)`,
        { like: `%${q}%` },
      );
    }

    return query
      .orderBy('product.name_en', 'ASC')
      .addOrderBy('productUnit.conversion_factor', 'ASC')
      .getMany();
  }

  /** `manager` lets a caller read inside its own transaction (invoice checkout). */
  async findByIdOrFail(id: number, manager?: EntityManager): Promise<Product> {
    const repository = manager ? manager.getRepository(Product) : this.products;
    const product = await repository.findOne({
      where: { id },
      relations: { base_unit: true, units: { unit: true } },
    });
    if (!product) {
      throw new NotFoundException(`Product ${id} was not found`);
    }
    if (product.units) {
      product.units.sort((a, b) => a.conversion_factor - b.conversion_factor);
    }
    return product;
  }

  async findByBarcodeOrSku(code: string): Promise<Product> {
    const trimmed = code.trim();

    // Check packaging-level barcode first (e.g. Carton or Dozen barcode).
    const matchedUnit = await this.productUnits.findOne({
      where: { barcode: trimmed },
    });
    if (matchedUnit) {
      const product = await this.findByIdOrFail(matchedUnit.product_id);
      product.matched_unit_id = matchedUnit.unit_id;
      return product;
    }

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
    const hydrated = await this.findByIdOrFail(product.id);
    const defaultSaleUnit =
      hydrated.units?.find((u) => u.is_default_sale && u.can_sell) ??
      hydrated.units?.find((u) => u.unit_id === hydrated.base_unit_id) ??
      hydrated.units?.[0];
    hydrated.matched_unit_id = defaultSaleUnit?.unit_id ?? hydrated.base_unit_id ?? null;
    return hydrated;
  }

  async createProduct(dto: CreateProductDto): Promise<Product> {
    return this.dataSource.transaction(async (manager) => {
      const productRepo = manager.getRepository(Product);
      const puRepo = manager.getRepository(ProductUnitEntity);

      const { baseUnit, normalizedUnits } = await this.resolveProductUnitsForCreate(dto, manager);
      const baseRow = normalizedUnits.find((u) => u.unit_id === baseUnit.id)!;

      const product = productRepo.create({
        name_en: dto.name_en,
        name_ar: dto.name_ar,
        barcode: dto.barcode,
        sku: dto.sku,
        category_id: dto.category_id,
        base_unit_id: baseUnit.id,
        price: baseRow.sale_price,
        cost_price: baseRow.cost_price,
        vat_rate: dto.vat_rate,
        unit: baseUnit.code,
        stock_quantity: dto.stock_quantity,
        image: dto.image ?? null,
        color: dto.color ?? null,
      });

      let saved: Product;
      try {
        saved = await productRepo.save(product);
        await puRepo.insert(
          normalizedUnits.map((u) => ({
            ...u,
            product_id: saved.id,
          })),
        );
      } catch (error) {
        throw this.translateWriteError(error, dto.barcode, dto.sku, dto.category_id);
      }

      return this.findByIdOrFail(saved.id, manager);
    });
  }

  async updateProduct(id: number, changes: UpdateProductDto): Promise<Product> {
    if (Object.keys(changes).length === 0) {
      return this.findByIdOrFail(id);
    }

    return this.dataSource.transaction(async (manager) => {
      const productRepo = manager.getRepository(Product);
      const puRepo = manager.getRepository(ProductUnitEntity);
      const current = await this.findByIdOrFail(id, manager);

      const hasUnitPayload = changes.units !== undefined || changes.base_unit_id !== undefined;
      const productUpdates: Partial<Product> = {};

      if (changes.name_en !== undefined) productUpdates.name_en = changes.name_en;
      if (changes.name_ar !== undefined) productUpdates.name_ar = changes.name_ar;
      if (changes.barcode !== undefined) productUpdates.barcode = changes.barcode;
      if (changes.sku !== undefined) productUpdates.sku = changes.sku;
      if (changes.category_id !== undefined) productUpdates.category_id = changes.category_id;
      if (changes.vat_rate !== undefined) productUpdates.vat_rate = changes.vat_rate;
      if (changes.stock_quantity !== undefined) productUpdates.stock_quantity = changes.stock_quantity;
      if (changes.image !== undefined) productUpdates.image = changes.image ?? null;
      if (changes.color !== undefined) productUpdates.color = changes.color ?? null;

      try {
        if (hasUnitPayload) {
          const targetBaseUnitId = changes.base_unit_id ?? current.base_unit_id;
          if (!targetBaseUnitId) {
            throw new BadRequestException('base_unit_id is required');
          }
          const baseUnit = await this.findUnitOrFail(targetBaseUnitId, manager);
          const rawUnits: ProductUnitInputDto[] =
            changes.units ??
            (current.units ?? []).map((u) => ({
              unit_id: u.unit_id,
              conversion_factor: u.conversion_factor,
              barcode: u.barcode,
              sale_price: u.sale_price,
              cost_price: u.cost_price,
              can_sell: u.can_sell,
              can_purchase: u.can_purchase,
              is_default_sale: u.is_default_sale,
              is_default_purchase: u.is_default_purchase,
            }));

          const normalizedUnits = await this.validateAndNormalizeUnits(
            baseUnit.id,
            rawUnits,
            manager,
          );
          const baseRow = normalizedUnits.find((u) => u.unit_id === baseUnit.id)!;

          productUpdates.base_unit_id = baseUnit.id;
          productUpdates.unit = baseUnit.code;
          productUpdates.price = baseRow.sale_price;
          productUpdates.cost_price = baseRow.cost_price;

          await puRepo.delete({ product_id: id });
          await puRepo.insert(normalizedUnits.map((u) => ({ ...u, product_id: id })));
        } else {
          if (changes.price !== undefined) productUpdates.price = changes.price;
          if (changes.cost_price !== undefined) productUpdates.cost_price = changes.cost_price;
          if (changes.unit !== undefined) {
            const unitByCode = await this.unitMapByCode();
            const resolved = this.resolveUnitFromMap(unitByCode, changes.unit);
            productUpdates.base_unit_id = resolved.id;
            productUpdates.unit = resolved.code;
          }

          if (
            current.base_unit_id &&
            (changes.price !== undefined || changes.cost_price !== undefined)
          ) {
            await puRepo.update(
              { product_id: id, unit_id: current.base_unit_id },
              {
                ...(changes.price !== undefined ? { sale_price: changes.price } : {}),
                ...(changes.cost_price !== undefined ? { cost_price: changes.cost_price } : {}),
              },
            );
          }
        }

        if (Object.keys(productUpdates).length > 0) {
          await productRepo.update({ id }, productUpdates);
        }
      } catch (error) {
        if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
        throw this.translateWriteError(error, changes.barcode, changes.sku, changes.category_id);
      }

      return this.findByIdOrFail(id, manager);
    });
  }

  /**
   * Receives, writes off or corrects stock. The quantity is given in one of the
   * product's units (e.g. 5 CTN) and stored in base units (e.g. 100 PCS).
   */
  async adjustStock(id: number, dto: StockAdjustDto): Promise<Product> {
    return this.dataSource.transaction(async (manager) => {
      const product = await this.findByIdOrFail(id, manager);
      const units = product.units ?? [];
      const requested = dto.unit_id
        ? units.find((u) => u.unit_id === dto.unit_id)
        : undefined;
      if (dto.unit_id && !requested) {
        throw new BadRequestException(
          `Unit ${dto.unit_id} is not configured for ${product.name_en}`,
        );
      }
      const selected =
        requested ??
        units.find((u) => u.unit_id === product.base_unit_id) ??
        units[0];
      const factor =
        selected && selected.conversion_factor > 0 ? selected.conversion_factor : 1;

      if (
        selected?.unit &&
        !selected.unit.allow_fraction &&
        Math.abs(dto.quantity - Math.round(dto.quantity)) > 1e-6
      ) {
        throw new BadRequestException(
          `${selected.unit.code} quantities must be a whole number`,
        );
      }

      const baseQuantity = Math.round(dto.quantity * factor * 1000) / 1000;
      const nextStock =
        dto.mode === 'set'
          ? baseQuantity
          : dto.mode === 'add'
            ? product.stock_quantity + baseQuantity
            : product.stock_quantity - baseQuantity;

      if (nextStock < 0) {
        throw new BadRequestException(
          `Insufficient stock for ${product.name_en}: ${product.stock_quantity} available`,
        );
      }

      await manager
        .getRepository(Product)
        .update({ id }, { stock_quantity: Math.round(nextStock * 1000) / 1000 });

      return this.findByIdOrFail(id, manager);
    });
  }

  private async resolveProductUnitsForCreate(
    dto: CreateProductDto,
    manager: EntityManager,
  ): Promise<{
    baseUnit: Unit;
    normalizedUnits: Array<Omit<ProductUnitEntity, 'id' | 'product_id' | 'product' | 'unit'>>;
  }> {
    let baseUnit: Unit;
    if (dto.base_unit_id) {
      baseUnit = await this.findUnitOrFail(dto.base_unit_id, manager);
    } else {
      const unitByCode = await this.unitMapByCode();
      baseUnit = this.resolveUnitFromMap(unitByCode, dto.unit);
    }

    const rawUnits: ProductUnitInputDto[] = dto.units ?? [
      {
        unit_id: baseUnit.id,
        conversion_factor: 1,
        barcode: null,
        sale_price: dto.price,
        cost_price: dto.cost_price,
        can_sell: true,
        can_purchase: true,
        is_default_sale: true,
        is_default_purchase: true,
      },
    ];

    const normalizedUnits = await this.validateAndNormalizeUnits(baseUnit.id, rawUnits, manager);
    return { baseUnit, normalizedUnits };
  }

  private async validateAndNormalizeUnits(
    baseUnitId: number,
    rawUnits: ProductUnitInputDto[],
    manager: EntityManager,
  ): Promise<Array<Omit<ProductUnitEntity, 'id' | 'product_id' | 'product' | 'unit'>>> {
    if (rawUnits.length === 0) {
      throw new BadRequestException('At least one product unit is required');
    }

    const unitIds = rawUnits.map((u) => u.unit_id);
    const uniqueUnitIds = new Set(unitIds);
    if (uniqueUnitIds.size !== unitIds.length) {
      throw new BadRequestException('Duplicate unit_id values are not allowed on the same product');
    }

    const existingUnits = await manager.getRepository(Unit).find({
      where: { id: In([...uniqueUnitIds]) },
    });
    if (existingUnits.length !== uniqueUnitIds.size) {
      throw new BadRequestException('One or more unit_id values do not exist');
    }

    const baseEntry = rawUnits.find((u) => u.unit_id === baseUnitId);
    if (!baseEntry) {
      throw new BadRequestException('Product units must include the base_unit_id');
    }
    if (Math.abs(baseEntry.conversion_factor - 1) > 1e-6) {
      throw new BadRequestException('Base unit conversion_factor must be 1');
    }

    const normalized = rawUnits.map((u) => {
      const cleanBarcode = u.barcode?.trim() || null;
      if (!u.can_sell && !u.can_purchase) {
        throw new BadRequestException('Each unit must allow selling, purchasing, or both');
      }
      if (u.is_default_sale && !u.can_sell) {
        throw new BadRequestException('Default sale unit must have can_sell enabled');
      }
      if (u.is_default_purchase && !u.can_purchase) {
        throw new BadRequestException('Default purchase unit must have can_purchase enabled');
      }
      return {
        unit_id: u.unit_id,
        conversion_factor: u.conversion_factor,
        barcode: cleanBarcode,
        sale_price: u.sale_price,
        cost_price: u.cost_price,
        can_sell: u.can_sell,
        can_purchase: u.can_purchase,
        is_default_sale: u.is_default_sale,
        is_default_purchase: u.is_default_purchase,
      };
    });

    // Ensure at most one default sale and default purchase, auto-picking a valid fallback if none set.
    const saleDefaults = normalized.filter((u) => u.is_default_sale);
    if (saleDefaults.length > 1) {
      throw new BadRequestException('Only one unit can be marked as default sale');
    }
    if (saleDefaults.length === 0) {
      const fallbackSale =
        normalized.find((u) => u.unit_id === baseUnitId && u.can_sell) ??
        normalized.find((u) => u.can_sell);
      if (fallbackSale) fallbackSale.is_default_sale = true;
    }

    const purchaseDefaults = normalized.filter((u) => u.is_default_purchase);
    if (purchaseDefaults.length > 1) {
      throw new BadRequestException('Only one unit can be marked as default purchase');
    }
    if (purchaseDefaults.length === 0) {
      const fallbackBuy =
        normalized.find((u) => u.unit_id === baseUnitId && u.can_purchase) ??
        normalized.find((u) => u.can_purchase);
      if (fallbackBuy) fallbackBuy.is_default_purchase = true;
    }

    return normalized;
  }

  async deleteProduct(id: number): Promise<void> {
    const result = await this.products.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Product ${id} was not found`);
    }
  }

  async createCategory(dto: CreateCategoryDto): Promise<Category> {
    return this.categories.save(
      this.categories.create({
        name_en: dto.name_en,
        name_ar: dto.name_ar,
        icon: dto.icon ?? null,
      }),
    );
  }

  async updateCategory(id: number, changes: UpdateCategoryDto): Promise<Category> {
    const category = await this.findCategoryOrFail(id);
    Object.assign(category, changes);
    return this.categories.save(category);
  }

  async deleteCategory(id: number): Promise<void> {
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

  /** Fails fast when a sale asks for more base units than are on hand. */
  async assertStockAvailable(
    productId: number,
    baseQuantity: number,
    manager?: EntityManager,
  ): Promise<void> {
    const product = await this.findByIdOrFail(productId, manager);
    if (product.stock_quantity < baseQuantity) {
      throw new BadRequestException(
        `Insufficient stock for ${product.name_en}: ${product.stock_quantity} available, ${baseQuantity} requested`,
      );
    }
  }

  /**
   * Deducts sold base quantities after a sale has been validated. The stock check is
   * part of the UPDATE so two concurrent sales cannot oversell the last unit.
   */
  async decreaseStock(
    productId: number,
    baseQuantity: number,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager ? manager.getRepository(Product) : this.products;
    const result = await repository
      .createQueryBuilder()
      .update(Product)
      .set({ stock_quantity: () => 'stock_quantity - :quantity' })
      .where('id = :productId AND stock_quantity >= :quantity', {
        productId,
        quantity: baseQuantity,
      })
      .execute();

    if (!result.affected) {
      await this.assertStockAvailable(productId, baseQuantity, manager);
      throw new BadRequestException(`Stock for product ${productId} changed during checkout`);
    }
  }

  /** Puts base units back on the shelf when a sale is edited down or returned. */
  async increaseStock(
    productId: number,
    baseQuantity: number,
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager ? manager.getRepository(Product) : this.products;
    await repository
      .createQueryBuilder()
      .update(Product)
      .set({ stock_quantity: () => 'stock_quantity + :quantity' })
      .where('id = :productId', { productId, quantity: baseQuantity })
      .execute();
  }

  private async findCategoryOrFail(id: number): Promise<Category> {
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
    categoryId?: number,
  ): Error {
    if (isDuplicateEntry(error)) {
      return new ConflictException(
        `A product or unit with barcode ${barcode ?? ''} or SKU ${sku ?? ''} already exists`.trim(),
      );
    }
    if (isMissingReference(error)) {
      return new BadRequestException(`Category ${categoryId ?? ''} was not found`.trim());
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
