import { Router } from 'express';
import userController from '../controllers/userController';
import { defineRoute } from '../utils/apiRegistry';
import { createUserSchema, updateUserSchema, idParamSchema, listQuerySchema } from '../validators/userValidator';

const router = Router();

defineRoute(router, {
  method: 'post',
  path: '/',
  fullPath: '/api/v1/users',
  summary: 'Create a new user (registration — no auth required)',
  tags: ['Users'],
  bodySchema: createUserSchema,
  responses: {
    201: { description: 'User created', schemaRef: '#/components/schemas/UserResponseEnvelope' },
    400: { description: 'Validation failed', schemaRef: '#/components/schemas/ErrorResponse' },
    409: { description: 'Email already exists', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: userController.create,
});

defineRoute(router, {
  method: 'get',
  path: '/',
  fullPath: '/api/v1/users',
  summary: 'Get all users (optionally filter by status, paginated)',
  tags: ['Users'],
  querySchema: listQuerySchema,
  responses: {
    200: { description: 'Paginated list of users', schemaRef: '#/components/schemas/PaginatedUsers' },
    400: { description: 'Invalid query parameters', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: userController.findAll,
});

defineRoute(router, {
  method: 'get',
  path: '/:id',
  fullPath: '/api/v1/users/{id}',
  summary: 'Get a user by ID',
  tags: ['Users'],
  paramsSchema: idParamSchema,
  responses: {
    200: { description: 'User found', schemaRef: '#/components/schemas/UserResponseEnvelope' },
    400: { description: 'Invalid id', schemaRef: '#/components/schemas/ErrorResponse' },
    404: { description: 'User not found', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: userController.findById,
});

defineRoute(router, {
  method: 'put',
  path: '/:id',
  fullPath: '/api/v1/users/{id}',
  summary: 'Update a user (requires authentication)',
  tags: ['Users'],
  auth: true,
  paramsSchema: idParamSchema,
  bodySchema: updateUserSchema,
  responses: {
    200: { description: 'User updated', schemaRef: '#/components/schemas/UserResponseEnvelope' },
    400: { description: 'Validation failed', schemaRef: '#/components/schemas/ErrorResponse' },
    401: { description: 'Missing or invalid token', schemaRef: '#/components/schemas/ErrorResponse' },
    404: { description: 'User not found', schemaRef: '#/components/schemas/ErrorResponse' },
    409: { description: 'Email already exists', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: userController.update,
});

defineRoute(router, {
  method: 'delete',
  path: '/:id',
  fullPath: '/api/v1/users/{id}',
  summary: 'Delete a user (requires authentication)',
  tags: ['Users'],
  auth: true,
  paramsSchema: idParamSchema,
  responses: {
    204: { description: 'User deleted' },
    401: { description: 'Missing or invalid token', schemaRef: '#/components/schemas/ErrorResponse' },
    404: { description: 'User not found', schemaRef: '#/components/schemas/ErrorResponse' },
  },
  handler: userController.delete,
});

export default router;
