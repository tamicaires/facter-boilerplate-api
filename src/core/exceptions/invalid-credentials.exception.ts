import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

export class InvalidCredentialsException extends AppException {
  constructor(message: string = 'Email ou senha inválidos.') {
    super({
      message,
      status: HttpStatus.UNAUTHORIZED,
    });
  }
}
