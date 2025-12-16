import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { TokenService } from '../services/token.service';
import { COOKIE_NAMES } from '../../http/utils/cookie.utils';

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokenService: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Token não fornecido');
    }

    const payload = await this.verifyToken(token);
    this.attachUserToRequest(request, payload);

    return true;
  }

  private extractToken(request: AuthenticatedRequest): string | null {
    const cookies = request.cookies as Record<string, string> | undefined;
    const cookieToken = cookies?.[COOKIE_NAMES.ACCESS_TOKEN];
    if (cookieToken) return cookieToken;

    const [type, headerToken] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? headerToken : null;
  }

  private async verifyToken(
    token: string,
  ): Promise<{ sub: string; email: string }> {
    const payload = await this.tokenService.verifyAccessToken(token);

    if (!payload) {
      throw new UnauthorizedException('Token inválido');
    }

    return payload;
  }

  private attachUserToRequest(
    request: AuthenticatedRequest,
    payload: { sub: string; email: string },
  ): void {
    request.user = {
      id: payload.sub,
      email: payload.email,
    };
  }
}
