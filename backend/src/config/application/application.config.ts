import { readString } from '../config-reader'

export interface ApplicationConfig {
  nodeEnv: string
  serviceName: string
  serviceVersion: string
}

export function loadApplicationConfig(env: NodeJS.ProcessEnv): ApplicationConfig {
  return {
    nodeEnv: readString(env.NODE_ENV, 'development'),
    serviceName: readString(env.SERVICE_NAME, 'enterprise-knowledge-workbench-backend'),
    serviceVersion: readString(env.SERVICE_VERSION, '0.1.0'),
  }
}
