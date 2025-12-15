import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response, Request } from 'express';
import { Prisma } from '@prisma/client';
import { AppException } from '../../../core/exceptions/app.exception';
import { ErrorCode } from '../../../core/exceptions/error-codes.enum';

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, errorResponse } = this.buildErrorResponse(exception);

    this.logError(exception, status, request);

    response.status(status).json(errorResponse);
  }

  private buildErrorResponse(exception: unknown): {
    status: number;
    errorResponse: ErrorResponse;
  } {
    // AppException (nossas exceções customizadas)
    if (exception instanceof AppException) {
      const exceptionResponse = exception.getResponse() as {
        message: string;
        fields?: Record<string, string>;
      };

      return {
        status: exception.getStatus(),
        errorResponse: {
          error: {
            code: this.statusToCode(exception.getStatus()),
            message: exceptionResponse.message,
            fields: exceptionResponse.fields,
          },
        },
      };
    }

    // HttpException (NestJS built-in)
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      let message = 'Ocorreu um erro.';
      let fields: Record<string, string> | undefined;

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const res = exceptionResponse as Record<string, unknown>;
        message = (res.message as string) || message;
        fields = res.fields as Record<string, string>;
      }

      return {
        status,
        errorResponse: {
          error: {
            code: this.statusToCode(status),
            message,
            fields,
          },
        },
      };
    }

    // Prisma errors
    if (this.isPrismaError(exception)) {
      return this.handlePrismaError(exception);
    }

    // Unknown errors
    const message =
      exception instanceof Error
        ? exception.message
        : 'Erro interno do servidor.';

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      errorResponse: {
        error: {
          code: ErrorCode.INTERNAL_ERROR,
          message: this.isProduction() ? 'Erro interno do servidor.' : message,
        },
      },
    };
  }

  private handlePrismaError(exception: Prisma.PrismaClientKnownRequestError): {
    status: number;
    errorResponse: ErrorResponse;
  } {
    switch (exception.code) {
      case 'P2002': {
        // Unique constraint violation
        const target = exception.meta?.target as string[] | undefined;
        const field = target?.[0] || 'campo';
        return {
          status: HttpStatus.CONFLICT,
          errorResponse: {
            error: {
              code: ErrorCode.ENTITY_ALREADY_EXISTS,
              message: `Este ${field} já está em uso.`,
            },
          },
        };
      }

      case 'P2025':
        // Record not found
        return {
          status: HttpStatus.NOT_FOUND,
          errorResponse: {
            error: {
              code: ErrorCode.ENTITY_NOT_FOUND,
              message: 'Registro não encontrado.',
            },
          },
        };

      case 'P2003':
        // Foreign key constraint failed
        return {
          status: HttpStatus.BAD_REQUEST,
          errorResponse: {
            error: {
              code: ErrorCode.INVALID_OPERATION,
              message: 'Operação inválida. Verifique os dados relacionados.',
            },
          },
        };

      case 'P2014':
        // Invalid relation reference
        return {
          status: HttpStatus.BAD_REQUEST,
          errorResponse: {
            error: {
              code: ErrorCode.INVALID_OPERATION,
              message: 'Referência inválida.',
            },
          },
        };

      default:
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          errorResponse: {
            error: {
              code: ErrorCode.DATABASE_ERROR,
              message: 'Erro ao processar operação no banco de dados.',
            },
          },
        };
    }
  }

  private logError(exception: unknown, status: number, request: Request): void {
    const context = {
      path: request.url,
      method: request.method,
      statusCode: status,
    };

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} - ${status}`,
        exception instanceof Error ? exception.stack : undefined,
        context,
      );
    } else if (status >= 400) {
      this.logger.warn(`${request.method} ${request.url} - ${status}`, context);
    }
  }

  private isPrismaError(
    exception: unknown,
  ): exception is Prisma.PrismaClientKnownRequestError {
    return (
      typeof exception === 'object' &&
      exception !== null &&
      'code' in exception &&
      typeof (exception as { code: unknown }).code === 'string' &&
      (exception as { code: string }).code.startsWith('P')
    );
  }

  private statusToCode(status: number): string {
    const mapping: Record<number, string> = {
      400: ErrorCode.INVALID_INPUT,
      401: ErrorCode.UNAUTHORIZED,
      403: ErrorCode.FORBIDDEN,
      404: ErrorCode.ENTITY_NOT_FOUND,
      409: ErrorCode.ENTITY_ALREADY_EXISTS,
      422: ErrorCode.BUSINESS_RULE_VIOLATION,
      500: ErrorCode.INTERNAL_ERROR,
    };

    return mapping[status] || ErrorCode.INTERNAL_ERROR;
  }

  private isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  }
}
