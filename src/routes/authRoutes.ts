import { Router } from 'express';
import authController from '../controllers/authController';
import { defineRoute } from '../utils/apiRegistry';
import { authLimiter } from '../middlewares/rateLimiter';
import {
  loginSchema,
  verifyLoginOtpSchema,
  verifyEmailSchema,
  resendVerificationSchema,
} from '../validators/authValidator';

const router = Router();

defineRoute(router, {
  method: 'post',
  path: '/login',
  fullPath: '/api/v1/auth/login',
  summary: 'Step 1 of login: verify email/password, email a one-time code',
  tags: ['Auth'],
  extraMiddleware: [authLimiter],
  bodySchema: loginSchema,
  responses: {
    200: { description: 'Credentials valid, OTP emailed', schemaRef: '#/components/schemas/OtpRequiredResponse' },
    400: { description: 'Validation failed', schemaRef: '#/components/schemas/ErrorResponse' },
    401: { description: 'Invalid email or password', schemaRef: '#/components/schemas/ErrorResponse' },
    403: { description: 'Email not verified', schemaRef: '#/components/schemas/ErrorResponse' },
    429: { description: 'Too many login attempts' },
  },
  handler: authController.login,
});

defineRoute(router, {
  method: 'post',
  path: '/verify-login-otp',
  fullPath: '/api/v1/auth/verify-login-otp',
  summary: 'Step 2 of login: verify the emailed code and receive a JWT',
  tags: ['Auth'],
  extraMiddleware: [authLimiter],
  bodySchema: verifyLoginOtpSchema,
  responses: {
    200: { description: 'Login successful', schemaRef: '#/components/schemas/LoginResponse' },
    400: { description: 'No active code, expired, or too many attempts', schemaRef: '#/components/schemas/ErrorResponse' },
    401: { description: 'Invalid email or wrong code', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: authController.verifyLoginOtp,
});

defineRoute(router, {
  method: 'post',
  path: '/verify-email',
  fullPath: '/api/v1/auth/verify-email',
  summary: 'Verify a new account’s email using the code sent at registration',
  tags: ['Auth'],
  extraMiddleware: [authLimiter],
  bodySchema: verifyEmailSchema,
  responses: {
    200: { description: 'Email verified', schemaRef: '#/components/schemas/UserResponseEnvelope' },
    400: { description: 'No active code, expired, or too many attempts', schemaRef: '#/components/schemas/ErrorResponse' },
    401: { description: 'Wrong code', schemaRef: '#/components/schemas/ErrorResponse' },
    404: { description: 'No account found for this email', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: authController.verifyEmail,
});

defineRoute(router, {
  method: 'post',
  path: '/resend-verification',
  fullPath: '/api/v1/auth/resend-verification',
  summary: 'Resend the email verification code',
  tags: ['Auth'],
  extraMiddleware: [authLimiter],
  bodySchema: resendVerificationSchema,
  responses: {
    200: { description: 'Verification code resent', schemaRef: '#/components/schemas/MessageResponse' },
    400: { description: 'Email already verified', schemaRef: '#/components/schemas/ErrorResponse' },
    404: { description: 'No account found for this email', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: authController.resendVerification,
});

export default router;
