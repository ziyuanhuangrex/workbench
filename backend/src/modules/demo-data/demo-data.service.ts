import { Injectable } from '@nestjs/common'
import { BUSINESS_DEMO_KNOWLEDGE_PACKAGES } from '../../../prisma/seed'
import { OperationAuditContext } from '../operation-audit/operation-audit.constants'
import { OperationAuditService } from '../operation-audit/operation-audit.service'
import { DemoDataRepository } from './demo-data.repository'

export interface DemoKnowledgePackageResetResult {
  restoredCount: number
  createdCount: number
  existingCount: number
  relationRestoredCount: number
  relationCreatedCount: number
  totalDemoPackageCount: number
}

@Injectable()
export class DemoDataService {
  constructor(
    private readonly repository: DemoDataRepository,
    private readonly operationAudit: OperationAuditService,
  ) {}

  async resetKnowledgePackages(context: OperationAuditContext): Promise<DemoKnowledgePackageResetResult> {
    const summary = await this.repository.resetBusinessDemoData()
    const result: DemoKnowledgePackageResetResult = {
      restoredCount: summary.knowledgePackages.restored, createdCount: summary.knowledgePackages.created,
      existingCount: summary.knowledgePackages.existing, relationRestoredCount: summary.packageFiles.restored,
      relationCreatedCount: summary.packageFiles.created, totalDemoPackageCount: BUSINESS_DEMO_KNOWLEDGE_PACKAGES.length,
    }
    await this.operationAudit.recordSuccess({ context, action: 'knowledge-package:demo-reset', resourceType: 'knowledge-package',
      resourceId: 'business-demo-knowledge-packages', summary: '恢复预定义演示知识包', metadata: result })
    return result
  }
}
