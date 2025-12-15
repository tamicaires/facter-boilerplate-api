import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

export class TokenExpiredException extends AppException {
  constructor(message: string = 'Token expirado ou inválido.') {
    super({
      message,
      status: HttpStatus.UNAUTHORIZED,
    });
  }
}
