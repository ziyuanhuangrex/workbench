import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { InitiateFileUploadDto } from './initiate-file-upload.dto'

const validPayload = {
  originalFilename: 'duplicate.pdf',
  mimeType: 'application/pdf',
  size: 4,
  extension: 'pdf',
}

describe('InitiateFileUploadDto duplicate resolution', () => {
  it('accepts the one-time CREATE_NEW resolution', async () => {
    const dto = plainToInstance(InitiateFileUploadDto, {
      ...validPayload,
      duplicateResolution: 'CREATE_NEW',
    })

    await expect(validate(dto)).resolves.toHaveLength(0)
  })

  it('rejects unsupported duplicate resolutions', async () => {
    const dto = plainToInstance(InitiateFileUploadDto, {
      ...validPayload,
      duplicateResolution: 'ALLOW_ALWAYS',
    })

    const errors = await validate(dto)
    expect(errors.some((error) => error.property === 'duplicateResolution')).toBe(true)
  })
})
