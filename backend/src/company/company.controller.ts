import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CompanyService } from './company.service.js';
import {
  createCompanySchema,
  updateCompanySchema,
  type CreateCompanyDto,
  type UpdateCompanyDto,
} from './dto/company.dto.js';

@Controller('companies')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @Get()
  findAll() {
    return this.companyService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.companyService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createCompanySchema }) body: CreateCompanyDto) {
    return this.companyService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateCompanySchema }) body: UpdateCompanyDto,
  ) {
    return this.companyService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.companyService.remove(id);
  }
}
