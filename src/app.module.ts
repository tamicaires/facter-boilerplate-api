import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './infra/database/prisma/prisma.module';
import { MailModule } from './infra/mail/mail.module';
import { AuthModule } from './application/auth/auth.module';
import { CompanyModule } from './application/company/company.module';
import { CaslModule } from './infra/auth/casl/casl.module';
import { CacheModule } from './infra/cache/cache.module';
import { configLoad, validateEnv } from './config';
import { GlobalExceptionFilter } from './infra/http/filters';
import { TransformInterceptor } from './infra/http/interceptors';

validateEnv();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: configLoad,
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        throttlers: [
          {
            name: 'default',
            ttl: configService.get<number>('throttle.global.ttl') || 60000,
            limit: configService.get<number>('throttle.global.limit') || 100,
          },
          {
            name: 'auth',
            ttl: configService.get<number>('throttle.auth.ttl') || 60000,
            limit: configService.get<number>('throttle.auth.limit') || 5,
          },
          {
            name: 'forgot-password',
            ttl:
              configService.get<number>('throttle.forgotPassword.ttl') ||
              300000,
            limit:
              configService.get<number>('throttle.forgotPassword.limit') || 3,
          },
        ],
      }),
      inject: [ConfigService],
    }),
    PrismaModule,
    MailModule,
    CacheModule,
    AuthModule,
    CompanyModule,
    CaslModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformInterceptor,
    },
  ],
})
export class AppModule {}
