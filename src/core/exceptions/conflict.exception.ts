import { HttpStatus } from '@nestjs/common';
import { AppException, AppExceptionProps } from './app.exception';

export class ConflictException extends AppException {
  constructor(
    message: string = 'Recurso já existe.',
    fields?: AppExceptionProps['fields'],
  ) {
    super({
      message,
      status: HttpStatus.CONFLICT,
      fields,
    });
  }
}
