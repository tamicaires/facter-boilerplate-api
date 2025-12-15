import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import * as fs from 'fs';
import * as path from 'path';
import { MailServiceInterface, SendMailOptions } from './mail.interface';
import { MailConfig } from '../../config/mail.config';

type TemplateFunction = (context: Record<string, unknown>) => string;

@Injectable()
export class MailService implements MailServiceInterface {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;
  private templates: Map<string, TemplateFunction> = new Map();

  constructor(private readonly configService: ConfigService) {
    this.initializeTransporter();
    this.loadTemplates();
  }

  private initializeTransporter(): void {
    const mailConfig = this.configService.get<MailConfig>('mail');

    if (!mailConfig) {
      this.logger.warn('Mail configuration not found');
      return;
    }

    const authConfig = mailConfig.auth.user
      ? {
          user: mailConfig.auth.user,
          pass: mailConfig.auth.pass,
        }
      : undefined;

    this.transporter = nodemailer.createTransport({
      host: mailConfig.host,
      port: mailConfig.port,
      secure: mailConfig.secure,
      auth: authConfig,
    });
  }

  private loadTemplates(): void {
    const templatesDir = path.join(__dirname, 'templates');

    if (!fs.existsSync(templatesDir)) {
      this.logger.warn('Templates directory not found');
      return;
    }

    const files = fs.readdirSync(templatesDir);

    for (const file of files) {
      if (file.endsWith('.hbs')) {
        const templateName = file.replace('.hbs', '');
        const templatePath = path.join(templatesDir, file);
        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        this.templates.set(templateName, this.compileTemplate(templateContent));
      }
    }

    this.logger.log(`Loaded ${this.templates.size} email templates`);
  }

  private compileTemplate(content: string): TemplateFunction {
    return (context: Record<string, unknown>) => {
      let result = content;
      for (const [key, value] of Object.entries(context)) {
        const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
        result = result.replace(regex, String(value));
      }
      return result;
    };
  }

  async send(options: SendMailOptions): Promise<void> {
    const mailConfig = this.configService.get<MailConfig>('mail');

    if (!mailConfig) {
      throw new Error('Mail configuration not found');
    }

    const template = this.templates.get(options.template);

    if (!template) {
      this.logger.error(`Template "${options.template}" not found`);
      throw new Error(`Email template "${options.template}" not found`);
    }

    const html = template(options.context);
    const recipients = Array.isArray(options.to)
      ? options.to.join(', ')
      : options.to;

    try {
      await this.transporter.sendMail({
        from: `"${mailConfig.from.name}" <${mailConfig.from.address}>`,
        to: recipients,
        subject: options.subject,
        html,
      });

      this.logger.log(`Email sent to ${recipients}: ${options.subject}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Failed to send email: ${errorMessage}`);
      throw error;
    }
  }

  async verify(): Promise<boolean> {
    try {
      await this.transporter.verify();
      return true;
    } catch {
      return false;
    }
  }
}
