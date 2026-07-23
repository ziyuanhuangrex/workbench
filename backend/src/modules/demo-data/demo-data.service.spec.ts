import { DemoDataRepository } from './demo-data.repository'
import { DemoDataService } from './demo-data.service'
import { OperationAuditService } from '../operation-audit/operation-audit.service'

const emptyStats = () => ({ existing: 0, created: 0, restored: 0 })
const createSummary = (packages = emptyStats(), packageFiles = emptyStats()) => ({
  businessScenes: emptyStats(), businessStages: emptyStats(), products: emptyStats(), materialTypes: emptyStats(),
  knowledgePackages: packages, fileAssets: emptyStats(), fileVersions: emptyStats(), packageFiles,
})

describe('DemoDataService', () => {
  it('returns truthful reset counts and writes one sanitized summary audit after success', async () => {
    const repository = { resetBusinessDemoData: jest.fn().mockResolvedValue(createSummary(
      { restored: 2, created: 1, existing: 3 }, { restored: 4, created: 1, existing: 5 },
    )) } as unknown as DemoDataRepository
    const audit = { recordSuccess: jest.fn().mockResolvedValue(undefined) } as unknown as OperationAuditService
    const service = new DemoDataService(repository, audit)

    const response = await service.resetKnowledgePackages({ actorUserId: 'actor-1', requestId: 'req-1' })

    expect(response).toMatchObject({ restoredCount: 2, createdCount: 1, existingCount: 3, relationRestoredCount: 4 })
    expect(audit.recordSuccess).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(response)).not.toMatch(/password|token|cookie|authorization/i)
  })

  it('does not write a success audit when the transactional reset fails', async () => {
    const repository = { resetBusinessDemoData: jest.fn().mockRejectedValue(new Error('transaction rolled back')) } as unknown as DemoDataRepository
    const audit = { recordSuccess: jest.fn() } as unknown as OperationAuditService
    const service = new DemoDataService(repository, audit)

    await expect(service.resetKnowledgePackages({ actorUserId: 'actor-1' })).rejects.toThrow('transaction rolled back')
    expect(audit.recordSuccess).not.toHaveBeenCalled()
  })
})
