import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

function buildPooledDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;

  try {
    const parsed = new URL(raw);
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '15');
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '30');
    }
    if (parsed.searchParams.get('pgbouncer') === 'true' && !parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '8');
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private keepaliveTimer: NodeJS.Timeout | null = null;

  constructor() {
    const url = buildPooledDatabaseUrl();
    super(url ? { datasources: { db: { url } } } : undefined);
  }

  async onModuleInit(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      this.logger.warn('DATABASE_URL is not set; skipping eager database connection at startup.');
      return;
    }

    try {
      await this.$connect();
      this.logger.log('Connected to Supabase PostgreSQL via Prisma.');
    } catch (error) {
      this.logger.error('Failed to connect to PostgreSQL on startup.', error instanceof Error ? error.stack : String(error));
    }

    if (process.env.NODE_ENV !== 'test') {
      this.keepaliveTimer = setInterval(() => {
        void this.$queryRaw`SELECT 1`.catch(() => {});
      }, 90_000);
      this.keepaliveTimer.unref();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    await this.$disconnect();
  }

  async checkConnection(): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
    const start = Date.now();
    try {
      await this.$queryRaw`SELECT 1`;
      return { connected: true, latencyMs: Date.now() - start };
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : 'Unknown database error',
      };
    }
  }
}
