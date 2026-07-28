const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const config = require('./config/environment');
const { connectDatabase } = require('./config/database');
const { errorHandler } = require('./middlewares/errorHandler');
const logger = require('./utils/logger');

// ──────────────────────────────────────────────
// Express App Setup
// ──────────────────────────────────────────────
const app = express();

// Security & parsing
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
if (config.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// ──────────────────────────────────────────────
// Swagger / OpenAPI
// ──────────────────────────────────────────────
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Demo API',
      version: '1.0.0',
      description: 'REST API for User management – Node.js + Express',
      contact: { name: 'Developer', email: 'dev@example.com' },
    },
    servers: [{ url: `http://localhost:${config.port}` }],
    components: {
      schemas: {
        UserRequest: {
          type: 'object',
          required: ['name', 'email', 'phone', 'age', 'status'],
          properties: {
            name: { type: 'string', minLength: 2, maxLength: 100 },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string', pattern: '^\\+?[1-9]\\d{1,14}$' },
            age: { type: 'integer', minimum: 0, maximum: 150 },
            status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BANNED'] },
          },
        },
        UserResponse: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            name: { type: 'string' },
            email: { type: 'string' },
            phone: { type: 'string' },
            age: { type: 'integer' },
            status: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  },
  apis: ['./src/routes/*.js'],
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/swagger.json', (req, res) => res.json(swaggerSpec));

// ──────────────────────────────────────────────
// Routes
// ──────────────────────────────────────────────
require('./routes')(app);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: 404,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
  });
});

// Global error handler
app.use(errorHandler);

// ──────────────────────────────────────────────
// Start Server
// ──────────────────────────────────────────────
async function start() {
  await connectDatabase();

  app.listen(config.port, () => {
    logger.info(`Server running on http://localhost:${config.port}`);
    logger.info(`Swagger docs: http://localhost:${config.port}/api-docs`);
    logger.info(`Environment: ${config.nodeEnv}`);
  });
}

start().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});

module.exports = app;
