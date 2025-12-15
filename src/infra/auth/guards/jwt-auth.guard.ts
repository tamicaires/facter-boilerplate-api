import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { TokenService } from '../services/token.service';

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokenService: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('Token não fornecido');
    }

    const payload = await this.verifyToken(token);
    this.attachUserToRequest(request, payload);

    return true;
  }

  private extractTokenFromHeader(request: AuthenticatedRequest): string | null {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : null;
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
