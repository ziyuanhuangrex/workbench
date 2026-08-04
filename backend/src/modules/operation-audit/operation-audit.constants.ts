export const OPERATION_AUDIT_ACTIONS = [
  'knowledge-package:create',
  'knowledge-package:update',
  'knowledge-package:delete',
  'knowledge-package:demo-reset',
  'operation-audit:export',
  'package-file:bind',
  'package-file:unbind',
  'file-version:set-current',
  'file-version:upload',
  'file-asset:soft-delete',
  'file-version:replace',
  'file-upload:duplicate-conflict-override',
  'product:create',
] as const

export const OPERATION_AUDIT_RESOURCE_TYPES = [
  'knowledge-package',
  'package-file',
  'file-asset',
  'file-version',
  'operation-audit',
  'product',
] as const

export const OPERATION_AUDIT_RESULTS = ['success', 'failure'] as const

export type OperationAuditAction = (typeof OPERATION_AUDIT_ACTIONS)[number]
export type OperationAuditResourceType = (typeof OPERATION_AUDIT_RESOURCE_TYPES)[number]
export type OperationAuditResult = (typeof OPERATION_AUDIT_RESULTS)[number]

export interface OperationAuditContext {
  actorUserId: string
  requestId?: string
}
