import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

export class UserAlreadyExistsException extends AppException {
  constructor(message: string = 'Usuário já existe com este email.') {
    super({
      message,
      status: HttpStatus.CONFLICT,
    });
  }
}
