export interface SendMailOptions {
  to: string | string[];
  subject: string;
  template: string;
  context: Record<string, unknown>;
}

export interface MailServiceInterface {
  send(options: SendMailOptions): Promise<void>;
  verify(): Promise<boolean>;
}

export const MAIL_SERVICE = 'MAIL_SERVICE';
