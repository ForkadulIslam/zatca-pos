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
import {
  createSalesmanSchema,
  updateSalesmanSchema,
  type CreateSalesmanDto,
  type UpdateSalesmanDto,
} from './dto/salesman.dto.js';
import { SalesmanService } from './salesman.service.js';

@Controller('salesmen')
export class SalesmanController {
  constructor(private readonly salesmanService: SalesmanService) {}

  @Get()
  findAll(
    @Query('company_id') companyId?: string,
    @Query('branch_id') branchId?: string,
  ) {
    return this.salesmanService.findAll({
      ...(companyId ? { company_id: companyId } : {}),
      ...(branchId ? { branch_id: branchId } : {}),
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.salesmanService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createSalesmanSchema }) body: CreateSalesmanDto) {
    return this.salesmanService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateSalesmanSchema }) body: UpdateSalesmanDto,
  ) {
    return this.salesmanService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.salesmanService.remove(id);
  }
}
