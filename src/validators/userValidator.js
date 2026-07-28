const Joi = require('joi');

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
  status: Joi.string()
    .valid('ACTIVE', 'INACTIVE', 'BANNED')
    .required()
    .messages({
      'any.only': 'Status must be ACTIVE, INACTIVE, or BANNED',
    }),
});

const updateUserSchema = createUserSchema; // same for now

module.exports = { createUserSchema, updateUserSchema };
