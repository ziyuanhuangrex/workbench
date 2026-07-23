export interface CurrentUser {
  id: string
  externalId: string | null
  username: string
  displayName: string
  departmentId: string | null
  userType: string
  status: string
  isSystem: boolean
  permissionCodes: string[]
  authenticationSource: string
}
