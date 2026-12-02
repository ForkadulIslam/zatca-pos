import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import { BranchService } from './branch.service.js';
import {
  branchQuerySchema,
  createBranchSchema,
  updateBranchSchema,
  type BranchQuery,
  type CreateBranchDto,
  type UpdateBranchDto,
} from './dto/branch.dto.js';

@Controller('branches')
export class BranchController {
  constructor(private readonly branchService: BranchService) {}

  @Get()
  findAll(@Query({ schema: branchQuerySchema }) query: BranchQuery) {
    return this.branchService.findAll(query.company_id);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.branchService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createBranchSchema }) body: CreateBranchDto) {
    return this.branchService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateBranchSchema }) body: UpdateBranchDto,
  ) {
    return this.branchService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.branchService.remove(id);
  }
}
