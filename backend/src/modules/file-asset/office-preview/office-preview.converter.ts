import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, type ReadStream } from 'node:fs'
import { lstat, mkdir, mkdtemp, open, realpath, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { Injectable } from '@nestjs/common'
import { LocalStorageAdapter } from '../../../adapters/storage/local-storage.adapter'
import { StoredObjectMetadata } from '../../../adapters/storage/storage-adapter.interface'
import { AppConfigService } from '../../../config/app-config.service'
import type { OfficePreviewConfig } from '../../../config/office-preview/office-preview.config'
import { OfficePreviewProcessRunner } from './office-preview-process.runner'
import {
  isOfficePreviewSupported,
  OfficePreviewArtifact,
  OfficePreviewError,
  OfficePreviewSource,
} from './office-preview.types'

const PDF_SIGNATURE = Buffer.from('%PDF-')

@Injectable()
export class OfficePreviewConverter {
  private readonly inFlight = new Map<string, Promise<OfficePreviewArtifact>>()
  private activeConversions = 0
  private readonly conversionWaiters: Array<() => void> = []

  constructor(
    private readonly appConfigService: AppConfigService,
    private readonly storageAdapter: LocalStorageAdapter,
    private readonly processRunner: OfficePreviewProcessRunner,
  ) {}

  async convert(source: OfficePreviewSource): Promise<OfficePreviewArtifact> {
    const config = this.appConfigService.officePreview
    if (!isOfficePreviewSupported(source.mimeType, source.extension)) {
      throw new OfficePreviewError('CONVERSION_FAILED')
    }
    const converterPath = config.converterPath
    if (!converterPath) throw new OfficePreviewError('NOT_CONFIGURED')
    if (!path.isAbsolute(converterPath)) throw new OfficePreviewError('NOT_CONFIGURED')
    if (source.size > config.maxSourceSizeBytes) throw new OfficePreviewError('SOURCE_TOO_LARGE')

    const requestKey = this.createRequestKey(source, config.converterSchemaVersion)
    const pending = this.inFlight.get(requestKey)
    if (pending) return pending

    const conversion = this.resolveOrConvert(source, { ...config, converterPath }).finally(() => this.inFlight.delete(requestKey))
    this.inFlight.set(requestKey, conversion)
    return conversion
  }

  private async resolveOrConvert(
    source: OfficePreviewSource,
    config: OfficePreviewConfig & { converterPath: string },
  ): Promise<OfficePreviewArtifact> {
    const sourceMetadata = await this.storageAdapter.getMetadata(source.storageKey)
    if (sourceMetadata.size !== source.size) throw new OfficePreviewError('SOURCE_CHANGED')

    const cacheRoot = await this.ensureCacheRoot(config.cacheRoot)
    const cacheKey = this.createCacheKey(source, sourceMetadata, config.converterSchemaVersion)
    const existing = await this.readValidCache(cacheRoot, cacheKey, config.maxOutputSizeBytes)
    if (existing) return existing

    return this.withConversionSlot(config.maxConcurrentConversions, () => this.performConversion({
        source,
        sourceMetadata,
        cacheRoot,
        cacheKey,
        converterPath: config.converterPath,
        timeoutMs: config.timeoutMs,
        maxOutputSizeBytes: config.maxOutputSizeBytes,
      }))
  }

  private async withConversionSlot<T>(limit: number, task: () => Promise<T>): Promise<T> {
    if (this.activeConversions >= limit) {
      await new Promise<void>((resolve) => this.conversionWaiters.push(resolve))
    }
    this.activeConversions += 1
    try {
      return await task()
    } finally {
      this.activeConversions -= 1
      this.conversionWaiters.shift()?.()
    }
  }

  async openReadStream(artifact: OfficePreviewArtifact): Promise<ReadStream> {
    const metadata = await lstat(artifact.path)
    if (!metadata.isFile() || metadata.isSymbolicLink() || metadata.size !== artifact.size) {
      throw new OfficePreviewError('INVALID_OUTPUT')
    }
    await this.ensurePdf(artifact.path)
    return createReadStream(artifact.path)
  }

  private async performConversion(params: {
    source: OfficePreviewSource
    sourceMetadata: StoredObjectMetadata
    cacheRoot: string
    cacheKey: string
    converterPath: string
    timeoutMs: number
    maxOutputSizeBytes: number
  }): Promise<OfficePreviewArtifact> {
    const workDirectory = await mkdtemp(path.join(params.cacheRoot, '.conversion-'))
    try {
      const sourceDirectory = path.join(workDirectory, 'source')
      const outputDirectory = path.join(workDirectory, 'output')
      const profileDirectory = path.join(workDirectory, 'profile')
      await Promise.all([
        mkdir(sourceDirectory, { mode: 0o700 }),
        mkdir(outputDirectory, { mode: 0o700 }),
        mkdir(profileDirectory, { mode: 0o700 }),
      ])

      const extension = params.source.extension.trim().replace(/^\./, '').toLowerCase()
      const sourcePath = path.join(sourceDirectory, `source.${extension}`)
      const sourceStream = await this.storageAdapter.openReadStream(params.source.storageKey)
      await pipeline(sourceStream, createWriteStream(sourcePath, { flags: 'wx', mode: 0o600 }))

      const copiedSource = await stat(sourcePath)
      if (copiedSource.size !== params.source.size) throw new OfficePreviewError('SOURCE_CHANGED')

      await this.processRunner.run(params.converterPath, [
        '--headless',
        '--nologo',
        '--nodefault',
        '--nolockcheck',
        '--norestore',
        `-env:UserInstallation=${pathToFileURL(profileDirectory).href}`,
        '--convert-to',
        'pdf',
        '--outdir',
        outputDirectory,
        sourcePath,
      ], params.timeoutMs)

      const latestSourceMetadata = await this.storageAdapter.getMetadata(params.source.storageKey)
      if (!this.metadataMatches(params.sourceMetadata, latestSourceMetadata)) {
        throw new OfficePreviewError('SOURCE_CHANGED')
      }

      const outputPath = path.join(outputDirectory, 'source.pdf')
      const outputMetadata = await this.validateOutput(outputPath, params.maxOutputSizeBytes)
      const cachePath = this.resolveCachePath(params.cacheRoot, params.cacheKey)
      await mkdir(path.dirname(cachePath), { recursive: true, mode: 0o700 })
      await rename(outputPath, cachePath)

      return {
        cacheKey: params.cacheKey,
        cacheHit: false,
        path: cachePath,
        size: outputMetadata.size,
      }
    } catch (error) {
      if (error instanceof OfficePreviewError) throw error
      throw new OfficePreviewError('CONVERSION_FAILED')
    } finally {
      await rm(workDirectory, { recursive: true, force: true })
    }
  }

  private async ensureCacheRoot(configuredRoot: string): Promise<string> {
    const resolvedRoot = path.resolve(process.cwd(), configuredRoot)
    await mkdir(resolvedRoot, { recursive: true, mode: 0o700 })
    const metadata = await lstat(resolvedRoot)
    if (!metadata.isDirectory() || metadata.isSymbolicLink()) throw new OfficePreviewError('INVALID_OUTPUT')
    return realpath(resolvedRoot)
  }

  private createCacheKey(source: OfficePreviewSource, metadata: StoredObjectMetadata, schemaVersion: string): string {
    return createHash('sha256').update([
      source.fileVersionId,
      source.checksum ?? `version-${source.version}`,
      String(source.size),
      String(metadata.updatedAt.getTime()),
      schemaVersion,
    ].join('\0')).digest('hex')
  }

  private createRequestKey(source: OfficePreviewSource, schemaVersion: string): string {
    return createHash('sha256').update([
      source.fileVersionId,
      source.checksum ?? `version-${source.version}`,
      String(source.size),
      schemaVersion,
    ].join('\0')).digest('hex')
  }

  private resolveCachePath(cacheRoot: string, cacheKey: string): string {
    const candidate = path.resolve(cacheRoot, cacheKey.slice(0, 2), `${cacheKey}.pdf`)
    if (!candidate.startsWith(`${cacheRoot}${path.sep}`)) throw new OfficePreviewError('INVALID_OUTPUT')
    return candidate
  }

  private async readValidCache(cacheRoot: string, cacheKey: string, maxOutputSizeBytes: number): Promise<OfficePreviewArtifact | null> {
    const cachePath = this.resolveCachePath(cacheRoot, cacheKey)
    try {
      const metadata = await this.validateOutput(cachePath, maxOutputSizeBytes)
      return { cacheKey, cacheHit: true, path: cachePath, size: metadata.size }
    } catch {
      return null
    }
  }

  private async validateOutput(outputPath: string, maxOutputSizeBytes: number) {
    const metadata = await lstat(outputPath)
    if (!metadata.isFile() || metadata.isSymbolicLink() || metadata.size <= 0 || metadata.size > maxOutputSizeBytes) {
      throw new OfficePreviewError('INVALID_OUTPUT')
    }
    await this.ensurePdf(outputPath)
    return metadata
  }

  private async ensurePdf(outputPath: string): Promise<void> {
    const file = await open(outputPath, 'r')
    try {
      const signature = Buffer.alloc(PDF_SIGNATURE.length)
      const { bytesRead } = await file.read(signature, 0, signature.length, 0)
      if (bytesRead !== signature.length || !signature.equals(PDF_SIGNATURE)) {
        throw new OfficePreviewError('INVALID_OUTPUT')
      }
    } finally {
      await file.close()
    }
  }

  private metadataMatches(left: StoredObjectMetadata, right: StoredObjectMetadata): boolean {
    return left.size === right.size && left.updatedAt.getTime() === right.updatedAt.getTime()
  }
}
