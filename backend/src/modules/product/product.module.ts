import { Module } from '@nestjs/common'
import { BackendInfrastructureModule } from '../../infrastructure/backend-infrastructure.module'
import { ProductController } from './product.controller'
import { ProductRepository } from './product.repository'
import { ProductService } from './product.service'
import { OperationAuditModule } from '../operation-audit/operation-audit.module'

@Module({
  imports: [BackendInfrastructureModule, OperationAuditModule],
  controllers: [ProductController],
  providers: [ProductRepository, ProductService],
})
export class ProductModule {}
