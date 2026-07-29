import Joi from 'joi';

const createUserSchema = Joi.object({
  name: Joi.string().min(2).max(100).required().messages({
    'string.empty': 'Name is required',
    'string.min': 'Name must be at least 2 characters',
    'string.max': 'Name must not exceed 100 characters',
  }),
  email: Joi.string().email().max(150).required().messages({
    'string.empty': 'Email is required',
    'string.email': 'Invalid email format',
  }),
  phone: Joi.string()
    .pattern(/^\+?[1-9]\d{1,14}$/)
    .required()
    .messages({
      'string.empty': 'Phone is required',
      'string.pattern.base': 'Invalid phone number',
    }),
  age: Joi.number().integer().min(0).max(150).required().messages({
    'number.base': 'Age must be a number',
    'number.min': 'Age cannot be negative',
    'number.max': 'Age must be ≤ 150',
  }),
  status: Joi.string().valid('ACTIVE', 'INACTIVE', 'BANNED').required().messages({
    'any.only': 'Status must be ACTIVE, INACTIVE, or BANNED',
  }),
  password: Joi.string().min(8).max(200).required().messages({
    'string.empty': 'Password is required',
    'string.min': 'Password must be at least 8 characters',
  }),
});

// PUT allows a partial replacement of any subset of fields, unlike create where all are mandatory.
const updateUserSchema = createUserSchema
  .fork(['name', 'email', 'phone', 'age', 'status', 'password'], (schema) => schema.optional())
  .min(1)
  .messages({
    'object.min': 'At least one field must be provided',
  });

const idParamSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'id must be a positive integer',
    'number.positive': 'id must be a positive integer',
  }),
});

const listQuerySchema = Joi.object({
  status: Joi.string().valid('ACTIVE', 'INACTIVE', 'BANNED').messages({
    'any.only': 'Status must be ACTIVE, INACTIVE, or BANNED',
  }),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

export { createUserSchema, updateUserSchema, idParamSchema, listQuerySchema };
