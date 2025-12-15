import { HttpStatus } from '@nestjs/common';
import { AppException, AppExceptionProps } from './app.exception';

export class ValidationException extends AppException {
  constructor(fields: AppExceptionProps['fields']) {
    super({
      message: 'Dados inválidos.',
      status: HttpStatus.BAD_REQUEST,
      fields,
    });
  }
}
