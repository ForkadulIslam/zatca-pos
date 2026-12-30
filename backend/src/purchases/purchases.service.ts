import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository, type EntityManager } from 'typeorm';
import { CatalogService } from '../catalog/catalog.service.js';
import { ProductUnitEntity } from '../catalog/product-unit.entity.js';
import { Product } from '../catalog/product.entity.js';
import { fromCents, toCents } from '../common/money.js';
import { SupplierService } from '../supplier/supplier.service.js';
import type { CreatePurchaseDto } from './dto/create-purchase.dto.js';
import type { CreatePurchaseReturnDto } from './dto/create-purchase-return.dto.js';
import type { UpdatePurchaseDto } from './dto/update-purchase.dto.js';
import { PurchaseDetailEntity } from './purchase-detail.entity.js';
import { PurchaseReturnDetailEntity } from './purchase-return-detail.entity.js';
import { PurchaseReturnEntity } from './purchase-return.entity.js';
import { PurchaseEntity } from './purchase.entity.js';
import { SupplierBalance } from '../supplier-balance/supplier-balance.entity.js';
import { Salesman } from '../salesman/salesman.entity.js';
import type { SupplierBalanceTransactionType } from '../supplier-balance/supplier-balance.entity.js';
import type {
  Purchase,
  PurchaseLine,
  PurchaseReturn,
  PurchaseReturnLine,
  ReturnablePurchase,
} from './purchase.types.js';

const round3 = (value: number): number => Math.round(value * 1000) / 1000;
const round4 = (value: number): number => Math.round(value * 10000) / 10000;
const toMilli = (value: number): number => Math.round(value * 1000);
const fromMilli = (milli: number): number => Math.round(milli) / 1000;

/** One line priced and converted to base units, ready to be written. */
interface PreparedLine {
  row: Omit<PurchaseDetailEntity, 'id' | 'purchase_id'>;
  productId: number;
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

/** A purchase line priced and checked for purchase update. */
interface PreparedPurchase {
  prepared: PreparedLine[];
  incoming: Map<number, IncomingCost>;
  products: Map<number, Product>;
  subtotalCents: number;
  taxCents: number;
  discountCents: number;
}

/** Totals already returned for one purchase line. */
interface PriorReturns {
  baseMilliByDetail: Map<number, number>;
  netCentsByDetail: Map<number, number>;
  taxCentsByDetail: Map<number, number>;
  discountCentsByDetail: Map<number, number>;
  grossCentsByDetail: Map<number, number>;
}

@Injectable()
export class PurchasesService {
  constructor(
    @InjectRepository(PurchaseEntity)
    private readonly purchases: Repository<PurchaseEntity>,
    @InjectRepository(PurchaseDetailEntity)
    private readonly details: Repository<PurchaseDetailEntity>,
    @InjectRepository(PurchaseReturnEntity)
    private readonly purchaseReturns: Repository<PurchaseReturnEntity>,
    @InjectRepository(PurchaseReturnDetailEntity)
    private readonly returnDetails: Repository<PurchaseReturnDetailEntity>,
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

  /** All purchase returns, newest first. */
  async findAllReturns(): Promise<PurchaseReturn[]> {
    const headers = await this.purchaseReturns.find({ order: { created_at: 'DESC' } });
    return this.hydrateReturns(headers);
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
        const salesmanRepo = manager.getRepository(Salesman);

        let salesmanId: number | null = dto.salesman_id ?? null;
        let branchId: number | null = null;
        if (salesmanId) {
          const salesman = await salesmanRepo.findOneBy({ id: salesmanId });
          if (!salesman) {
            throw new NotFoundException(`Salesman ${salesmanId} was not found`);
          }
          branchId = salesman.branch_id;
        }

        const {
          prepared,
          incoming,
          products,
          subtotalCents,
          taxCents,
          discountCents,
        } = await this.prepareLines(dto.items, manager);

        const header = await purchaseRepo.save(
          purchaseRepo.create({
            purchase_number: purchaseNumber,
            supplier_id: supplier.id,
            branch_id: branchId,
            salesman_id: salesmanId,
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

        // Supplier balance ledger: record how this purchase affects the supplier.
        const sbGrandTotal = fromCents(subtotalCents + taxCents);
        const sbCommon = {
          branch_id: branchId,
          salesman_id: salesmanId,
          supplier_id: supplier.id,
          transaction_type: (dto.paid_status === 'Paid'
            ? 'Cash Purchase'
            : 'Credit Purchase') as SupplierBalanceTransactionType,
          transaction_number: purchaseNumber,
          transaction_date: createdAt.toISOString().slice(0, 10),
          remarks: dto.notes?.trim() || null,
        };
        const sbRepo = manager.getRepository(SupplierBalance);
        if (dto.paid_status === 'Paid') {
          await sbRepo.insert({ ...sbCommon, debit: 0, credit: sbGrandTotal });
          await sbRepo.insert({ ...sbCommon, debit: sbGrandTotal, credit: 0 });
        } else {
          await sbRepo.insert({ ...sbCommon, debit: 0, credit: sbGrandTotal });
        }

        return header.id;
      },
    );

    return this.findOne(purchaseId);
  }

  /**
   * Edits a purchase. Stock is moved by the difference between the old and
   * new base quantities. A purchase that already has returns cannot be edited.
   */
  async update(id: number, dto: UpdatePurchaseDto): Promise<Purchase> {
    const supplier = await this.supplierService.findOneOrFail(dto.supplier_id);

    await this.dataSource.transaction(async (manager) => {
      const purchaseRepo = manager.getRepository(PurchaseEntity);
      const detailRepo = manager.getRepository(PurchaseDetailEntity);
      const productRepo = manager.getRepository(Product);
      const productUnitRepo = manager.getRepository(ProductUnitEntity);
      const salesmanRepo = manager.getRepository(Salesman);

      let updateSalesmanId: number | null = dto.salesman_id ?? null;
      let updateBranchId: number | null = null;
      if (updateSalesmanId) {
        const salesman = await salesmanRepo.findOneBy({ id: updateSalesmanId });
        if (!salesman) {
          throw new NotFoundException(`Salesman ${updateSalesmanId} was not found`);
        }
        updateBranchId = salesman.branch_id;
      }

      const header = await purchaseRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!header) {
        throw new NotFoundException(`Purchase ${id} was not found`);
      }

      if (header.zatca_status === 'VERIFIED') {
        throw new BadRequestException('A ZATCA verified purchase cannot be edited');
      }
      const hasReturns = await manager.getRepository(PurchaseReturnEntity).exists({
        where: { purchase_id: id },
      });
      if (hasReturns) {
        throw new BadRequestException('A purchase with returns cannot be edited');
      }

      const previous = await detailRepo.find({ where: { purchase_id: id } });
      const oldBaseByProduct = new Map<number, number>();
      for (const line of previous) {
        const baseQty =
          line.base_quantity > 0
            ? line.base_quantity
            : line.quantity * (line.conversion_factor || 1);
        oldBaseByProduct.set(
          line.product_id,
          (oldBaseByProduct.get(line.product_id) ?? 0) + baseQty,
        );
      }

      const {
        prepared,
        incoming,
        products,
        subtotalCents,
        taxCents,
        discountCents,
      } = await this.prepareLines(dto.items, manager);

      const newBaseByProduct = new Map<number, number>();
      for (const line of prepared) {
        newBaseByProduct.set(
          line.productId,
          (newBaseByProduct.get(line.productId) ?? 0) + line.baseQuantity,
        );
      }

      const touchedProducts = new Set([
        ...oldBaseByProduct.keys(),
        ...newBaseByProduct.keys(),
      ]);
      for (const productId of touchedProducts) {
        const delta =
          (newBaseByProduct.get(productId) ?? 0) - (oldBaseByProduct.get(productId) ?? 0);
        if (delta > 0) {
          await this.catalogService.increaseStock(productId, round3(delta), manager);
        } else if (delta < 0) {
          await this.catalogService.decreaseStock(productId, round3(-delta), manager);
        }
      }

      // Added stock refreshes the weighted-average cost; reduced stock keeps
      // the current cost, because earlier stock may already be sold.
      for (const [productId, cost] of incoming) {
        const product = products.get(productId);
        if (!product) continue;
        const oldBase = oldBaseByProduct.get(productId) ?? 0;
        const newBase = newBaseByProduct.get(productId) ?? 0;
        const delta = newBase - oldBase;
        if (delta <= 0 || newBase <= 0) continue;

        const addedNetCents = Math.round((cost.netCents * delta) / newBase);
        const totalBase = round3(product.stock_quantity + delta);
        const averageCents =
          totalBase > 0
            ? Math.round(
                (product.stock_quantity * toCents(product.cost_price) + addedNetCents) / totalBase,
              )
            : 0;

        await productRepo.update({ id: productId }, { cost_price: fromCents(averageCents) });
        if (product.base_unit_id) {
          await productUnitRepo.update(
            { product_id: productId, unit_id: product.base_unit_id },
            { cost_price: fromCents(averageCents) },
          );
        }
      }

      Object.assign(header, {
        supplier_id: supplier.id,
        branch_id: updateBranchId,
        salesman_id: updateSalesmanId,
        supplier_code: supplier.supplier_code,
        supplier_name: supplier.name,
        supplier_vat_number: supplier.vat_number,
        supplier_invoice_no: dto.supplier_invoice_no?.trim() || null,
        paid_status: dto.paid_status,
        payment_method: dto.payment_method,
        notes: dto.notes?.trim() || null,
        subtotal: fromCents(subtotalCents),
        tax_amount: fromCents(taxCents),
        discount_amount: fromCents(discountCents),
        grand_total: fromCents(subtotalCents + taxCents),
      });
      await purchaseRepo.save(header);

      await detailRepo.delete({ purchase_id: id });
      await detailRepo.insert(
        prepared.map((line) => ({
          ...line.row,
          purchase_id: id,
        })),
      );
    });

    return this.findOne(id);
  }

  /** Lines of one purchase that can still be sent back to the supplier. */
  async getReturnablePurchase(id: number): Promise<ReturnablePurchase> {
    const purchase = await this.findOne(id);
    const prior = await this.sumPriorReturns(id);
    const productIds = [...new Set(purchase.items.map((line) => line.product_id))];
    const productRows =
      productIds.length > 0
        ? await this.dataSource.getRepository(Product).find({
            where: { id: In(productIds) },
            relations: { units: { unit: true } },
          })
        : [];
    const productById = new Map(productRows.map((product) => [product.id, product]));

    const lines = purchase.items.map((line) => {
      const factor = line.conversion_factor > 0 ? line.conversion_factor : 1;
      const purchasedBaseMilli =
        line.base_quantity > 0
          ? toMilli(line.base_quantity)
          : Math.round(toMilli(line.quantity) * factor);
      const returnedBaseMilli = prior.baseMilliByDetail.get(line.id) ?? 0;
      const remainingBaseMilli = Math.max(0, purchasedBaseMilli - returnedBaseMilli);
      const product = productById.get(line.product_id);
      const matchedUnit = product?.units?.find((unit) => unit.unit_id === line.unit_id);

      return {
        original_detail_id: line.id,
        line_number: line.line_number,
        product_id: line.product_id,
        product_name_en: line.product_name_en,
        product_name_ar: line.product_name_ar,
        barcode: line.barcode,
        sku: line.sku,
        unit_id: line.unit_id,
        unit: line.unit,
        conversion_factor: factor,
        allow_fraction: matchedUnit?.unit?.allow_fraction ?? false,
        purchased_quantity: line.quantity,
        already_returned: fromMilli(Math.round(returnedBaseMilli / factor)),
        remaining_quantity: fromMilli(Math.round(remainingBaseMilli / factor)),
        base_remaining_quantity: fromMilli(remainingBaseMilli),
        unit_cost: line.unit_cost,
        vat_rate: line.vat_rate,
        discount_amount: line.discount_amount,
        net_amount: line.net_amount,
        tax_amount: line.tax_amount,
        line_total: line.line_total,
        already_refunded_net: fromCents(prior.netCentsByDetail.get(line.id) ?? 0),
        already_refunded_tax: fromCents(prior.taxCentsByDetail.get(line.id) ?? 0),
        already_refunded_gross: fromCents(prior.grossCentsByDetail.get(line.id) ?? 0),
      };
    });

    return {
      purchase,
      lines,
      has_returns: prior.baseMilliByDetail.size > 0,
    };
  }

  /**
   * Sends goods back to the supplier. Removes the returned base quantity from
   * stock and writes one return document. The full remaining line settles the
   * exact remaining cents, so rounding never drifts.
   */
  async createReturn(dto: CreatePurchaseReturnDto): Promise<PurchaseReturn> {
    const requestedByDetail = new Map<number, number>();
    for (const item of dto.items) {
      requestedByDetail.set(
        item.original_detail_id,
        (requestedByDetail.get(item.original_detail_id) ?? 0) + toMilli(item.return_quantity),
      );
    }
    const createdAt = new Date();

    const returnId = await this.runLockedTransaction(
      this.purchaseReturnNumberLockName(createdAt),
      async (manager) => {
        const returnNumber = await this.nextPurchaseReturnNumber(manager, createdAt);
        const purchaseRepo = manager.getRepository(PurchaseEntity);
        const returnRepo = manager.getRepository(PurchaseReturnEntity);
        const returnDetailRepo = manager.getRepository(PurchaseReturnDetailEntity);

        const original = await purchaseRepo.findOne({
          where: { id: dto.original_purchase_id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!original) {
          throw new NotFoundException(`Purchase ${dto.original_purchase_id} was not found`);
        }
        const originalLines = await manager.getRepository(PurchaseDetailEntity).find({
          where: { purchase_id: original.id },
          order: { line_number: 'ASC' },
        });
        const lineById = new Map(originalLines.map((line) => [line.id, line]));
        const prior = await this.sumPriorReturns(original.id, manager);

        let subtotalCents = 0;
        let taxCents = 0;
        let discountCents = 0;
        let grandCents = 0;

        const stockToRemove = new Map<number, number>();
        const preparedRows: Array<Omit<PurchaseReturnDetailEntity, 'id' | 'return_id'>> = [];
        let lineNumber = 0;

        for (const [detailId, requestedMilli] of requestedByDetail) {
          const orig = lineById.get(detailId);
          if (!orig) {
            throw new BadRequestException(
              `Purchase line ${detailId} does not belong to purchase ${original.purchase_number}`,
            );
          }

          const factor = orig.conversion_factor > 0 ? orig.conversion_factor : 1;
          const purchasedBaseMilli =
            orig.base_quantity > 0
              ? toMilli(orig.base_quantity)
              : Math.round(toMilli(orig.quantity) * factor);
          const alreadyBaseMilli = prior.baseMilliByDetail.get(detailId) ?? 0;
          const remainingBaseMilli = purchasedBaseMilli - alreadyBaseMilli;
          const returnBaseMilli = Math.round(requestedMilli * factor);

          if (returnBaseMilli <= 0 || returnBaseMilli > remainingBaseMilli) {
            throw new BadRequestException(
              `Return quantity exceeds remaining returnable quantity for ${orig.product_name_en}`,
            );
          }

          const full = returnBaseMilli === remainingBaseMilli;
          const origNetCents = toCents(orig.net_amount);
          const origTaxCents = toCents(orig.tax_amount);
          const origDiscountCents = toCents(orig.discount_amount);

          const refundNetCents = full
            ? Math.max(0, origNetCents - (prior.netCentsByDetail.get(detailId) ?? 0))
            : Math.round((origNetCents * returnBaseMilli) / purchasedBaseMilli);
          const refundTaxCents = full
            ? Math.max(0, origTaxCents - (prior.taxCentsByDetail.get(detailId) ?? 0))
            : Math.round((origTaxCents * returnBaseMilli) / purchasedBaseMilli);
          const refundDiscountCents = full
            ? Math.max(0, origDiscountCents - (prior.discountCentsByDetail.get(detailId) ?? 0))
            : Math.round((origDiscountCents * returnBaseMilli) / purchasedBaseMilli);
          const refundGrossCents = refundNetCents + refundTaxCents;

          subtotalCents += refundNetCents;
          taxCents += refundTaxCents;
          discountCents += refundDiscountCents;
          grandCents += refundGrossCents;

          const returnQty = fromMilli(requestedMilli);
          const baseReturnQty = fromMilli(returnBaseMilli);
          stockToRemove.set(
            orig.product_id,
            (stockToRemove.get(orig.product_id) ?? 0) + baseReturnQty,
          );

          preparedRows.push({
            original_detail_id: orig.id,
            line_number: ++lineNumber,
            product_id: orig.product_id,
            product_name_en: orig.product_name_en,
            product_name_ar: orig.product_name_ar,
            barcode: orig.barcode,
            sku: orig.sku,
            unit_id: orig.unit_id,
            unit: orig.unit,
            conversion_factor: factor,
            quantity: orig.quantity,
            base_quantity: orig.base_quantity > 0 ? orig.base_quantity : orig.quantity,
            unit_cost: orig.unit_cost,
            vat_rate: orig.vat_rate,
            discount_amount: fromCents(refundDiscountCents),
            net_amount: fromCents(refundNetCents),
            tax_amount: fromCents(refundTaxCents),
            line_total: fromCents(refundGrossCents),
            return_quantity: returnQty,
            base_return_quantity: baseReturnQty,
          });
        }

        // Remove the returned goods from shelf stock first. It fails when the
        // stock is already sold, and then the whole return rolls back.
        for (const [productId, quantity] of stockToRemove) {
          await this.catalogService.decreaseStock(productId, round3(quantity), manager);
        }

        const header = await returnRepo.save(
          returnRepo.create({
            return_number: returnNumber,
            purchase_id: original.id,
            purchase_number: original.purchase_number,
            supplier_id: original.supplier_id,
            supplier_code: original.supplier_code,
            supplier_name: original.supplier_name,
            supplier_vat_number: original.supplier_vat_number,
            created_at: createdAt,
            return_reason: dto.return_reason?.trim() || null,
            subtotal: fromCents(subtotalCents),
            tax_amount: fromCents(taxCents),
            discount_amount: fromCents(discountCents),
            grand_total: fromCents(grandCents),
          }),
        );

        await returnDetailRepo.insert(
          preparedRows.map((row) => ({ ...row, return_id: header.id })),
        );

        // Supplier balance ledger: record how this return affects the supplier.
        const sbGrandTotal = fromCents(grandCents);
        const isCashPurchase = original.paid_status === 'Paid';
        const sbCommon = {
          branch_id: original.branch_id,
          salesman_id: original.salesman_id,
          supplier_id: original.supplier_id,
          transaction_type: (isCashPurchase
            ? 'Cash Purchase Return'
            : 'Credit Purchase Return') as SupplierBalanceTransactionType,
          transaction_number: returnNumber,
          transaction_date: createdAt.toISOString().slice(0, 10),
          remarks: dto.return_reason?.trim() || null,
        };
        const sbRepo = manager.getRepository(SupplierBalance);
        if (isCashPurchase) {
          await sbRepo.insert({ ...sbCommon, debit: sbGrandTotal, credit: 0 });
          await sbRepo.insert({ ...sbCommon, debit: 0, credit: sbGrandTotal });
        } else {
          await sbRepo.insert({ ...sbCommon, debit: sbGrandTotal, credit: 0 });
        }

        return header.id;
      },
    );

    return this.findReturnById(returnId);
  }

  /** Prices and validates purchase lines inside a transaction manager. */
  private async prepareLines(
    items: CreatePurchaseDto['items'],
    manager: EntityManager,
  ): Promise<PreparedPurchase> {
    const prepared: PreparedLine[] = [];
    const incoming = new Map<number, IncomingCost>();
    const products = new Map<number, Product>();

    let lineNumber = 0;
    let subtotalCents = 0;
    let taxCents = 0;
    let discountCents = 0;

    for (const item of items) {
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
        productId: product.id,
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

    return { prepared, incoming, products, subtotalCents, taxCents, discountCents };
  }

  /** Totals already returned for each line of one purchase. */
  private async sumPriorReturns(
    purchaseId: number,
    manager = this.dataSource.manager,
  ): Promise<PriorReturns> {
    const priorRows = await manager
      .getRepository(PurchaseReturnDetailEntity)
      .createQueryBuilder('ret')
      .innerJoin('ret.purchaseReturn', 'pr')
      .where('pr.purchase_id = :purchaseId', { purchaseId })
      .getMany();

    const baseMilliByDetail = new Map<number, number>();
    const netCentsByDetail = new Map<number, number>();
    const taxCentsByDetail = new Map<number, number>();
    const discountCentsByDetail = new Map<number, number>();
    const grossCentsByDetail = new Map<number, number>();

    for (const row of priorRows) {
      const factor = row.conversion_factor > 0 ? row.conversion_factor : 1;
      const baseMilli =
        row.base_return_quantity > 0
          ? toMilli(row.base_return_quantity)
          : Math.round(toMilli(row.return_quantity) * factor);
      baseMilliByDetail.set(
        row.original_detail_id,
        (baseMilliByDetail.get(row.original_detail_id) ?? 0) + baseMilli,
      );
      netCentsByDetail.set(
        row.original_detail_id,
        (netCentsByDetail.get(row.original_detail_id) ?? 0) + toCents(row.net_amount),
      );
      taxCentsByDetail.set(
        row.original_detail_id,
        (taxCentsByDetail.get(row.original_detail_id) ?? 0) + toCents(row.tax_amount),
      );
      discountCentsByDetail.set(
        row.original_detail_id,
        (discountCentsByDetail.get(row.original_detail_id) ?? 0) + toCents(row.discount_amount),
      );
      grossCentsByDetail.set(
        row.original_detail_id,
        (grossCentsByDetail.get(row.original_detail_id) ?? 0) + toCents(row.line_total),
      );
    }

    return {
      baseMilliByDetail,
      netCentsByDetail,
      taxCentsByDetail,
      discountCentsByDetail,
      grossCentsByDetail,
    };
  }

  private async findReturnById(id: number): Promise<PurchaseReturn> {
    const header = await this.purchaseReturns.findOneBy({ id });
    if (!header) {
      throw new NotFoundException(`Purchase return ${id} was not found`);
    }
    const [result] = await this.hydrateReturns([header]);
    return result;
  }

  private async hydrateReturns(headers: PurchaseReturnEntity[]): Promise<PurchaseReturn[]> {
    if (headers.length === 0) return [];
    const lines = await this.returnDetails.find({
      where: { return_id: In(headers.map((header) => header.id)) },
      order: { line_number: 'ASC' },
    });

    const byReturn = new Map<number, PurchaseReturnDetailEntity[]>();
    for (const line of lines) {
      const list = byReturn.get(line.return_id) ?? [];
      list.push(line);
      byReturn.set(line.return_id, list);
    }

    return headers.map((header) => this.toPurchaseReturn(header, byReturn.get(header.id) ?? []));
  }

  private toPurchaseReturn(
    header: PurchaseReturnEntity,
    lines: PurchaseReturnDetailEntity[],
  ): PurchaseReturn {
    return {
      id: header.id,
      return_number: header.return_number,
      purchase_id: header.purchase_id,
      purchase_number: header.purchase_number,
      supplier_id: header.supplier_id,
      supplier_code: header.supplier_code,
      supplier_name: header.supplier_name,
      supplier_vat_number: header.supplier_vat_number,
      created_at: header.created_at.toISOString(),
      return_reason: header.return_reason,
      subtotal: header.subtotal,
      tax_amount: header.tax_amount,
      discount_amount: header.discount_amount,
      grand_total: header.grand_total,
      items: lines.map((line) => this.toPurchaseReturnLine(line)),
      zatca_status: header.zatca_status,
      zatca_verified_at: header.zatca_verified_at
        ? header.zatca_verified_at.toISOString()
        : null,
      zatca_invoice_hash: header.zatca_invoice_hash,
      zatca_message: header.zatca_message,
    };
  }

  private toPurchaseReturnLine(line: PurchaseReturnDetailEntity): PurchaseReturnLine {
    return {
      id: line.id,
      line_number: line.line_number,
      original_detail_id: line.original_detail_id,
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
      vat_rate: line.vat_rate,
      discount_amount: line.discount_amount,
      net_amount: line.net_amount,
      tax_amount: line.tax_amount,
      line_total: line.line_total,
      return_quantity: line.return_quantity,
      base_return_quantity: line.base_return_quantity,
    };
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

    const returnHeaders = await this.purchaseReturns.find({
      where: { purchase_id: In(headers.map((header) => header.id)) },
      select: { purchase_id: true },
    });
    const returnedIds = new Set(returnHeaders.map((ret) => ret.purchase_id));

    return headers.map((header) =>
      this.toPurchase(header, byPurchase.get(header.id) ?? [], returnedIds.has(header.id)),
    );
  }

  private toPurchase(
    header: PurchaseEntity,
    lines: PurchaseDetailEntity[],
    hasReturns = false,
  ): Purchase {
    return {
      id: header.id,
      purchase_number: header.purchase_number,
      supplier_id: header.supplier_id,
      branch_id: header.branch_id,
      salesman_id: header.salesman_id,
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
      has_returns: hasReturns,
      zatca_status: header.zatca_status,
      zatca_verified_at: header.zatca_verified_at
        ? header.zatca_verified_at.toISOString()
        : null,
      zatca_invoice_hash: header.zatca_invoice_hash,
      zatca_message: header.zatca_message,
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

  private dayStamp(date: Date): string {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('');
  }

  private purchaseNumberLockName(date: Date): string {
    return `purchase-number:${this.dayStamp(date)}`;
  }

  private purchaseReturnNumberLockName(date: Date): string {
    return `purchase-return-number:${this.dayStamp(date)}`;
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
    const prefix = `PUR-${this.dayStamp(date)}-`;

    const last = await manager
      .getRepository(PurchaseEntity)
      .createQueryBuilder('purchase')
      .where('purchase.purchase_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('purchase.purchase_number', 'DESC')
      .getOne();

    const lastSequence = last ? Number(last.purchase_number.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }

  /** Reads the next return number inside the locking transaction's manager. */
  private async nextPurchaseReturnNumber(
    manager: EntityManager,
    date: Date,
  ): Promise<string> {
    const prefix = `PRET-${this.dayStamp(date)}-`;

    const last = await manager
      .getRepository(PurchaseReturnEntity)
      .createQueryBuilder('ret')
      .where('ret.return_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('ret.return_number', 'DESC')
      .getOne();

    const lastSequence = last ? Number(last.return_number.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }
}
