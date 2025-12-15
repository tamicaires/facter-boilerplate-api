import { Test, TestingModule } from '@nestjs/testing';
import { LogoutUseCase } from './logout.use-case';
import { RefreshTokenService } from '../../../infra/auth/services/refresh-token.service';

describe('LogoutUseCase', () => {
  let useCase: LogoutUseCase;
  let refreshTokenService: { revoke: jest.Mock; revokeAllByUserId: jest.Mock };

  beforeEach(async () => {
    refreshTokenService = {
      revoke: jest.fn(),
      revokeAllByUserId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LogoutUseCase,
        { provide: RefreshTokenService, useValue: refreshTokenService },
      ],
    }).compile();

    useCase = module.get<LogoutUseCase>(LogoutUseCase);
  });

  describe('execute', () => {
    it('should revoke specific token when refreshToken is provided', async () => {
      const dto = { refreshToken: 'specific-token-123' };
      const userId = 'user-id-123';

      await useCase.execute(dto, userId);

      expect(refreshTokenService.revoke).toHaveBeenCalledWith(
        'specific-token-123',
      );
      expect(refreshTokenService.revokeAllByUserId).not.toHaveBeenCalled();
    });

    it('should revoke all user tokens when refreshToken is not provided', async () => {
      const dto = {};
      const userId = 'user-id-123';

      await useCase.execute(dto, userId);

      expect(refreshTokenService.revokeAllByUserId).toHaveBeenCalledWith(
        'user-id-123',
      );
      expect(refreshTokenService.revoke).not.toHaveBeenCalled();
    });

    it('should revoke all user tokens when refreshToken is undefined', async () => {
      const dto = { refreshToken: undefined };
      const userId = 'user-id-456';

      await useCase.execute(dto, userId);

      expect(refreshTokenService.revokeAllByUserId).toHaveBeenCalledWith(
        'user-id-456',
      );
      expect(refreshTokenService.revoke).not.toHaveBeenCalled();
    });
  });
});
