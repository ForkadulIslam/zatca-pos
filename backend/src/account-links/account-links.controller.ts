import { Body, Controller, Get, Put } from '@nestjs/common';
import { AccountLinksService } from './account-links.service.js';
import { accountLinksSchema, type AccountLinksDto } from './dto/account-link.dto.js';

@Controller('account-links')
export class AccountLinksController {
  constructor(private readonly service: AccountLinksService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Put()
  saveAll(@Body({ schema: accountLinksSchema }) body: AccountLinksDto) {
    return this.service.saveAll(body);
  }
}
