# node-api

Express 4 REST API on Node.js. Sequelize ORM (sqlite3 in dev, pg in prod), Joi
validation, winston logging, helmet/cors/morgan middleware, Swagger via swagger-jsdoc.
Entry point [src/index.js](src/index.js). CommonJS (`require`), not ESM.

## Commands

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run lint
```

Docker: `docker-compose up --build`.

## Layout

```
routes/       express Routers — path + middleware wiring only
controllers/  req/res handling, calls services, no SQL
services/     business logic
models/       Sequelize models + associations
validators/   Joi schemas, applied as route middleware
middlewares/  auth, error handler, request logging
config/       db connection, env loading, swagger
utils/        shared helpers
```

## Rules

- Controllers are thin: parse → call service → send response. No Sequelize calls there.
- Every mutating route gets a Joi validator in `validators/`.
- Async handlers must forward errors to the central error middleware
  (`next(err)` or the existing async wrapper) — no bare `try/catch` that logs and returns 200.
- Use `http-status` constants instead of numeric literals.
- Log with the winston logger from `config`/`utils`, never `console.log`.
- New env vars go in `.env.example` (documented) — I fill in `.env` myself.
- Keep JSDoc `@swagger` blocks on routes up to date when changing request/response shapes.
- Tests live in `tests/` using Jest + supertest; `npm test` runs with coverage.
- Never edit `node_modules/`, `logs/`, or `data/`.
