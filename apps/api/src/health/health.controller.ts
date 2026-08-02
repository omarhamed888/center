import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, HealthCheckResult } from '@nestjs/terminus';
import { DatabaseReadinessIndicator } from '../database/database.module';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthCheckService, private readonly database: DatabaseReadinessIndicator) {}

  @Get()
  @HealthCheck()
  check(): Promise<HealthCheckResult> {
    return this.health.check([]);
  }

  @Get('live')
  @HealthCheck()
  live(): Promise<HealthCheckResult> { return this.health.check([]); }

  @Get('ready')
  @HealthCheck()
  ready(): Promise<HealthCheckResult> { return this.health.check([() => this.database.check()]); }
}
