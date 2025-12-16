import { Module, Global } from '@nestjs/common';
import { CompanyService } from './services/company.service';
import { CompanyGuard } from '../../infra/http/guards/company.guard';

@Global()
@Module({
  providers: [CompanyService, CompanyGuard],
  exports: [CompanyService, CompanyGuard],
})
export class CompanyModule {}
