import { Injectable, Logger } from '@nestjs/common';
import { MailServiceInterface, SendMailOptions } from './mail.interface';

@Injectable()
export class MailDevService implements MailServiceInterface {
  private readonly logger = new Logger('MailDevService');

  send(options: SendMailOptions): Promise<void> {
    const recipients = Array.isArray(options.to)
      ? options.to.join(', ')
      : options.to;

    this.logger.log('='.repeat(50));
    this.logger.log('EMAIL (DEV MODE - NOT SENT)');
    this.logger.log('='.repeat(50));
    this.logger.log(`To: ${recipients}`);
    this.logger.log(`Subject: ${options.subject}`);
    this.logger.log(`Template: ${options.template}`);
    this.logger.log(`Context: ${JSON.stringify(options.context, null, 2)}`);
    this.logger.log('='.repeat(50));

    return Promise.resolve();
  }

  verify(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
