import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

export class UserNotFoundException extends AppException {
  constructor(message: string = 'Usuário não encontrado.') {
    super({
      message,
      status: HttpStatus.NOT_FOUND,
    });
  }
}
