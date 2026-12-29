import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { GenresModule } from './genres/genres.module';
import { MoviesModule } from './movies/movies.module';
import { RatingsModule } from './ratings/ratings.module';
import { UsersModule } from './users/users.module';
import { WatchlistModule } from './watchlist/watchlist.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';

@Module({
  // DataSource
  imports: [
    AuthModule,
    GenresModule,
    MoviesModule,
    RatingsModule,
    UsersModule,
    WatchlistModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath:
        process.env.NODE_ENV === 'test'
          ? '.env.development.local'
          : '.env',
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const limit = Number(config.get<string>('AUTH_LOGIN_RATE_LIMIT') ?? '10');
        if (!Number.isSafeInteger(limit) || limit < 1) {
          throw new Error('AUTH_LOGIN_RATE_LIMIT must be a positive integer');
        }

        return { throttlers: [{ ttl: 60_000, limit }] };
      },
    }),

    // DataSource
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (config: ConfigService) => {
        const isTest = process.env.NODE_ENV === 'test';
        const host = isTest
          ? (config.get<string>('DB_HOST') ?? '127.0.0.1')
          : config.getOrThrow<string>('DB_HOST');
        const database = config.getOrThrow<string>('DB_DATABASE');
        const port = isTest
          ? Number(
              config.get<string>('DB_PUBLISH_PORT') ??
                config.get<string>('DB_PORT') ??
                '5432',
            )
          : Number(config.getOrThrow<string>('DB_PORT'));

        if (isTest) {
          const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
          const expectedTestDatabase = config.get<string>('E2E_TEST_DB_NAME');

          if (
            !localHosts.has(host) ||
            !expectedTestDatabase ||
            database !== expectedTestDatabase
          ) {
            throw new Error(
              'E2E tests require a local database matching E2E_TEST_DB_NAME',
            );
          }
        }

        return {
          type: 'postgres' as const,
          host,
          port,
          username: config.getOrThrow<string>('DB_USERNAME'),
          password: config.get<string>('DB_PASSWORD') ?? '',
          database,

          autoLoadEntities: true,
          synchronize: false,
        };
      },
    }),
  ],

  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
