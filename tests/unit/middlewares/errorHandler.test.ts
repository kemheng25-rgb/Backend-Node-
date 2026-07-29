import httpStatus from 'http-status';
import { Request, Response, NextFunction } from 'express';
import { errorHandler } from '../../../src/middlewares/errorHandler';
import ApiError from '../../../src/utils/ApiError';
import logger from '../../../src/utils/logger';

jest.mock('../../../src/utils/logger', () => ({
  warn: jest.fn(),
  error: jest.fn(),
}));

describe('errorHandler', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    req = {};
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
  });

  test('should log operational errors at warn level and respond with their status/message', () => {
    const err = new ApiError(httpStatus.NOT_FOUND, 'User not found');

    errorHandler(err, req as Request, res as Response, next);

    expect(logger.warn).toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(httpStatus.NOT_FOUND);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: httpStatus.NOT_FOUND, message: 'User not found' })
    );
  });

  test('should log non-operational errors at error level and mask the message with a generic 500', () => {
    const err = new Error('something exploded unexpectedly');

    errorHandler(err, req as Request, res as Response, next);

    expect(logger.error).toHaveBeenCalledWith('Unexpected error:', err);
    expect(res.status).toHaveBeenCalledWith(httpStatus.INTERNAL_SERVER_ERROR);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: httpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' })
    );
  });

  test('should include the errors array in the response when present', () => {
    const err = new ApiError(httpStatus.BAD_REQUEST, 'Validation failed', ['name is required']);

    errorHandler(err, req as Request, res as Response, next);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ errors: ['name is required'] })
    );
  });
});
