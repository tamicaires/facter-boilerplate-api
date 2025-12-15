import { registerAs } from '@nestjs/config';

export const mailConfig = registerAs('mail', () => ({
  host: process.env.MAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.MAIL_PORT || '587', 10),
  secure: process.env.MAIL_SECURE === 'true',
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
  from: {
    name: process.env.MAIL_FROM_NAME || 'Facter',
    address: process.env.MAIL_FROM_ADDRESS || 'noreply@facter.com.br',
  },
}));

export interface MailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user?: string;
    pass?: string;
  };
  from: {
    name: string;
    address: string;
  };
}
