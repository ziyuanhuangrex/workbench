import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common'
import { Product } from '@prisma/client'
import { PaginatedResponse } from '../../common/response/pagination'
import { CreateProductDto } from './dto/create-product.dto'
import { DeleteProductQueryDto } from './dto/delete-product-query.dto'
import { ListProductsQueryDto } from './dto/list-products-query.dto'
import { ProductParamDto } from './dto/product-param.dto'
import { UpdateProductDto } from './dto/update-product.dto'
import { ProductService } from './product.service'
import { PERMISSIONS } from '../authorization/authorization.constants'
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator'

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  @RequirePermissions({ permissions: [PERMISSIONS.PRODUCT.READ] })
  list(@Query() query: ListProductsQueryDto): Promise<PaginatedResponse<Product>> {
    return this.productService.list(query)
  }

  @Get(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PRODUCT.READ] })
  findById(@Param() params: ProductParamDto): Promise<Product> {
    return this.productService.findById(params.id)
  }

  @Post()
  @RequirePermissions({ permissions: [PERMISSIONS.PRODUCT.CREATE] })
  create(@Body() dto: CreateProductDto): Promise<Product> {
    return this.productService.create(dto)
  }

  @Put(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PRODUCT.UPDATE] })
  update(@Param() params: ProductParamDto, @Body() dto: UpdateProductDto): Promise<Product> {
    return this.productService.update(params.id, dto)
  }

  @Delete(':id')
  @RequirePermissions({ permissions: [PERMISSIONS.PRODUCT.DELETE] })
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: ProductParamDto, @Query() query: DeleteProductQueryDto): Promise<void> {
    await this.productService.delete(params.id, query.version)
  }
}
