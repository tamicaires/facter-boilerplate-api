import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { UserNotFoundException } from '../../../core/exceptions';
import { UserResponseDto, MembershipDto } from '../dto/token-response.dto';

interface UserWithMemberships {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  memberships: Array<{
    id: string;
    companyId: string;
    isOwner: boolean;
    company: { name: string };
    role: { name: string };
  }>;
}

@Injectable()
export class GetMeUseCase {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string): Promise<UserResponseDto> {
    const user = await this.fetchUserWithMemberships(userId);
    return this.buildUserResponse(user);
  }

  private async fetchUserWithMemberships(
    userId: string,
  ): Promise<UserWithMemberships> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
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

    if (!user) {
      throw new UserNotFoundException();
    }

    return user;
  }

  private buildUserResponse(user: UserWithMemberships): UserResponseDto {
    const memberships = this.mapMemberships(user.memberships);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      memberships,
    };
  }

  private mapMemberships(
    memberships: UserWithMemberships['memberships'],
  ): MembershipDto[] {
    return memberships.map((m) => ({
      id: m.id,
      companyId: m.companyId,
      companyName: m.company.name,
      role: m.role.name,
      isOwner: m.isOwner,
    }));
  }
}
