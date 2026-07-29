import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';

import config from './config/environment';
import { connectDatabase } from './config/database';
import { errorHandler } from './middlewares/errorHandler';
import { apiLimiter } from './middlewares/rateLimiter';
import ApiError from './utils/ApiError';
import logger from './utils/logger';
import registerRoutes from './routes';
import { buildOpenApiPaths } from './utils/buildOpenApiPaths';
import httpStatus from 'http-status';

// ──────────────────────────────────────────────
// Express App Setup
// ──────────────────────────────────────────────
const app = express();

// Security & parsing
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate limiting (disabled in tests so the suite isn't flaky/throttled)
if (config.nodeEnv !== 'test') {
  app.use(apiLimiter);
}

// Request logging
if (config.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// ──────────────────────────────────────────────
// Swagger / OpenAPI — built entirely from route metadata registered via
// defineRoute() (see utils/apiRegistry.ts), which derives request schemas
// directly from the same Joi validators used at runtime. No file scanning,
// no hand-written per-route docs to fall out of sync.
// ──────────────────────────────────────────────
const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Demo API',
    version: '1.0.0',
    description: 'REST API for User management – Node.js + Express',
    contact: { name: 'Developer', email: 'dev@example.com' },
  },
  servers: [{ url: `http://localhost:${config.port}` }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      UserResponse: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          email: { type: 'string' },
          phone: { type: 'string' },
          age: { type: 'integer' },
          status: { type: 'string' },
          emailVerified: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      UserResponseEnvelope: {
        type: 'object',
        properties: {
          data: { $ref: '#/components/schemas/UserResponse' },
        },
      },
      PaginatedUsers: {
        type: 'object',
        properties: {
          data: { type: 'array', items: { $ref: '#/components/schemas/UserResponse' } },
          meta: {
            type: 'object',
            properties: {
              page: { type: 'integer' },
              limit: { type: 'integer' },
              total: { type: 'integer' },
              totalPages: { type: 'integer' },
            },
          },
        },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            properties: {
              token: { type: 'string' },
              user: { $ref: '#/components/schemas/UserResponse' },
            },
          },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          status: { type: 'integer' },
          message: { type: 'string' },
          errors: { type: 'array', items: { type: 'string' } },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      OtpRequiredResponse: {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            properties: {
              otpRequired: { type: 'boolean', example: true },
              message: { type: 'string' },
            },
          },
        },
      },
      MessageResponse: {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            properties: {
              message: { type: 'string' },
            },
          },
        },
      },
    },
  },
  paths: {
    ...buildOpenApiPaths(),
    '/health': {
      get: {
        summary: 'Health check',
        tags: ['Health'],
        responses: {
          200: {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'OK' },
                    timestamp: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/swagger.json', (_req, res) => res.json(swaggerSpec));

// ──────────────────────────────────────────────
// Routes
// ──────────────────────────────────────────────
registerRoutes(app);

// Documented directly in the paths object above (see swaggerSpec.paths['/health'])
app.get('/health', (_req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// 404 handler — routes through the same ApiError/errorHandler path as every other error
app.use((req, _res, next) => {
  next(new ApiError(httpStatus.NOT_FOUND, `Route ${req.method} ${req.originalUrl} not found`));
});

// Global error handler
app.use(errorHandler);

// ──────────────────────────────────────────────
// Start Server
// ──────────────────────────────────────────────
async function start(): Promise<void> {
  await connectDatabase();

  app.listen(config.port, () => {
    logger.info(`Server running on http://localhost:${config.port}`);
    logger.info(`Swagger docs: http://localhost:${config.port}/api-docs`);
    logger.info(`Environment: ${config.nodeEnv}`);
  });
}

if (config.nodeEnv !== 'test') {
  start().catch((err) => {
    logger.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
