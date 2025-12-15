import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';
import { MailDevService } from './mail-dev.service';
import { MAIL_SERVICE, MailServiceInterface } from './mail.interface';
import { mailConfig } from '../../config/mail.config';

const MailServiceProvider = {
  provide: MAIL_SERVICE,
  useFactory: (configService: ConfigService): MailServiceInterface => {
    const isDev = configService.get('NODE_ENV') === 'development';
    const hasMailConfig = !!configService.get('mail.auth.user');

    if (isDev && !hasMailConfig) {
      return new MailDevService();
    }
    return new MailService(configService);
  },
  inject: [ConfigService],
};

@Global()
@Module({
  imports: [ConfigModule.forFeature(mailConfig)],
  providers: [MailServiceProvider],
  exports: [MAIL_SERVICE],
})
export class MailModule {}
