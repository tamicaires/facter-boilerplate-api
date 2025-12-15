import { HttpStatus } from '@nestjs/common';
import { AppException, AppExceptionProps } from './app.exception';

export class ForbiddenException extends AppException {
  constructor(
    message: string = 'Acesso negado.',
    fields?: AppExceptionProps['fields'],
  ) {
    super({
      message,
      status: HttpStatus.FORBIDDEN,
      fields,
    });
  }
}
