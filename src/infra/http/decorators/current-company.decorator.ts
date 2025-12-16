import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { CompanyContext } from '../../../application/company/services/company.service';

interface RequestWithCompany extends Request {
  company?: CompanyContext;
}

export const CurrentCompany = createParamDecorator(
  (data: keyof CompanyContext | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<RequestWithCompany>();
    const company = request.company;

    if (!company) {
      return null;
    }

    return data ? company[data] : company;
  },
);
