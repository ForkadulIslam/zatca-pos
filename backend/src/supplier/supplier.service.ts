import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { isDuplicateEntry } from '../common/typeorm-errors.js';
import { Supplier } from './supplier.entity.js';
import type { CreateSupplierDto, UpdateSupplierDto } from './dto/supplier.dto.js';

@Injectable()
export class SupplierService {
  constructor(
    @InjectRepository(Supplier)
    private readonly suppliers: Repository<Supplier>,
  ) {}

  findAll(): Promise<Supplier[]> {
    return this.suppliers.find({ order: { name: 'ASC' } });
  }

  async findOneOrFail(id: number): Promise<Supplier> {
    const supplier = await this.suppliers.findOneBy({ id });
    if (!supplier) {
      throw new NotFoundException(`Supplier ${id} was not found`);
    }
    return supplier;
  }

  async create(dto: CreateSupplierDto): Promise<Supplier> {
    await this.assertUnique(dto);

    try {
      return await this.suppliers.save(
        this.suppliers.create({
          ...dto,
          phone: dto.phone ?? null,
          email: dto.email ?? null,
        }),
      );
    } catch (error) {
      throw this.translateWriteError(error);
    }
  }

  async update(id: number, changes: UpdateSupplierDto): Promise<Supplier> {
    if (Object.keys(changes).length === 0) {
      return this.findOneOrFail(id);
    }

    await this.findOneOrFail(id);
    await this.assertUnique(changes, id);

    try {
      await this.suppliers.update({ id }, changes);
    } catch (error) {
      throw this.translateWriteError(error);
    }

    return this.findOneOrFail(id);
  }

  async remove(id: number): Promise<void> {
    const result = await this.suppliers.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Supplier ${id} was not found`);
    }
  }

  /** Both `supplier_code` and `vat_number` are unique; report which one clashed. */
  private async assertUnique(
    input: Partial<CreateSupplierDto>,
    excludeId?: number,
  ): Promise<void> {
    if (input.supplier_code) {
      const clash = await this.suppliers.findOneBy({ supplier_code: input.supplier_code });
      if (clash && clash.id !== excludeId) {
        throw new ConflictException('Supplier with this supplier code already exists');
      }
    }

    if (input.vat_number) {
      const clash = await this.suppliers.findOneBy({ vat_number: input.vat_number });
      if (clash && clash.id !== excludeId) {
        throw new ConflictException('Supplier with this VAT number already exists');
      }
    }
  }

  private translateWriteError(error: unknown): Error {
    if (isDuplicateEntry(error)) {
      return new ConflictException(
        'Supplier with this supplier code or VAT number already exists',
      );
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
