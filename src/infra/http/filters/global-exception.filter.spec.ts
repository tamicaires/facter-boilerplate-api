import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus, HttpException, ArgumentsHost } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';
import { AppException } from '../../../core/exceptions/app.exception';
import { NotFoundException } from '../../../core/exceptions/not-found.exception';
import { ErrorCode } from '../../../core/exceptions/error-codes.enum';

describe('GlobalExceptionFilter', () => {
  let filter: GlobalExceptionFilter;

  const mockJson = jest.fn();
  const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
  const mockGetResponse = jest.fn().mockReturnValue({ status: mockStatus });
  const mockGetRequest = jest.fn().mockReturnValue({
    url: '/test',
    method: 'GET',
  });
  const mockHttpArgumentsHost = jest.fn().mockReturnValue({
    getResponse: mockGetResponse,
    getRequest: mockGetRequest,
  });
  const mockArgumentsHost = {
    switchToHttp: mockHttpArgumentsHost,
  } as unknown as ArgumentsHost;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GlobalExceptionFilter],
    }).compile();

    filter = module.get<GlobalExceptionFilter>(GlobalExceptionFilter);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  describe('AppException handling', () => {
    it('should handle NotFoundException', () => {
      const exception = new NotFoundException('Usuário');

      filter.catch(exception, mockArgumentsHost);

      expect(mockStatus).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(mockJson).toHaveBeenCalledWith({
        error: {
          code: ErrorCode.ENTITY_NOT_FOUND,
          message: 'Usuário não encontrado.',
          fields: undefined,
        },
      });
    });

    it('should handle AppException with fields', () => {
      const exception = new AppException({
        message: 'Dados inválidos.',
        status: HttpStatus.BAD_REQUEST,
        fields: { email: 'Email inválido' },
      });

      filter.catch(exception, mockArgumentsHost);

      expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockJson).toHaveBeenCalledWith({
        error: {
          code: ErrorCode.INVALID_INPUT,
          message: 'Dados inválidos.',
          fields: { email: 'Email inválido' },
        },
      });
    });
  });

  describe('HttpException handling', () => {
    it('should handle standard HttpException', () => {
      const exception = new HttpException('Forbidden', HttpStatus.FORBIDDEN);

      filter.catch(exception, mockArgumentsHost);

      expect(mockStatus).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
      expect(mockJson).toHaveBeenCalledWith({
        error: {
          code: ErrorCode.FORBIDDEN,
          message: 'Forbidden',
          fields: undefined,
        },
      });
    });
  });

  describe('Unknown error handling', () => {
    it('should handle unknown errors', () => {
      const exception = new Error('Something went wrong');

      filter.catch(exception, mockArgumentsHost);

      expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          error: expect.objectContaining({
            code: ErrorCode.INTERNAL_ERROR,
          }),
        }),
      );
    });
  });
});
