import { HttpStatus } from '@nestjs/common';
import { AppException, AppExceptionProps } from './app.exception';

export class BadRequestException extends AppException {
  constructor(
    message: string = 'Requisição inválida.',
    fields?: AppExceptionProps['fields'],
  ) {
    super({
      message,
      status: HttpStatus.BAD_REQUEST,
      fields,
    });
  }
}
