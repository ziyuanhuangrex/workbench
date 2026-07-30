import { Readable } from 'node:stream'
import { mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { OfficePreviewConverter } from './office-preview.converter'
import { OfficePreviewError, OfficePreviewSource } from './office-preview.types'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

describe('OfficePreviewConverter', () => {
  let root: string
  let metadata: { size: number; updatedAt: Date }
  let storage: { getMetadata: jest.Mock; openReadStream: jest.Mock }
  let runner: { run: jest.Mock }
  let converter: OfficePreviewConverter

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'office-preview-test-'))
    metadata = { size: 10, updatedAt: new Date('2026-07-30T00:00:00Z') }
    storage = {
      getMetadata: jest.fn(async () => ({ ...metadata })),
      openReadStream: jest.fn(async () => Readable.from([Buffer.alloc(10, 1)])),
    }
    runner = {
      run: jest.fn(async (_executable: string, args: string[]) => {
        const outputDirectory = args[args.indexOf('--outdir') + 1]
        await writeFile(path.join(outputDirectory, 'source.pdf'), Buffer.from('%PDF-1.7\nvalid'))
      }),
    }
    converter = createConverter(root, storage, runner)
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('converts with safe arguments, validates PDF and cleans the work directory', async () => {
    const result = await converter.convert(createSource())

    expect(result.cacheHit).toBe(false)
    expect(result.size).toBeGreaterThan(0)
    expect(runner.run).toHaveBeenCalledWith('/controlled/soffice', expect.arrayContaining([
      '--headless', '--convert-to', 'pdf', '--outdir',
    ]), 1000)
    const entries = await readdir(root)
    expect(entries.some((entry) => entry.startsWith('.conversion-'))).toBe(false)
  })

  it('reuses a valid cache without running LibreOffice twice', async () => {
    await converter.convert(createSource())
    const cached = await converter.convert(createSource())

    expect(cached.cacheHit).toBe(true)
    expect(runner.run).toHaveBeenCalledTimes(1)
  })

  it('coalesces concurrent conversion requests for the same FileVersion', async () => {
    let release: (() => void) | undefined
    let markStarted: (() => void) | undefined
    const started = new Promise<void>((resolve) => { markStarted = resolve })
    runner.run.mockImplementation(async (_executable: string, args: string[]) => {
      markStarted?.()
      await new Promise<void>((resolve) => { release = resolve })
      const outputDirectory = args[args.indexOf('--outdir') + 1]
      await writeFile(path.join(outputDirectory, 'source.pdf'), Buffer.from('%PDF-1.7\nvalid'))
    })

    const first = converter.convert(createSource())
    const second = converter.convert(createSource())
    await started
    release?.()
    const [left, right] = await Promise.all([first, second])

    expect(left.cacheKey).toBe(right.cacheKey)
    expect(runner.run).toHaveBeenCalledTimes(1)
  })

  it('limits concurrent conversions across different FileVersions', async () => {
    converter = createConverter(root, storage, runner, '/controlled/soffice', 1)
    let releaseFirst: (() => void) | undefined
    let markFirstStarted: (() => void) | undefined
    const firstStarted = new Promise<void>((resolve) => { markFirstStarted = resolve })
    runner.run.mockImplementation(async (_executable: string, args: string[]) => {
      if (runner.run.mock.calls.length === 1) {
        markFirstStarted?.()
        await new Promise<void>((resolve) => { releaseFirst = resolve })
      }
      const outputDirectory = args[args.indexOf('--outdir') + 1]
      await writeFile(path.join(outputDirectory, 'source.pdf'), Buffer.from('%PDF-1.7\nvalid'))
    })

    const first = converter.convert(createSource({ fileVersionId: 'version-1', checksum: 'checksum-1' }))
    const second = converter.convert(createSource({ fileVersionId: 'version-2', checksum: 'checksum-2' }))
    await firstStarted
    await new Promise((resolve) => setImmediate(resolve))
    expect(runner.run).toHaveBeenCalledTimes(1)
    releaseFirst?.()
    await Promise.all([first, second])
    expect(runner.run).toHaveBeenCalledTimes(2)
  })

  it('isolates cache by FileVersion identity and immutable source metadata', async () => {
    const first = await converter.convert(createSource({ fileVersionId: 'version-1' }))
    const second = await converter.convert(createSource({ fileVersionId: 'version-2' }))
    metadata.updatedAt = new Date('2026-07-30T00:00:01Z')
    const updated = await converter.convert(createSource({ fileVersionId: 'version-2', version: 2 }))

    expect(new Set([first.cacheKey, second.cacheKey, updated.cacheKey]).size).toBe(3)
    expect(runner.run).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['TIMEOUT'],
    ['CONVERSION_FAILED'],
  ] as const)('propagates %s and cleans temporary state', async (kind) => {
    runner.run.mockRejectedValue(new OfficePreviewError(kind))
    await expect(converter.convert(createSource())).rejects.toMatchObject({ kind })
    expect((await readdir(root)).some((entry) => entry.startsWith('.conversion-'))).toBe(false)
  })

  it('rejects missing, empty and non-PDF output', async () => {
    runner.run.mockResolvedValueOnce(undefined)
    await expect(converter.convert(createSource())).rejects.toMatchObject({ kind: 'CONVERSION_FAILED' })

    runner.run.mockImplementationOnce(async (_executable: string, args: string[]) => {
      await writeFile(path.join(args[args.indexOf('--outdir') + 1], 'source.pdf'), Buffer.alloc(0))
    })
    await expect(converter.convert(createSource())).rejects.toMatchObject({ kind: 'INVALID_OUTPUT' })

    runner.run.mockImplementationOnce(async (_executable: string, args: string[]) => {
      await writeFile(path.join(args[args.indexOf('--outdir') + 1], 'source.pdf'), Buffer.from('not a pdf'))
    })
    await expect(converter.convert(createSource())).rejects.toMatchObject({ kind: 'INVALID_OUTPUT' })
  })

  it('rejects a PDF output that exceeds the configured limit', async () => {
    runner.run.mockImplementation(async (_executable: string, args: string[]) => {
      await writeFile(path.join(args[args.indexOf('--outdir') + 1], 'source.pdf'), Buffer.concat([
        Buffer.from('%PDF-1.7\n'),
        Buffer.alloc(1000),
      ]))
    })

    await expect(converter.convert(createSource())).rejects.toMatchObject({ kind: 'INVALID_OUTPUT' })
  })

  it('rejects a symlinked conversion output', async () => {
    const external = path.join(root, 'external.pdf')
    await writeFile(external, Buffer.from('%PDF-1.7\nexternal'))
    runner.run.mockImplementation(async (_executable: string, args: string[]) => {
      await symlink(external, path.join(args[args.indexOf('--outdir') + 1], 'source.pdf'))
    })

    await expect(converter.convert(createSource())).rejects.toMatchObject({ kind: 'INVALID_OUTPUT' })
  })

  it('rejects oversized sources and sources that change during conversion', async () => {
    await expect(converter.convert(createSource({ size: 101 }))).rejects.toMatchObject({ kind: 'SOURCE_TOO_LARGE' })

    storage.getMetadata
      .mockResolvedValueOnce({ size: 10, updatedAt: new Date('2026-07-30T00:00:00Z') })
      .mockResolvedValueOnce({ size: 10, updatedAt: new Date('2026-07-30T00:00:01Z') })
    await expect(converter.convert(createSource())).rejects.toMatchObject({ kind: 'SOURCE_CHANGED' })
  })

  it('fails closed when the converter is not configured or the storage boundary rejects the key', async () => {
    const unavailable = createConverter(root, storage, runner, '')
    await expect(unavailable.convert(createSource())).rejects.toMatchObject({ kind: 'NOT_CONFIGURED' })

    storage.getMetadata.mockRejectedValueOnce(new Error('Invalid storage key'))
    await expect(converter.convert(createSource({ storageKey: '../escape.docx' }))).rejects.toThrow('Invalid storage key')
    expect(runner.run).not.toHaveBeenCalled()
  })
})

function createConverter(
  cacheRoot: string,
  storage: { getMetadata: jest.Mock; openReadStream: jest.Mock },
  runner: { run: jest.Mock },
  converterPath = '/controlled/soffice',
  maxConcurrentConversions = 2,
) {
  return new OfficePreviewConverter({
    officePreview: {
      converterPath: converterPath || undefined,
      cacheRoot,
      timeoutMs: 1000,
      maxSourceSizeBytes: 100,
      maxOutputSizeBytes: 1000,
      maxConcurrentConversions,
      converterSchemaVersion: 'test-v1',
    },
  } as never, storage as never, runner as never)
}

function createSource(overrides: Partial<OfficePreviewSource> = {}): OfficePreviewSource {
  return {
    fileVersionId: 'version-1',
    version: 1,
    extension: 'docx',
    mimeType: DOCX_MIME,
    size: 10,
    checksum: 'checksum-1',
    storageKey: 'uploads/source.docx',
    ...overrides,
  }
}
