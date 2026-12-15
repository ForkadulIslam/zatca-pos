import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import type { Company } from '../company/company.entity.js';
import { CompanyService } from '../company/company.service.js';
import { isDuplicateEntry } from '../common/typeorm-errors.js';
import { Branch } from './branch.entity.js';
import type { CreateBranchDto, UpdateBranchDto } from './dto/branch.dto.js';

@Injectable()
export class BranchService {
  constructor(
    @InjectRepository(Branch)
    private readonly branches: Repository<Branch>,
    private readonly companyService: CompanyService,
  ) {}

  findAll(companyId?: number): Promise<Branch[]> {
    return this.branches.find({
      where: companyId ? { company_id: companyId } : {},
      order: { name: 'ASC' },
    });
  }

  async findOneOrFail(id: number): Promise<Branch> {
    const branch = await this.branches.findOneBy({ id });
    if (!branch) {
      throw new NotFoundException(`Branch ${id} was not found`);
    }
    return branch;
  }

  /** Branch with its company loaded, for receipts and invoice snapshots. */
  async findOneWithCompanyOrFail(id: number): Promise<Branch & { company: Company }> {
    const branch = await this.branches.findOne({
      where: { id },
      relations: { company: true },
    });
    if (!branch || !branch.company) {
      throw new NotFoundException(`Branch ${id} was not found`);
    }
    return branch as Branch & { company: Company };
  }

  /** Branches with their company loaded, in one query. */
  findWithCompanyByIds(ids: number[]): Promise<Array<Branch & { company: Company }>> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.branches.find({
      where: { id: In(ids) },
      relations: { company: true },
    }) as Promise<Array<Branch & { company: Company }>>;
  }

  async create(dto: CreateBranchDto): Promise<Branch> {
    await this.companyService.findOneOrFail(dto.company_id);

    try {
      return await this.branches.save(this.branches.create(dto));
    } catch (error) {
      throw this.translateWriteError(error, dto);
    }
  }

  /** Saves the matched ZATCA device on the branch, so verify calls can use it. */
  async saveZatcaLink(id: number, unitId: number, productKey: string): Promise<Branch> {
    const result = await this.branches.update(
      { id },
      {
        zatca_unit_id: unitId,
        zatca_product_key: productKey,
        zatca_matched_at: new Date(),
      },
    );
    if (!result.affected) {
      throw new NotFoundException(`Branch ${id} was not found`);
    }
    return this.findOneOrFail(id);
  }

  async update(id: number, changes: UpdateBranchDto): Promise<Branch> {
    if (Object.keys(changes).length === 0) {
      return this.findOneOrFail(id);
    }
    if (changes.company_id) {
      await this.companyService.findOneOrFail(changes.company_id);
    }

    try {
      const result = await this.branches.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Branch ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw this.translateWriteError(error, changes);
    }

    return this.findOneOrFail(id);
  }

  async remove(id: number): Promise<void> {
    // Salesmen of the branch are removed by the ON DELETE CASCADE foreign key.
    const result = await this.branches.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Branch ${id} was not found`);
    }
  }

  private translateWriteError(error: unknown, fields: UpdateBranchDto): Error {
    if (isDuplicateEntry(error)) {
      return new ConflictException(
        `Branch code ${fields.code ?? ''} already exists for this company`.trim(),
      );
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
