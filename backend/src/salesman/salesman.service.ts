import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { Repository } from 'typeorm';
import { BranchService } from '../branch/branch.service.js';
import { CompanyService } from '../company/company.service.js';
import { isDuplicateEntry, isForeignKeyViolation } from '../common/typeorm-errors.js';
import type { CreateSalesmanDto, UpdateSalesmanDto } from './dto/salesman.dto.js';
import { Salesman } from './salesman.entity.js';

@Injectable()
export class SalesmanService {
  constructor(
    @InjectRepository(Salesman)
    private readonly salesmen: Repository<Salesman>,
    private readonly companyService: CompanyService,
    private readonly branchService: BranchService,
  ) {}

  findAll(filter: { company_id?: string; branch_id?: string } = {}): Promise<Salesman[]> {
    return this.salesmen.find({
      where: {
        ...(filter.company_id ? { company_id: filter.company_id } : {}),
        ...(filter.branch_id ? { branch_id: filter.branch_id } : {}),
      },
      order: { name: 'ASC' },
    });
  }

  async findOneOrFail(id: string): Promise<Salesman> {
    const salesman = await this.salesmen.findOneBy({ id });
    if (!salesman) {
      throw new NotFoundException(`Salesman ${id} was not found`);
    }
    return salesman;
  }

  async create(dto: CreateSalesmanDto): Promise<Salesman> {
    await this.assertBranchBelongsToCompany(dto.company_id, dto.branch_id);

    try {
      return await this.salesmen.save(
        this.salesmen.create({ id: `sm-${randomUUID()}`, ...dto }),
      );
    } catch (error) {
      throw this.translateWriteError(error, dto);
    }
  }

  async update(id: string, changes: UpdateSalesmanDto): Promise<Salesman> {
    if (Object.keys(changes).length === 0) {
      return this.findOneOrFail(id);
    }

    // Partial updates: validate the resulting company/branch pair, not just the changed half.
    const current = await this.findOneOrFail(id);
    const companyId = changes.company_id ?? current.company_id;
    const branchId = changes.branch_id ?? current.branch_id;
    if (changes.company_id || changes.branch_id) {
      await this.assertBranchBelongsToCompany(companyId, branchId);
    }

    try {
      const result = await this.salesmen.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Salesman ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw this.translateWriteError(error, changes);
    }

    return this.findOneOrFail(id);
  }

  async remove(id: string): Promise<void> {
    try {
      const result = await this.salesmen.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Salesman ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(`Salesman ${id} is still referenced by other records`);
      }
      throw error;
    }
  }

  private async assertBranchBelongsToCompany(
    companyId: string,
    branchId: string,
  ): Promise<void> {
    await this.companyService.findOneOrFail(companyId);
    const branch = await this.branchService.findOneOrFail(branchId);
    if (branch.company_id !== companyId) {
      throw new BadRequestException(
        `Branch ${branchId} does not belong to company ${companyId}`,
      );
    }
  }

  private translateWriteError(error: unknown, fields: UpdateSalesmanDto): Error {
    if (isDuplicateEntry(error)) {
      return new ConflictException(
        `Salesman code ${fields.code ?? ''} already exists for this company`.trim(),
      );
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
