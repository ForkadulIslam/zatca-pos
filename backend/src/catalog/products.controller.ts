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
import { CatalogService } from './catalog.service.js';
import {
  createProductSchema,
  updateProductSchema,
  type CreateProductDto,
  type UpdateProductDto,
} from './dto/product.dto.js';
import { productQuerySchema, type ProductQuery } from './dto/product-query.dto.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  findAll(@Query({ schema: productQuerySchema }) query: ProductQuery) {
    return this.catalogService.findProducts(query);
  }

  @Get('barcode/:barcode')
  findByBarcode(@Param('barcode') barcode: string) {
    return this.catalogService.findByBarcodeOrSku(barcode);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.catalogService.findByIdOrFail(id);
  }

  @Post()
  create(@Body({ schema: createProductSchema }) body: CreateProductDto) {
    return this.catalogService.createProduct(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateProductSchema }) body: UpdateProductDto,
  ) {
    return this.catalogService.updateProduct(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.catalogService.deleteProduct(id);
  }
}
