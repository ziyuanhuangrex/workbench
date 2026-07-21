import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { once } from 'node:events'
import { AppConfigService } from '../../config/app-config.service'
import { LocalStorageAdapter } from './local-storage.adapter'

describe('LocalStorageAdapter', () => {
  let root: string
  let outside: string
  let adapter: LocalStorageAdapter

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'workbench-upload-root-'))
    outside = await mkdtemp(path.join(tmpdir(), 'workbench-upload-outside-'))
    adapter = new LocalStorageAdapter({
      upload: {
        localRoot: root,
      },
    } as AppConfigService)
  })

  afterEach(async () => {
    await rm(root, { force: true, recursive: true })
    await rm(outside, { force: true, recursive: true })
  })

  it('writes, reads metadata and deletes one exact file', async () => {
    await adapter.write('uploads/2026/demo.txt', Buffer.from('hello'))

    await expect(readFile(path.join(root, 'uploads/2026/demo.txt'), 'utf8')).resolves.toBe('hello')
    await expect(adapter.exists('uploads/2026/demo.txt')).resolves.toBe(true)
    await expect(adapter.getMetadata('uploads/2026/demo.txt')).resolves.toMatchObject({ size: 5 })

    await adapter.delete('uploads/2026/demo.txt')

    await expect(adapter.exists('uploads/2026/demo.txt')).resolves.toBe(false)
  })

  it('opens a read stream only for regular files inside storage root', async () => {
    await adapter.write('uploads/2026/readable.txt', Buffer.from('stream me'))

    const stream = await adapter.openReadStream('uploads/2026/readable.txt')
    const chunks: Buffer[] = []
    stream.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))))
    await once(stream, 'end')

    expect(Buffer.concat(chunks).toString('utf8')).toBe('stream me')
  })

  it('rejects traversal, absolute paths, encoded traversal and Windows drive paths', async () => {
    await expect(adapter.write('../escape.txt', Buffer.from('x'))).rejects.toThrow('Invalid storage key')
    await expect(adapter.write('/tmp/escape.txt', Buffer.from('x'))).rejects.toThrow('Invalid storage key')
    await expect(adapter.write('uploads/%2e%2e/escape.txt', Buffer.from('x'))).rejects.toThrow('Invalid storage key')
    await expect(adapter.write('C:\\temp\\escape.txt', Buffer.from('x'))).rejects.toThrow('Invalid storage key')
  })

  it('rejects symlink parent escape and does not write outside root', async () => {
    await symlink(outside, path.join(root, 'linked-outside'))

    await expect(adapter.write('linked-outside/escape.txt', Buffer.from('x'))).rejects.toThrow('Invalid storage key')
    await expect(readFile(path.join(outside, 'escape.txt'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('does not delete directories or symlink targets', async () => {
    await mkdir(path.join(root, 'uploads'), { recursive: true })
    await writeFile(path.join(outside, 'target.txt'), 'safe')
    await symlink(path.join(outside, 'target.txt'), path.join(root, 'uploads/link.txt'))

    await expect(adapter.delete('uploads')).rejects.toThrow('Invalid storage object')
    await expect(adapter.delete('uploads/link.txt')).rejects.toThrow('Invalid storage object')
    await expect(adapter.openReadStream('uploads')).rejects.toThrow('Invalid storage object')
    await expect(adapter.openReadStream('uploads/link.txt')).rejects.toThrow('Invalid storage object')
    await expect(readFile(path.join(outside, 'target.txt'), 'utf8')).resolves.toBe('safe')
  })
})
