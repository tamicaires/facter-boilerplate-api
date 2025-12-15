import { HttpStatus } from '@nestjs/common';
import { AppException, AppExceptionProps } from './app.exception';

export class NotFoundException extends AppException {
  constructor(
    resource: string = 'Recurso',
    fields?: AppExceptionProps['fields'],
  ) {
    super({
      message: `${resource} não encontrado.`,
      status: HttpStatus.NOT_FOUND,
      fields,
    });
  }
}
