import { getSafeConfigurationSummary, validateEnvironment } from './config-validation'

export function runConfigurationCheck(env: Record<string, unknown>, write: (message: string) => void = console.log): number {
  try {
    validateEnvironment(env)
    const summary = getSafeConfigurationSummary(env)
    write(`Runtime configuration validation passed: ${JSON.stringify(summary)}`)
    return 0
  } catch (error) {
    write(error instanceof Error ? error.message : 'Runtime configuration validation failed')
    return 1
  }
}

if (require.main === module) process.exitCode = runConfigurationCheck(process.env, console.log)
