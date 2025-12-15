import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

describe('TransformInterceptor', () => {
  let interceptor: TransformInterceptor<any>;

  beforeEach(() => {
    interceptor = new TransformInterceptor();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('intercept', () => {
    const mockExecutionContext = {} as ExecutionContext;

    it('should wrap response in data object', (done) => {
      const mockData = { id: 1, name: 'Test' };
      const mockCallHandler: CallHandler = {
        handle: () => of(mockData),
      };

      interceptor
        .intercept(mockExecutionContext, mockCallHandler)
        .subscribe((result) => {
          expect(result).toEqual({ data: mockData });
          done();
        });
    });

    it('should not wrap if already has data property', (done) => {
      const mockData = {
        data: { id: 1, name: 'Test' },
        meta: { total: 100 },
      };
      const mockCallHandler: CallHandler = {
        handle: () => of(mockData),
      };

      interceptor
        .intercept(mockExecutionContext, mockCallHandler)
        .subscribe((result) => {
          expect(result).toEqual(mockData);
          done();
        });
    });

    it('should wrap array response', (done) => {
      const mockData = [{ id: 1 }, { id: 2 }];
      const mockCallHandler: CallHandler = {
        handle: () => of(mockData),
      };

      interceptor
        .intercept(mockExecutionContext, mockCallHandler)
        .subscribe((result) => {
          expect(result).toEqual({ data: mockData });
          done();
        });
    });

    it('should wrap primitive response', (done) => {
      const mockData = 'Hello World';
      const mockCallHandler: CallHandler = {
        handle: () => of(mockData),
      };

      interceptor
        .intercept(mockExecutionContext, mockCallHandler)
        .subscribe((result) => {
          expect(result).toEqual({ data: mockData });
          done();
        });
    });

    it('should wrap null response', (done) => {
      const mockCallHandler: CallHandler = {
        handle: () => of(null),
      };

      interceptor
        .intercept(mockExecutionContext, mockCallHandler)
        .subscribe((result) => {
          expect(result).toEqual({ data: null });
          done();
        });
    });
  });
});
