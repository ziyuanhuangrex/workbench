import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { Product } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateProductDto } from './dto/create-product.dto'
import { DeleteProductQueryDto } from './dto/delete-product-query.dto'
import { ListProductsQueryDto } from './dto/list-products-query.dto'
import { ProductParamDto } from './dto/product-param.dto'
import { UpdateProductDto } from './dto/update-product.dto'
import { ProductService } from './product.service'

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  list(@Query() query: ListProductsQueryDto): Promise<PaginatedResponse<Product>> {
    return this.productService.list(query)
  }

  @Get(':id')
  findById(@Param() params: ProductParamDto): Promise<Product> {
    return this.productService.findById(params.id)
  }

  @Post()
  create(@Body() dto: CreateProductDto): Promise<Product> {
    return this.productService.create(dto)
  }

  @Put(':id')
  update(@Param() params: ProductParamDto, @Body() dto: UpdateProductDto): Promise<Product> {
    return this.productService.update(params.id, dto)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: ProductParamDto, @Query() query: DeleteProductQueryDto): Promise<void> {
    await this.productService.delete(params.id, query.version)
  }
}
