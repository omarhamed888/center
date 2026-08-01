import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthModule } from './health.module';

describe('HealthController', () => {
  it('returns an operational health result without a database connection', async () => {
    const module = await Test.createTestingModule({ imports: [HealthModule] }).compile();
    const controller = module.get(HealthController);

    await expect(controller.check()).resolves.toMatchObject({ status: 'ok' });
  });
});
