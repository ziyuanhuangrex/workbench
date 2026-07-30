import { OfficePreviewProcessRunner } from './office-preview-process.runner'

describe('OfficePreviewProcessRunner', () => {
  const runner = new OfficePreviewProcessRunner()

  it('resolves only for a zero exit code', async () => {
    await expect(runner.run('/usr/bin/true', [], 1000)).resolves.toBeUndefined()
    await expect(runner.run('/usr/bin/false', [], 1000)).rejects.toMatchObject({ kind: 'CONVERSION_FAILED' })
  })

  it('terminates a conversion that exceeds the timeout', async () => {
    await expect(runner.run('/bin/sleep', ['2'], 50)).rejects.toMatchObject({ kind: 'TIMEOUT' })
  })

  it('does not interpret shell metacharacters in arguments', async () => {
    await expect(runner.run('/usr/bin/true', ['$(exit 99)', ';', 'exit 99'], 1000)).resolves.toBeUndefined()
  })
})
