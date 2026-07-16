export interface EffectivePermissionCache {
  get(userId: string): Promise<ReadonlySet<string> | null>
  set(userId: string, permissions: ReadonlySet<string>): Promise<void>
}
