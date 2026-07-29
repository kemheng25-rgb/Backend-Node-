# node-api

Express 4 REST API on Node.js, written in **TypeScript**. Sequelize ORM (sqlite3 in
dev, pg in prod), Joi validation, winston logging, helmet/cors/morgan middleware,
JWT auth (`jsonwebtoken` + `bcryptjs`), `express-rate-limit`, Swagger via
swagger-jsdoc. Entry point [src/index.ts](src/index.ts), compiled to `dist/` via
`tsc`. CommonJS module output (`module: "commonjs"` in tsconfig), not ESM at
runtime — source files use `import`/`export` syntax, which TypeScript transpiles
to `require`/`module.exports`.

## Commands

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm test
```

```bash
npm run lint
```

`npm run dev` uses `ts-node-dev` against `src/**/*.ts` directly (no compile step).
`npm start` runs the compiled `dist/index.js` — always run `npm run build` first.
Docker: `docker-compose up --build` (the image compiles TypeScript in a build
stage and ships only `dist/` + prod deps).

## Layout

```
routes/       express Routers — path + middleware wiring only
controllers/  req/res handling, calls services, no SQL
services/     business logic
models/       Sequelize models + associations, TS interfaces for attributes
validators/   Joi schemas, applied as route middleware (body/params/query)
middlewares/  auth (JWT), rate limiting, error handler, request validation
config/       db connection, env loading (incl. JWT/rate-limit settings)
utils/        shared helpers
```

All source is `.ts`. `tsconfig.json` covers `src/` + `tests/` (used by the editor
and `ts-jest`); `tsconfig.build.json` extends it and restricts the compile to
`src/` only, emitting to `dist/`.

## Rules

- Controllers are thin: parse → call service → send response. No Sequelize calls there.
- Every mutating route gets a Joi validator in `validators/`; `:id` params and list
  query params (`status`/`page`/`limit`) are validated too, via
  `validateRequest(schema, 'params' | 'query')`.
- Async handlers must forward errors to the central error middleware
  (`next(err)` or the existing async wrapper) — no bare `try/catch` that logs and returns 200.
- Success responses are wrapped as `{ data }` (list endpoints add `meta` for
  pagination). Errors go through `ApiError` → the central `errorHandler`, which
  is also where error logging happens — don't log inside `ApiError` or callers.
- Use `http-status` constants instead of numeric literals.
- Log with the winston logger from `config`/`utils`, never `console.log`.
- Mutating `/api/v1/users` routes other than `POST` (registration) require a
  `Bearer` JWT — see `middlewares/auth.ts`. There's no per-user ownership check;
  any authenticated user can modify/delete any record (acceptable for this demo's
  scope — revisit if that changes).
- New env vars go in `.env.example` (documented) — I fill in `.env` myself.
  `JWT_SECRET` is required in production (the app throws at startup if unset);
  dev/test auto-generate an ephemeral one.
- Keep JSDoc `@swagger` blocks on routes up to date when changing request/response
  shapes — they reference real `components.schemas` entries in `src/index.ts`,
  not just bare descriptions.
- Tests live in `tests/` (`.test.ts`) using Jest (`ts-jest`) + supertest; `npm test`
  runs with coverage (80% global threshold). `tests/setupEnv.ts` sets
  `NODE_ENV=test`/`DB_STORAGE=:memory:` before any test file's imports run.
- Prefer typed Sequelize models (`Model<Attrs, CreationAttrs>` + `declare` fields)
  over `any`; avoid introducing untyped `require()` in `src/` (test files may use
  it deliberately to defer config-dependent imports until env vars are set).
- Never edit `node_modules/`, `logs/`, `data/`, `dist/`, or `coverage/`.
