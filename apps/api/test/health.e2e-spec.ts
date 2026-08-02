import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createApplication } from '../src/main';

describe('HTTP foundation (e2e)', () => {
  let app: INestApplication;
  beforeAll(async () => { process.env.NEST_DB_ENABLED = 'false'; app = await createApplication(); await app.init(); });
  afterAll(async () => { await app.close(); });

  it('serves liveness and conditional readiness without opening a database connection', async () => {
    await request(app.getHttpServer()).get('/health/live').expect(200).expect(({ body }) => expect(body.status).toBe('ok'));
    await request(app.getHttpServer()).get('/health/ready').expect(200).expect(({ body }) => expect(body.info.database.enabled).toBe(false));
  });

  it('keeps API prefix errors in the safe envelope with a request ID', async () => {
    await request(app.getHttpServer()).get('/api/v1/not-found').set('x-request-id', 'test-request-123').expect(404).expect('x-request-id', 'test-request-123').expect(({ body }) => {
      expect(body).toMatchObject({ statusCode: 404, path: '/api/v1/not-found', requestId: 'test-request-123' });
    });
  });

  it('sets Helmet headers and allows only configured credentialed CORS origins', async () => {
    await request(app.getHttpServer()).get('/health').set('Origin', 'http://localhost:8000').expect(200).expect('access-control-allow-origin', 'http://localhost:8000').expect('access-control-allow-credentials', 'true').expect('x-content-type-options', 'nosniff');
    await request(app.getHttpServer()).get('/health').set('Origin', 'https://not-allowed.example').expect(200).expect(({ headers }) => expect(headers['access-control-allow-origin']).toBeUndefined());
  });
});
