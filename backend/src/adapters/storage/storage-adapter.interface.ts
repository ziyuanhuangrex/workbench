import type { ReadStream } from 'node:fs'

export interface UploadTarget {
  storageType: string
  storageKey: string
}

export interface StoredObjectMetadata {
  size: number
  updatedAt: Date
}

export interface StorageAdapter {
  createUploadTarget(params: { extension: string }): UploadTarget
  write(storageKey: string, content: Buffer): Promise<StoredObjectMetadata>
  exists(storageKey: string): Promise<boolean>
  getMetadata(storageKey: string): Promise<StoredObjectMetadata>
  openReadStream(storageKey: string): Promise<ReadStream>
  delete(storageKey: string): Promise<void>
}
