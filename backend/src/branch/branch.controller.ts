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
import { BranchService } from './branch.service.js';
import {
  createBranchSchema,
  updateBranchSchema,
  type CreateBranchDto,
  type UpdateBranchDto,
} from './dto/branch.dto.js';

@Controller('branches')
export class BranchController {
  constructor(private readonly branchService: BranchService) {}

  @Get()
  findAll(@Query('company_id') companyId?: string) {
    return this.branchService.findAll(companyId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.branchService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createBranchSchema }) body: CreateBranchDto) {
    return this.branchService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateBranchSchema }) body: UpdateBranchDto,
  ) {
    return this.branchService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.branchService.remove(id);
  }
}
