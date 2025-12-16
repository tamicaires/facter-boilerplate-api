import { Module } from '@nestjs/common';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { AuthController } from './auth.controller';
import { LoginUseCase } from './use-cases/login.use-case';
import { RegisterUseCase } from './use-cases/register.use-case';
import { RefreshTokenUseCase } from './use-cases/refresh-token.use-case';
import { LogoutUseCase } from './use-cases/logout.use-case';
import { GetMeUseCase } from './use-cases/get-me.use-case';
import { ForgotPasswordUseCase } from './use-cases/forgot-password.use-case';
import { ResetPasswordUseCase } from './use-cases/reset-password.use-case';
import { ChangePasswordUseCase } from './use-cases/change-password.use-case';
import { SwitchCompanyUseCase } from './use-cases/switch-company.use-case';
import { GetPermissionsUseCase } from './use-cases/get-permissions.use-case';
import { PasswordService } from '../../infra/auth/services/password.service';
import { TokenService } from '../../infra/auth/services/token.service';
import { RefreshTokenService } from '../../infra/auth/services/refresh-token.service';
import { JwtAuthGuard } from '../../infra/auth/guards/jwt-auth.guard';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService): JwtModuleOptions => {
        const expiresIn = configService.get<number>('jwt.expiresIn') || 900;
        return {
          secret: configService.get<string>('jwt.secret'),
          signOptions: {
            expiresIn,
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    LoginUseCase,
    RegisterUseCase,
    RefreshTokenUseCase,
    LogoutUseCase,
    GetMeUseCase,
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
    ChangePasswordUseCase,
    SwitchCompanyUseCase,
    GetPermissionsUseCase,
    PasswordService,
    TokenService,
    RefreshTokenService,
    JwtAuthGuard,
  ],
  exports: [TokenService, PasswordService, JwtAuthGuard],
})
export class AuthModule {}
