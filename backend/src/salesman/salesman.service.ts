import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { BranchService } from '../branch/branch.service.js';
import { CompanyService } from '../company/company.service.js';
import { hashPassword } from '../common/password.js';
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

  findAll(filter: { company_id?: number; branch_id?: number } = {}): Promise<Salesman[]> {
    return this.salesmen.find({
      where: {
        ...(filter.company_id ? { company_id: filter.company_id } : {}),
        ...(filter.branch_id ? { branch_id: filter.branch_id } : {}),
      },
      order: { name: 'ASC' },
    });
  }

  async findOneOrFail(id: number): Promise<Salesman> {
    const salesman = await this.salesmen.findOneBy({ id });
    if (!salesman) {
      throw new NotFoundException(`Salesman ${id} was not found`);
    }
    return salesman;
  }

  async create(dto: CreateSalesmanDto): Promise<Salesman> {
    await this.assertBranchBelongsToCompany(dto.company_id, dto.branch_id);

    try {
      const created = await this.salesmen.save(
        this.salesmen.create({
          ...dto,
          // The DTO defaults `password` to `DEFAULT_SALESMAN_PASSWORD`.
          password: hashPassword(dto.password),
        }),
      );
      // Re-read so the password hash never lands in an API response.
      return this.findOneOrFail(created.id);
    } catch (error) {
      throw this.translateWriteError(error, dto);
    }
  }

  async update(id: number, changes: UpdateSalesmanDto): Promise<Salesman> {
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

    const updates: UpdateSalesmanDto = changes.password
      ? { ...changes, password: hashPassword(changes.password) }
      : changes;

    try {
      const result = await this.salesmen.update({ id }, updates);
      if (!result.affected) {
        throw new NotFoundException(`Salesman ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw this.translateWriteError(error, updates);
    }

    return this.findOneOrFail(id);
  }

  async remove(id: number): Promise<void> {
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
    companyId: number,
    branchId: number,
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
