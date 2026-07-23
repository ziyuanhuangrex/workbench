import { IsDateString, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'
import { PageQueryDto } from '../../../common/dto/page-query.dto'
import {
  OPERATION_AUDIT_ACTIONS, OPERATION_AUDIT_RESOURCE_TYPES, OPERATION_AUDIT_RESULTS,
  OperationAuditAction, OperationAuditResourceType, OperationAuditResult,
} from '../operation-audit.constants'

export class ListOperationAuditsQueryDto extends PageQueryDto {
  @IsOptional() @IsUUID() actorUserId?: string
  @IsOptional() @IsIn(OPERATION_AUDIT_ACTIONS) action?: OperationAuditAction
  @IsOptional() @IsIn(OPERATION_AUDIT_RESOURCE_TYPES) resourceType?: OperationAuditResourceType
  @IsOptional() @IsString() @Length(1, 128) resourceId?: string
  @IsOptional() @IsIn(OPERATION_AUDIT_RESULTS) result?: OperationAuditResult
  @IsOptional() @IsDateString({ strict: true }) startTime?: string
  @IsOptional() @IsDateString({ strict: true }) endTime?: string
}
