import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { Repository } from 'typeorm';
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

  findAll(companyId?: string): Promise<Branch[]> {
    return this.branches.find({
      where: companyId ? { company_id: companyId } : {},
      order: { name: 'ASC' },
    });
  }

  async findOneOrFail(id: string): Promise<Branch> {
    const branch = await this.branches.findOneBy({ id });
    if (!branch) {
      throw new NotFoundException(`Branch ${id} was not found`);
    }
    return branch;
  }

  async create(dto: CreateBranchDto): Promise<Branch> {
    await this.companyService.findOneOrFail(dto.company_id);

    try {
      return await this.branches.save(
        this.branches.create({ id: `br-${randomUUID()}`, ...dto }),
      );
    } catch (error) {
      throw this.translateWriteError(error, dto);
    }
  }

  async update(id: string, changes: UpdateBranchDto): Promise<Branch> {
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

  async remove(id: string): Promise<void> {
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
