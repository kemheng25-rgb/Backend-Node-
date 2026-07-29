import Joi from 'joi';

const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.empty': 'Email is required',
    'string.email': 'Invalid email format',
  }),
  password: Joi.string().required().messages({
    'string.empty': 'Password is required',
  }),
});

const otpCodeSchema = Joi.string()
  .length(6)
  .pattern(/^\d+$/)
  .required()
  .description('6-digit one-time code emailed to the user')
  .messages({
    'string.length': 'Code must be 6 digits',
    'string.pattern.base': 'Code must be 6 digits',
  });

const verifyLoginOtpSchema = Joi.object({
  email: Joi.string().email().required(),
  code: otpCodeSchema,
});

const verifyEmailSchema = Joi.object({
  email: Joi.string().email().required(),
  code: otpCodeSchema,
});

const resendVerificationSchema = Joi.object({
  email: Joi.string().email().required(),
});

export { loginSchema, verifyLoginOtpSchema, verifyEmailSchema, resendVerificationSchema };
