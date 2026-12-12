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
import { CatalogService } from './catalog.service.js';
import {
  createProductSchema,
  stockAdjustSchema,
  updateProductSchema,
  type CreateProductDto,
  type StockAdjustDto,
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
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.catalogService.findByIdOrFail(id);
  }

  @Post()
  create(@Body({ schema: createProductSchema }) body: CreateProductDto) {
    return this.catalogService.createProduct(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateProductSchema }) body: UpdateProductDto,
  ) {
    return this.catalogService.updateProduct(id, body);
  }

  /** Receives, writes off or corrects stock in any unit of the product. */
  @Patch(':id/stock')
  adjustStock(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: stockAdjustSchema }) body: StockAdjustDto,
  ) {
    return this.catalogService.adjustStock(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.catalogService.deleteProduct(id);
  }
}
