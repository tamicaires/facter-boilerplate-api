import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma/prisma.service';
import { PasswordService } from '../../../infra/auth/services/password.service';
import {
  BadRequestException,
  UserNotFoundException,
} from '../../../core/exceptions';
import { ChangePasswordDto } from '../dto';

interface UserWithPassword {
  id: string;
  password: string;
}

@Injectable()
export class ChangePasswordUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async execute(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.findUser(userId);
    await this.validateCurrentPassword(dto.currentPassword, user.password);
    const hashedPassword = await this.prepareNewPassword(dto.newPassword);
    await this.updatePassword(userId, hashedPassword);
  }

  private async findUser(userId: string): Promise<UserWithPassword> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user) {
      throw new UserNotFoundException();
    }

    return user;
  }

  private async validateCurrentPassword(
    currentPassword: string,
    hashedPassword: string,
  ): Promise<void> {
    const isValid = await this.passwordService.compare(
      currentPassword,
      hashedPassword,
    );

    if (!isValid) {
      throw new BadRequestException('Senha atual incorreta');
    }
  }

  private async prepareNewPassword(password: string): Promise<string> {
    return this.passwordService.hash(password);
  }

  private async updatePassword(
    userId: string,
    hashedPassword: string,
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });
  }
}
