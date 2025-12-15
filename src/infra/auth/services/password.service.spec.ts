import { Test, TestingModule } from '@nestjs/testing';
import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('hash', () => {
    it('should hash a password', async () => {
      const password = 'Test@123';
      const hash = await service.hash(password);

      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(50);
    });

    it('should generate different hashes for same password', async () => {
      const password = 'Test@123';
      const hash1 = await service.hash(password);
      const hash2 = await service.hash(password);

      expect(hash1).not.toBe(hash2);
    });
  });

  describe('compare', () => {
    it('should return true for matching password', async () => {
      const password = 'Test@123';
      const hash = await service.hash(password);

      const result = await service.compare(password, hash);

      expect(result).toBe(true);
    });

    it('should return false for non-matching password', async () => {
      const password = 'Test@123';
      const hash = await service.hash(password);

      const result = await service.compare('WrongPassword', hash);

      expect(result).toBe(false);
    });
  });

  describe('validate', () => {
    it('should pass for valid password', () => {
      const result = service.validate('Test@123');

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail for short password', () => {
      const result = service.validate('Te@1');

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Senha deve ter no mínimo 8 caracteres');
    });

    it('should fail for password without uppercase', () => {
      const result = service.validate('test@123');

      expect(result.valid).toBe(false);
      expect(result.errors).toContain(
        'Senha deve ter pelo menos uma letra maiúscula',
      );
    });

    it('should fail for password without lowercase', () => {
      const result = service.validate('TEST@123');

      expect(result.valid).toBe(false);
      expect(result.errors).toContain(
        'Senha deve ter pelo menos uma letra minúscula',
      );
    });

    it('should fail for password without number', () => {
      const result = service.validate('TestTest');

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Senha deve ter pelo menos um número');
    });

    it('should return multiple errors', () => {
      const result = service.validate('abc');

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
    });
  });
});
