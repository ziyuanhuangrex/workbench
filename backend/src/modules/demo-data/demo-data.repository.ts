import { Injectable } from '@nestjs/common'
import { BusinessDemoSeedSummary, seedBusinessDemoData } from '../../../prisma/seed'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class DemoDataRepository {
  constructor(private readonly database: DatabaseService) {}

  resetBusinessDemoData(): Promise<BusinessDemoSeedSummary> {
    return seedBusinessDemoData(this.database)
  }
}
