import { HttpStatus } from '@nestjs/common';
import { AppException, AppExceptionProps } from './app.exception';

export class UnauthorizedException extends AppException {
  constructor(
    message: string = 'Credenciais inválidas.',
    fields?: AppExceptionProps['fields'],
  ) {
    super({
      message,
      status: HttpStatus.UNAUTHORIZED,
      fields,
    });
  }
}
