import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController login rate limit', () => {
  let app: INestApplication;
  const authService = {
    login: jest.fn().mockResolvedValue({
      message: 'Login successful',
      access_token: 'token',
      user_pk: 'user-1',
      user_role: 'user',
    }),
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }])],
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects the 11th login request from the same IP in one minute', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'person@example.test', password: 'password' })
        .expect(200);
    }

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'person@example.test', password: 'password' })
      .expect(429);
  });
});
