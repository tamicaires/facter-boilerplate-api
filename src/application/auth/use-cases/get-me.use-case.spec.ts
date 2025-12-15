import { Test, TestingModule } from '@nestjs/testing';
import { GetMeUseCase } from './get-me.use-case';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { UserNotFoundException } from '../../../core/exceptions';

describe('GetMeUseCase', () => {
  let useCase: GetMeUseCase;
  let prismaService: { user: { findUnique: jest.Mock } };

  const mockUser = {
    id: 'user-id-123',
    email: 'test@example.com',
    name: 'Test User',
    avatar: 'https://example.com/avatar.jpg',
    memberships: [
      {
        id: 'membership-id-1',
        companyId: 'company-id-1',
        isOwner: true,
        company: { name: 'Test Company' },
        role: { name: 'owner' },
      },
    ],
  };

  beforeEach(async () => {
    prismaService = {
      user: {
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetMeUseCase,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    useCase = module.get<GetMeUseCase>(GetMeUseCase);
  });

  describe('execute', () => {
    it('should return user data with memberships', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await useCase.execute('user-id-123');

      expect(result).toEqual({
        id: 'user-id-123',
        email: 'test@example.com',
        name: 'Test User',
        avatar: 'https://example.com/avatar.jpg',
        memberships: [
          {
            id: 'membership-id-1',
            companyId: 'company-id-1',
            companyName: 'Test Company',
            role: 'owner',
            isOwner: true,
          },
        ],
      });
    });

    it('should throw UserNotFoundException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(useCase.execute('nonexistent-id')).rejects.toThrow(
        UserNotFoundException,
      );
    });

    it('should query user with active memberships only', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);

      await useCase.execute('user-id-123');

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-id-123' },
        include: {
          memberships: {
            where: { isActive: true },
            include: {
              company: true,
              role: true,
            },
          },
        },
      });
    });

    it('should return user with multiple memberships', async () => {
      const userWithMultipleMemberships = {
        ...mockUser,
        memberships: [
          ...mockUser.memberships,
          {
            id: 'membership-id-2',
            companyId: 'company-id-2',
            isOwner: false,
            company: { name: 'Another Company' },
            role: { name: 'member' },
          },
        ],
      };

      prismaService.user.findUnique.mockResolvedValue(
        userWithMultipleMemberships,
      );

      const result = await useCase.execute('user-id-123');

      expect(result.memberships).toHaveLength(2);
      expect(result.memberships[1]).toEqual({
        id: 'membership-id-2',
        companyId: 'company-id-2',
        companyName: 'Another Company',
        role: 'member',
        isOwner: false,
      });
    });

    it('should return user with empty memberships array', async () => {
      const userWithNoMemberships = {
        ...mockUser,
        memberships: [],
      };

      prismaService.user.findUnique.mockResolvedValue(userWithNoMemberships);

      const result = await useCase.execute('user-id-123');

      expect(result.memberships).toHaveLength(0);
    });

    it('should return null avatar when user has no avatar', async () => {
      const userWithNoAvatar = {
        ...mockUser,
        avatar: null,
      };

      prismaService.user.findUnique.mockResolvedValue(userWithNoAvatar);

      const result = await useCase.execute('user-id-123');

      expect(result.avatar).toBeNull();
    });
  });
});
