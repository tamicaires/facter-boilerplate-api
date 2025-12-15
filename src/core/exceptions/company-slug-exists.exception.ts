import { HttpStatus } from '@nestjs/common';
import { AppException } from './app.exception';

export class CompanySlugExistsException extends AppException {
  constructor(message: string = 'Já existe uma empresa com este slug.') {
    super({
      message,
      status: HttpStatus.CONFLICT,
    });
  }
}
