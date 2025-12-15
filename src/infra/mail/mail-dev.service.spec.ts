import { MailDevService } from './mail-dev.service';
import { SendMailOptions } from './mail.interface';

describe('MailDevService', () => {
  let service: MailDevService;
  let loggerSpy: jest.SpyInstance;

  beforeEach(() => {
    service = new MailDevService();
    loggerSpy = jest.spyOn(service['logger'], 'log').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('send', () => {
    it('should log email details to console', async () => {
      const options: SendMailOptions = {
        to: 'test@example.com',
        subject: 'Test Subject',
        template: 'reset-password',
        context: { name: 'John', resetUrl: 'http://example.com/reset' },
      };

      await service.send(options);

      expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('='));
      expect(loggerSpy).toHaveBeenCalledWith('EMAIL (DEV MODE - NOT SENT)');
      expect(loggerSpy).toHaveBeenCalledWith('To: test@example.com');
      expect(loggerSpy).toHaveBeenCalledWith('Subject: Test Subject');
      expect(loggerSpy).toHaveBeenCalledWith('Template: reset-password');
    });

    it('should handle array of recipients', async () => {
      const options: SendMailOptions = {
        to: ['test1@example.com', 'test2@example.com'],
        subject: 'Test Subject',
        template: 'welcome',
        context: { name: 'John' },
      };

      await service.send(options);

      expect(loggerSpy).toHaveBeenCalledWith(
        'To: test1@example.com, test2@example.com',
      );
    });
  });

  describe('verify', () => {
    it('should always return true', async () => {
      const result = await service.verify();
      expect(result).toBe(true);
    });
  });
});
