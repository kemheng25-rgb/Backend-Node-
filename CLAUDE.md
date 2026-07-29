# node-api

Express 4 REST API on Node.js, written in **TypeScript**. **Prisma ORM** (Postgres
in every environment — dev, test, prod, no sqlite), Joi validation, winston
logging, helmet/cors/morgan middleware, JWT auth (`jsonwebtoken` + `bcryptjs`),
`express-rate-limit`, Swagger via swagger-jsdoc. Entry point
[src/index.ts](src/index.ts), compiled to `dist/` via `tsc`. CommonJS module
output (`module: "commonjs"` in tsconfig), not ESM at runtime — source files use
`import`/`export` syntax, which TypeScript transpiles to `require`/`module.exports`.

## Database (Prisma + Postgres)

`prisma/schema.prisma` is the source of truth for the `User` model. Prisma 7 uses
a **driver adapter** (`@prisma/adapter-pg` + `pg`), not a bundled native query
engine — see `src/config/database.ts`. Prisma Client is generated as plain
TypeScript source under `src/generated/prisma/` (not `node_modules/.prisma`, and
not committed — it's gitignored and compiles into `dist/` like any other source
file). Regenerate it after any `schema.prisma` change:

```bash
npm run prisma:generate
```

Migrations:

```bash
npm run prisma:migrate    # dev: creates + applies a migration, prompts for a name
npm run prisma:deploy     # CI/prod: applies existing migrations, never generates new ones
npm run prisma:studio     # browse data
```

`build`, `dev`, and `test` all run `prisma generate` automatically first (via
`prebuild`/`predev`/`pretest` npm hooks) — you only need the commands above when
changing the schema itself.

**Postgres is required everywhere**, including local dev and running the test
suite — there is no sqlite/in-memory fallback. `docker-compose up -d db` starts
one; point `DATABASE_URL` at it (or any reachable Postgres).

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
`npm test` requires a reachable Postgres (`DATABASE_URL`/`TEST_DATABASE_URL`) —
`tests/globalSetup.js` runs `prisma db push` against it before any test file
executes, and integration tests run serially (`--runInBand`) since they share
one real database rather than an isolated in-memory instance per file. Docker:
`docker-compose up --build` (the image compiles TypeScript in a build stage and
ships only `dist/` + prod deps — no devDependencies, so migrations are run as a
separate step, not baked into the container's entrypoint).

## Layout

```
routes/       express Routers — path + middleware wiring only
controllers/  req/res handling, calls services, no direct Prisma calls
services/     business logic (incl. password hashing — Prisma has no model hooks)
validators/   Joi schemas, applied as route middleware (body/params/query)
middlewares/  auth (JWT), rate limiting, error handler, request validation
config/       Prisma Client + adapter setup, env loading (incl. JWT/rate-limit)
generated/    Prisma Client output (gitignored, regenerate via prisma:generate)
utils/        shared helpers
```

All source is `.ts`. `tsconfig.json` covers `src/` + `tests/` (used by the editor
and `ts-jest`); `tsconfig.build.json` extends it and restricts the compile to
`src/` only, emitting to `dist/`.

## Rules

- Controllers are thin: parse → call service → send response. No Prisma calls there.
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
- Password hashing happens explicitly in `userService`/`authService` (`bcryptjs`),
  not via an ORM hook — Prisma doesn't have Sequelize-style model lifecycle hooks.
  `toUserResponse()` in `utils/` strips the hash before any response, in place of
  the old `toJSON()` override.
- New env vars go in `.env.example` (documented) — I fill in `.env` myself.
  `JWT_SECRET` is required in production (the app throws at startup if unset);
  dev/test auto-generate an ephemeral one. `DATABASE_URL` is required in every
  environment (the app throws at startup if unset — no insecure fallback).
- Keep JSDoc `@swagger` blocks on routes up to date when changing request/response
  shapes — they reference real `components.schemas` entries in `src/index.ts`,
  not just bare descriptions.
- Tests live in `tests/` (`.test.ts`) using Jest (`ts-jest`) + supertest; `npm test`
  runs with coverage (80% global threshold) and needs Postgres reachable (see
  Database section above).
- Prefer typed Prisma queries (`Prisma.UserCreateInput`/`UserUpdateInput` from
  `src/generated/prisma/client`) over `any`; avoid introducing untyped `require()`
  in `src/` (test files may use it deliberately to defer config-dependent imports
  until env vars are set).
- Never edit `node_modules/`, `logs/`, `dist/`, `coverage/`, or `src/generated/`
  (regenerate the last one with `prisma generate`, don't hand-edit it).
