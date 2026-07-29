import { RequestHandler } from 'express';
import { ObjectSchema } from 'joi';
import httpStatus from 'http-status';
import ApiError from '../utils/ApiError';

type ValidatableProperty = 'body' | 'params' | 'query';

function validateRequest(schema: ObjectSchema, property: ValidatableProperty = 'body'): RequestHandler {
  return (req, _res, next) => {
    const target = req[property] as unknown;
    const { error, value } = schema.validate(target, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const messages = error.details.map((detail) => detail.message);
      return next(new ApiError(httpStatus.BAD_REQUEST, 'Validation failed', messages));
    }

    (req as unknown as Record<ValidatableProperty, unknown>)[property] = value;
    next();
  };
}

export { validateRequest };
