import { randomUUID } from 'node:crypto'
import { createReadStream, type ReadStream } from 'node:fs'
import { lstat, mkdir, realpath, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Injectable } from '@nestjs/common'
import { AppConfigService } from '../../config/app-config.service'
import { StorageAdapter, StoredObjectMetadata, UploadTarget } from './storage-adapter.interface'

@Injectable()
export class LocalStorageAdapter implements StorageAdapter {
  private readonly rootDirectory: string

  constructor(appConfigService: AppConfigService) {
    this.rootDirectory = path.resolve(process.cwd(), appConfigService.upload.localRoot)
  }

  createUploadTarget(params: { extension: string }): UploadTarget {
    const now = new Date()
    const year = String(now.getUTCFullYear())
    const month = String(now.getUTCMonth() + 1).padStart(2, '0')
    const day = String(now.getUTCDate()).padStart(2, '0')
    const extension = params.extension ? `.${this.normalizeExtension(params.extension)}` : ''

    return {
      storageType: 'LOCAL',
      storageKey: `uploads/${year}/${month}/${day}/${randomUUID()}${extension}`,
    }
  }

  async write(storageKey: string, content: Buffer): Promise<StoredObjectMetadata> {
    const targetPath = this.resolveObjectPath(storageKey)
    const temporaryPath = `${targetPath}.${randomUUID()}.tmp`

    await mkdir(path.dirname(targetPath), { recursive: true })
    await this.ensureParentInsideRoot(targetPath)
    await writeFile(temporaryPath, content, { flag: 'wx' })

    try {
      await rename(temporaryPath, targetPath)
      return this.getMetadata(storageKey)
    } catch (error) {
      await rm(temporaryPath, { force: true })
      throw error
    }
  }

  async exists(storageKey: string): Promise<boolean> {
    try {
      const metadata = await lstat(this.resolveObjectPath(storageKey))
      return metadata.isFile() && !metadata.isSymbolicLink()
    } catch {
      return false
    }
  }

  async getMetadata(storageKey: string): Promise<StoredObjectMetadata> {
    const targetPath = this.resolveObjectPath(storageKey)
    const linkMetadata = await lstat(targetPath)

    if (!linkMetadata.isFile() || linkMetadata.isSymbolicLink()) {
      throw new Error('Invalid storage object')
    }

    const metadata = await stat(targetPath)

    return {
      size: metadata.size,
      updatedAt: metadata.mtime,
    }
  }

  async openReadStream(storageKey: string): Promise<ReadStream> {
    const targetPath = this.resolveObjectPath(storageKey)
    const linkMetadata = await lstat(targetPath)

    if (!linkMetadata.isFile() || linkMetadata.isSymbolicLink()) {
      throw new Error('Invalid storage object')
    }

    return createReadStream(targetPath)
  }

  async delete(storageKey: string): Promise<void> {
    const targetPath = this.resolveObjectPath(storageKey)

    try {
      const metadata = await lstat(targetPath)
      if (!metadata.isFile() || metadata.isSymbolicLink()) {
        throw new Error('Invalid storage object')
      }

      await unlink(targetPath)
    } catch (error) {
      if (isNotFoundError(error)) {
        return
      }

      throw error
    }
  }

  private resolveObjectPath(storageKey: string): string {
    const decodedStorageKey = this.decodeStorageKey(storageKey)

    if (
      path.isAbsolute(decodedStorageKey) ||
      decodedStorageKey.includes('\0') ||
      decodedStorageKey.includes('\\') ||
      /^[a-zA-Z]:[\\/]/.test(decodedStorageKey) ||
      decodedStorageKey.split('/').includes('..')
    ) {
      throw new Error('Invalid storage key')
    }

    const resolvedPath = path.resolve(this.rootDirectory, decodedStorageKey)
    const safeRoot = `${this.rootDirectory}${path.sep}`

    if (resolvedPath !== this.rootDirectory && !resolvedPath.startsWith(safeRoot)) {
      throw new Error('Invalid storage key')
    }

    return resolvedPath
  }

  private async ensureParentInsideRoot(targetPath: string): Promise<void> {
    const [realRoot, realParent] = await Promise.all([
      realpath(this.rootDirectory),
      realpath(path.dirname(targetPath)),
    ])
    const safeRoot = `${realRoot}${path.sep}`

    if (realParent !== realRoot && !realParent.startsWith(safeRoot)) {
      throw new Error('Invalid storage key')
    }
  }

  private decodeStorageKey(storageKey: string): string {
    try {
      return decodeURIComponent(storageKey)
    } catch {
      throw new Error('Invalid storage key')
    }
  }

  private normalizeExtension(value: string): string {
    return value
      .trim()
      .replace(/^\./, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
  }
}

function isNotFoundError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
}
