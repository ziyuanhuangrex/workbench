import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Prisma, PrismaClient } from '@prisma/client'
import { AppConfigService } from '../../config/app-config.service'
import { BackendLoggerService } from '../logger/backend-logger.service'

const FALLBACK_DATABASE_URL = 'postgresql://user:password@localhost:5432/manufacturing_knowledge_workbench?schema=public'

export interface DatabaseHealthResult {
  status: 'ok' | 'skipped' | 'error'
  message: string
}

@Injectable()
export class DatabaseService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly hasDatabaseUrl: boolean
  private connected = false

  constructor(
    private readonly appConfigService: AppConfigService,
    private readonly logger: BackendLoggerService,
  ) {
    const databaseUrl = appConfigService.database.url

    super({
      datasources: {
        db: {
          url: databaseUrl ?? FALLBACK_DATABASE_URL,
        },
      },
    })

    this.hasDatabaseUrl = Boolean(databaseUrl)
  }

  async onModuleInit(): Promise<void> {
    if (!this.hasDatabaseUrl) {
      this.logger.warn('DATABASE_URL is not configured. Database connection is skipped.', 'Database')
      return
    }

    await this.$connect()
    this.connected = true
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.connected) {
      return
    }

    await this.$disconnect()
    this.connected = false
  }

  async checkHealth(): Promise<DatabaseHealthResult> {
    if (!this.hasDatabaseUrl) {
      return {
        status: 'skipped',
        message: 'DATABASE_URL is not configured.',
      }
    }

    try {
      await this.$queryRaw`SELECT 1`

      return {
        status: 'ok',
        message: 'Database connection is healthy.',
      }
    } catch (error) {
      this.logger.error('Database health check failed.', error instanceof Error ? error.stack : undefined, 'Database')

      return {
        status: 'error',
        message: 'Database connection failed.',
      }
    }
  }

  async runInTransaction<TResult>(
    operation: (transactionClient: Prisma.TransactionClient) => Promise<TResult>,
  ): Promise<TResult> {
    return this.$transaction(operation)
  }
}
