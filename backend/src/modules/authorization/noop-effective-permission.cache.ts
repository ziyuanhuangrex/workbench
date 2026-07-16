import { Injectable } from '@nestjs/common'
import { EffectivePermissionCache } from './interfaces/effective-permission-cache.interface'

@Injectable()
export class NoopEffectivePermissionCache implements EffectivePermissionCache {
  async get(userId: string): Promise<ReadonlySet<string> | null> {
    void userId

    return null
  }

  async set(userId: string, permissions: ReadonlySet<string>): Promise<void> {
    void userId
    void permissions

    return undefined
  }
}
