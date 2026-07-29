# node-api

Express 4 REST API on Node.js, written in **TypeScript**. **Prisma ORM** (Postgres
in every environment — dev, test, prod, no sqlite), Joi validation, winston
logging, helmet/cors/morgan middleware, JWT auth (`jsonwebtoken` + `bcryptjs`),
`express-rate-limit`. Swagger/OpenAPI docs are generated dynamically from route
metadata + the existing Joi validators (see Swagger section below) — no
`swagger-jsdoc`, no file scanning. Entry point [src/index.ts](src/index.ts),
compiled to `dist/` via `tsc`. CommonJS module output (`module: "commonjs"` in
tsconfig), not ESM at runtime — source files use `import`/`export` syntax, which
TypeScript transpiles to `require`/`module.exports`.

## Swagger / OpenAPI (dynamic, not hand-written)

Routes are registered via `defineRoute(router, {...})` in `utils/apiRegistry.ts`
instead of calling `router.get/post/put/delete` directly — see `routes/userRoutes.ts`
and `routes/authRoutes.ts` for the pattern. `defineRoute` does two things at once:
wires up the real Express route (auth/params/query/body validation middleware,
in that order) **and** records the route's metadata (method, path, summary, tags,
the same Joi schemas used for validation) in an in-memory registry.
`utils/buildOpenApiPaths.ts` converts that registry into the OpenAPI `paths`
object at startup (`src/index.ts`), using `joi-to-swagger` to derive request
body/params/query schemas directly from the Joi validators — so the docs and the
actual validation can never drift apart; there is no separate schema to keep in sync.

**Adding a new endpoint**: call `defineRoute(router, {...})` instead of
`router.<method>(...)`. It automatically appears in Swagger. You still need to
supply, by hand, the parts that have no equivalent in Joi/Express: `summary`,
`tags`, and per-status `responses` (with a `schemaRef` pointing at a
`components.schemas` entry in `src/index.ts` for anything with a body). Request/
param/query schemas need zero extra work — they come straight from whatever Joi
schema you pass to `bodySchema`/`paramsSchema`/`querySchema`. Response envelope
shapes (`{data}`, `{data,meta}`, etc.) live once, centrally, in
`components.schemas` in `src/index.ts` (e.g. `UserResponseEnvelope`,
`PaginatedUsers`) — reference them by name, don't redeclare the shape per route.

This is NOT the same level of automation as ASP.NET Core/Swashbuckle or NestJS +
`@nestjs/swagger` (both use compile-time reflection over strongly-typed
controllers/DTOs to generate literally everything, including summaries). Express
has no equivalent metadata to reflect over, so summary/tags/response-descriptions
remain manual — this setup only automates the part that was actually duplicated
before (request schemas vs. validation schemas).

## Auth: password + email OTP (two-factor)

Login is two steps, not one — `authService.login()` no longer issues a JWT
directly:

1. `POST /api/v1/auth/login` (email + password) — on success, emails a 6-digit
   code (`otpService`, purpose `LOGIN`) and returns `{ otpRequired: true }`.
   Rejects with 403 if the account's email isn't verified yet.
2. `POST /api/v1/auth/verify-login-otp` (email + code) — verifies the code and
   *this* is what actually issues the JWT (`{ data: { token, user } }`).

Registration also gates on email verification:

- `POST /api/v1/users` creates the account with `emailVerified: false` and
  emails a verification code (purpose `EMAIL_VERIFICATION`).
- `POST /api/v1/auth/verify-email` (email + code) flips `emailVerified` to
  `true`. Until then, step 1 of login (above) rejects with 403.
- `POST /api/v1/auth/resend-verification` (email) re-sends the code if it
  expired or was lost, for accounts not yet verified.

OTPs (`prisma/schema.prisma` → `Otp` model, table `otps`) are bcrypt-hashed at
rest, expire after `OTP_EXPIRY_MINUTES` (default 10), and lock out after
`OTP_MAX_ATTEMPTS` wrong guesses (default 5) — see `otpService.ts`. A wrong
code is `401`; no active/expired/exhausted code is `400` (deliberate
distinction — treat it like the difference between "wrong password" and "no
such session"). All four auth endpoints share `authLimiter` (rate limiting).

Email delivery goes through `utils/mailer.ts` (`nodemailer`), configured from
`SMTP_*` env vars — **required outside tests** (the app throws at startup if
unset in dev/prod; under `NODE_ENV=test`, placeholders are used since the
mailer is always mocked in tests — real email is never sent from the test
suite). New tests that need an OTP code should mock `utils/mailer`'s
`sendMail` and pull the 6-digit code out of the captured email body — see
`lastOtpCodeFor()` in the integration tests for the pattern.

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
- Define routes via `defineRoute()` (see Swagger section above), not raw
  `router.<method>()` calls — that's what keeps Swagger docs derived from the
  real Joi schemas instead of hand-written and driftable.
- Tests live in `tests/` (`.test.ts`) using Jest (`ts-jest`) + supertest; `npm test`
  runs with coverage (80% global threshold) and needs Postgres reachable (see
  Database section above).
- Prefer typed Prisma queries (`Prisma.UserCreateInput`/`UserUpdateInput` from
  `src/generated/prisma/client`) over `any`; avoid introducing untyped `require()`
  in `src/` (test files may use it deliberately to defer config-dependent imports
  until env vars are set).
- Never edit `node_modules/`, `logs/`, `dist/`, `coverage/`, or `src/generated/`
  (regenerate the last one with `prisma generate`, don't hand-edit it).
