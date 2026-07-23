import { DatabaseService } from '../../infrastructure/database/database.service'
import { operationAuditSelect, OperationAuditRepository } from './operation-audit.repository'

describe('OperationAuditRepository', () => {
  it('uses the requested page window and a stable newest-first order', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const repository = new OperationAuditRepository({
      operationAudit: { findMany },
    } as unknown as DatabaseService)
    const where = { action: 'knowledge-package:delete' }

    await repository.findMany({ where, skip: 20, take: 20 })

    expect(findMany).toHaveBeenCalledWith({
      where,
      skip: 20,
      take: 20,
      select: operationAuditSelect,
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],
    })
  })
})
