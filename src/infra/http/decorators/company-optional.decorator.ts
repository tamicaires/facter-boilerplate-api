import { SetMetadata } from '@nestjs/common';
import { COMPANY_OPTIONAL_KEY } from '../guards/company.guard';

export const CompanyOptional = () => SetMetadata(COMPANY_OPTIONAL_KEY, true);
