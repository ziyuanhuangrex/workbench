import { spawn } from 'node:child_process'
import { Injectable } from '@nestjs/common'
import { OfficePreviewError } from './office-preview.types'

@Injectable()
export class OfficePreviewProcessRunner {
  run(executable: string, args: string[], timeoutMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(executable, args, {
        shell: false,
        stdio: 'ignore',
      })
      let settled = false
      let timedOut = false
      let forceKillTimer: NodeJS.Timeout | undefined

      const finish = (callback: () => void) => {
        if (settled) return
        settled = true
        clearTimeout(timeoutTimer)
        if (forceKillTimer) clearTimeout(forceKillTimer)
        callback()
      }
      const timeoutTimer = setTimeout(() => {
        if (settled) return
        timedOut = true
        child.kill('SIGTERM')
        forceKillTimer = setTimeout(() => child.kill('SIGKILL'), 1000)
      }, timeoutMs)

      child.once('error', () => finish(() => reject(new OfficePreviewError(timedOut ? 'TIMEOUT' : 'CONVERSION_FAILED'))))
      child.once('close', (code) => {
        if (forceKillTimer) clearTimeout(forceKillTimer)
        finish(() => {
          if (timedOut) reject(new OfficePreviewError('TIMEOUT'))
          else if (code === 0) resolve()
          else reject(new OfficePreviewError('CONVERSION_FAILED'))
        })
      })
    })
  }
}
