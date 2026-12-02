import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { idSchema } from '../common/validation.js';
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
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.companyService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createCompanySchema }) body: CreateCompanyDto) {
    return this.companyService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateCompanySchema }) body: UpdateCompanyDto,
  ) {
    return this.companyService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.companyService.remove(id);
  }
}
