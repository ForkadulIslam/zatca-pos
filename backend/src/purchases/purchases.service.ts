import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository, type EntityManager } from 'typeorm';
import { CatalogService } from '../catalog/catalog.service.js';
import { ProductUnitEntity } from '../catalog/product-unit.entity.js';
import { Product } from '../catalog/product.entity.js';
import { fromCents, toCents } from '../common/money.js';
import { SupplierService } from '../supplier/supplier.service.js';
import type { CreatePurchaseDto } from './dto/create-purchase.dto.js';
import { PurchaseDetailEntity } from './purchase-detail.entity.js';
import { PurchaseEntity } from './purchase.entity.js';
import type { Purchase, PurchaseLine } from './purchase.types.js';

const round3 = (value: number): number => Math.round(value * 1000) / 1000;
const round4 = (value: number): number => Math.round(value * 10000) / 10000;

/** One line priced and converted to base units, ready to be written. */
interface PreparedLine {
  row: Omit<PurchaseDetailEntity, 'id' | 'purchase_id'>;
  baseQuantity: number;
  netCents: number;
}

/** Incoming stock and cost per product, used for the weighted-average cost. */
interface IncomingCost {
  baseQuantity: number;
  netCents: number;
  /** Per unit: quantity and net cost in cents, to weight repeated lines. */
  unitCosts: Map<number, { quantity: number; netCents: number }>;
}

@Injectable()
export class PurchasesService {
  constructor(
    @InjectRepository(PurchaseEntity)
    private readonly purchases: Repository<PurchaseEntity>,
    @InjectRepository(PurchaseDetailEntity)
    private readonly details: Repository<PurchaseDetailEntity>,
    private readonly dataSource: DataSource,
    private readonly catalogService: CatalogService,
    private readonly supplierService: SupplierService,
  ) {}

  async findAll(): Promise<Purchase[]> {
    const headers = await this.purchases.find({ order: { created_at: 'DESC' } });
    return this.hydrate(headers);
  }

  async findOne(id: number): Promise<Purchase> {
    const header = await this.purchases.findOneBy({ id });
    if (!header) {
      throw new NotFoundException(`Purchase ${id} was not found`);
    }
    const [purchase] = await this.hydrate([header]);
    return purchase;
  }

  /**
   * Receives goods: adds `quantity * conversion_factor` base units to stock and
   * refreshes the product cost to the weighted average of old stock and this
   * delivery. Nothing is written when any line is invalid.
   */
  async create(dto: CreatePurchaseDto): Promise<Purchase> {
    const supplier = await this.supplierService.findOneOrFail(dto.supplier_id);
    const createdAt = new Date();

    const purchaseId = await this.runLockedTransaction(
      this.purchaseNumberLockName(createdAt),
      async (manager) => {
      // The number is read while the day lock is held, so parallel purchases
      // can never pick the same purchase number.
      const purchaseNumber = await this.nextPurchaseNumber(manager, createdAt);
      const purchaseRepo = manager.getRepository(PurchaseEntity);
      const detailRepo = manager.getRepository(PurchaseDetailEntity);
      const productRepo = manager.getRepository(Product);
      const productUnitRepo = manager.getRepository(ProductUnitEntity);

      const prepared: PreparedLine[] = [];
      const incoming = new Map<number, IncomingCost>();
      const products = new Map<number, Product>();

      let lineNumber = 0;
      let subtotalCents = 0;
      let taxCents = 0;
      let discountCents = 0;

      for (const item of dto.items) {
        const product = await this.catalogService.findByIdOrFail(item.product_id, manager);
        products.set(product.id, product);
        const units = product.units ?? [];

        const requested = item.unit_id
          ? units.find((u) => u.unit_id === item.unit_id)
          : undefined;
        if (item.unit_id && !requested) {
          throw new BadRequestException(
            `Unit ${item.unit_id} is not configured for ${product.name_en}`,
          );
        }

        const selected =
          requested ??
          units.find((u) => u.is_default_purchase && u.can_purchase) ??
          units.find((u) => u.unit_id === product.base_unit_id) ??
          units[0];
        if (!selected) {
          throw new BadRequestException(
            `Product ${product.name_en} has no purchase unit configured`,
          );
        }
        if (!selected.can_purchase) {
          throw new BadRequestException(
            `Product ${product.name_en} cannot be purchased in unit ${selected.unit?.code ?? selected.unit_id}`,
          );
        }

        const conversionFactor =
          selected.conversion_factor > 0 ? selected.conversion_factor : 1;
        if (
          selected.unit &&
          !selected.unit.allow_fraction &&
          Math.abs(item.quantity - Math.round(item.quantity)) > 1e-6
        ) {
          throw new BadRequestException(
            `${selected.unit.code} quantities must be a whole number`,
          );
        }

        const baseQuantity = round3(item.quantity * conversionFactor);
        const unitCostCents = toCents(item.unit_cost);
        const grossCents = Math.round(unitCostCents * item.quantity);
        const lineDiscountCents = Math.min(toCents(item.discount_amount), grossCents);
        const netCents = grossCents - lineDiscountCents;
        const lineTaxCents = Math.round(netCents * product.vat_rate);

        subtotalCents += netCents;
        taxCents += lineTaxCents;
        discountCents += lineDiscountCents;

        prepared.push({
          row: {
            line_number: ++lineNumber,
            product_id: product.id,
            product_name_en: product.name_en,
            product_name_ar: product.name_ar,
            barcode: product.barcode,
            sku: product.sku,
            unit_id: selected.unit_id,
            unit: selected.unit?.code ?? product.unit,
            conversion_factor: conversionFactor,
            quantity: item.quantity,
            base_quantity: baseQuantity,
            unit_cost: item.unit_cost,
            base_unit_cost: round4(item.unit_cost / conversionFactor),
            vat_rate: product.vat_rate,
            discount_amount: fromCents(lineDiscountCents),
            net_amount: fromCents(netCents),
            tax_amount: fromCents(lineTaxCents),
            line_total: fromCents(netCents + lineTaxCents),
          },
          baseQuantity,
          netCents,
        });

        const cost = incoming.get(product.id) ?? {
          baseQuantity: 0,
          netCents: 0,
          unitCosts: new Map<number, { quantity: number; netCents: number }>(),
        };
        cost.baseQuantity += baseQuantity;
        cost.netCents += netCents;
        // Base-unit purchases never overwrite the weighted-average base cost.
        if (selected.unit_id !== product.base_unit_id) {
          const unitEntry = cost.unitCosts.get(selected.unit_id) ?? { quantity: 0, netCents: 0 };
          unitEntry.quantity += item.quantity;
          unitEntry.netCents += netCents;
          cost.unitCosts.set(selected.unit_id, unitEntry);
        }
        incoming.set(product.id, cost);
      }

      const header = await purchaseRepo.save(
        purchaseRepo.create({
          purchase_number: purchaseNumber,
          supplier_id: supplier.id,
          supplier_code: supplier.supplier_code,
          supplier_name: supplier.name,
          supplier_vat_number: supplier.vat_number,
          supplier_invoice_no: dto.supplier_invoice_no?.trim() || null,
          created_at: createdAt,
          paid_status: dto.paid_status,
          payment_method: dto.payment_method,
          notes: dto.notes?.trim() || null,
          subtotal: fromCents(subtotalCents),
          tax_amount: fromCents(taxCents),
          discount_amount: fromCents(discountCents),
          grand_total: fromCents(subtotalCents + taxCents),
        }),
      );

      await detailRepo.insert(
        prepared.map((line) => ({
          ...line.row,
          purchase_id: header.id,
        })),
      );

      // Stock first, then cost, so the average uses the stock before delivery.
      for (const [productId, cost] of incoming) {
        const product = products.get(productId);
        if (!product) continue;

        const stockBefore = product.stock_quantity;
        await this.catalogService.increaseStock(productId, cost.baseQuantity, manager);

        const totalBase = round3(stockBefore + cost.baseQuantity);
        const averageCents =
          totalBase > 0
            ? Math.round(
                (stockBefore * toCents(product.cost_price) + cost.netCents) / totalBase,
              )
            : 0;

        await productRepo.update({ id: productId }, { cost_price: fromCents(averageCents) });
        if (product.base_unit_id) {
          await productUnitRepo.update(
            { product_id: productId, unit_id: product.base_unit_id },
            { cost_price: fromCents(averageCents) },
          );
        }
        for (const [unitId, entry] of cost.unitCosts) {
          if (entry.quantity <= 0) continue;
          const unitCost = fromCents(Math.round(entry.netCents / entry.quantity));
          await productUnitRepo.update(
            { product_id: productId, unit_id: unitId },
            { cost_price: unitCost },
          );
        }
      }

      return header.id;
      },
    );

    return this.findOne(purchaseId);
  }

  private async hydrate(headers: PurchaseEntity[]): Promise<Purchase[]> {
    if (headers.length === 0) return [];
    const lines = await this.details.find({
      where: { purchase_id: In(headers.map((header) => header.id)) },
      order: { line_number: 'ASC' },
    });

    const byPurchase = new Map<number, PurchaseDetailEntity[]>();
    for (const line of lines) {
      const list = byPurchase.get(line.purchase_id) ?? [];
      list.push(line);
      byPurchase.set(line.purchase_id, list);
    }

    return headers.map((header) =>
      this.toPurchase(header, byPurchase.get(header.id) ?? []),
    );
  }

  private toPurchase(
    header: PurchaseEntity,
    lines: PurchaseDetailEntity[],
  ): Purchase {
    return {
      id: header.id,
      purchase_number: header.purchase_number,
      supplier_id: header.supplier_id,
      supplier_code: header.supplier_code,
      supplier_name: header.supplier_name,
      supplier_vat_number: header.supplier_vat_number,
      supplier_invoice_no: header.supplier_invoice_no,
      created_at: header.created_at.toISOString(),
      paid_status: header.paid_status,
      payment_method: header.payment_method,
      notes: header.notes,
      subtotal: header.subtotal,
      tax_amount: header.tax_amount,
      discount_amount: header.discount_amount,
      grand_total: header.grand_total,
      items: lines.map((line) => this.toLine(line)),
    };
  }

  private toLine(line: PurchaseDetailEntity): PurchaseLine {
    return {
      id: line.id,
      line_number: line.line_number,
      product_id: line.product_id,
      product_name_en: line.product_name_en,
      product_name_ar: line.product_name_ar,
      barcode: line.barcode,
      sku: line.sku,
      unit_id: line.unit_id,
      unit: line.unit,
      conversion_factor: line.conversion_factor,
      quantity: line.quantity,
      base_quantity: line.base_quantity,
      unit_cost: line.unit_cost,
      base_unit_cost: line.base_unit_cost,
      vat_rate: line.vat_rate,
      discount_amount: line.discount_amount,
      net_amount: line.net_amount,
      tax_amount: line.tax_amount,
      line_total: line.line_total,
    };
  }

  private purchaseNumberLockName(date: Date): string {
    const day = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('');
    return `purchase-number:${day}`;
  }

  /**
   * Runs a transaction while holding a MySQL named lock on the same connection.
   * The lock is released only after commit, so the next request sees the new
   * number when it reads the sequence.
   */
  private async runLockedTransaction<T>(
    lockName: string,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    let locked = false;
    try {
      const rows = await queryRunner.query('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
      if (Number(rows?.[0]?.acquired) !== 1) {
        throw new Error('Could not lock the document number sequence');
      }
      locked = true;
      const result = await work(queryRunner.manager);
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw error;
    } finally {
      if (locked) {
        try {
          await queryRunner.query('SELECT RELEASE_LOCK(?)', [lockName]);
        } catch {
          // The connection is about to be released; MySQL frees the lock with it.
        }
      }
      await queryRunner.release();
    }
  }

  /** Reads the next purchase number inside the locking transaction's manager. */
  private async nextPurchaseNumber(
    manager: EntityManager,
    date: Date,
  ): Promise<string> {
    const day = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('');
    const prefix = `PUR-${day}-`;

    const last = await manager
      .getRepository(PurchaseEntity)
      .createQueryBuilder('purchase')
      .where('purchase.purchase_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('purchase.purchase_number', 'DESC')
      .getOne();

    const lastSequence = last ? Number(last.purchase_number.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }
}
