import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    const db = await this.prisma.checkConnection();
    return {
      status: db.connected ? 'ok' : 'degraded',
      service: 'pwa-store-api',
      timestamp: new Date().toISOString(),
      database: db.connected ? 'connected' : 'disconnected',
      latencyMs: db.latencyMs ?? null,
    };
  }
}
