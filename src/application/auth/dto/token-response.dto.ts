export class MembershipDto {
  id: string;
  companyId: string;
  companyName: string;
  role: string;
  isOwner: boolean;
}

export class UserResponseDto {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  memberships: MembershipDto[];
}

export class TokenResponseDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserResponseDto;
}
