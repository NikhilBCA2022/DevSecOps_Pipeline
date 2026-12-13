# Developer handover

## Repository layout

```
ShopSphere/
  docker-compose.yml          postgres + 3 services + frontend
  docker/postgres/            init script creating the databases
  services/
    user-service/             src/{routes,middleware,lib}, prisma/, test/, openapi.yaml, Dockerfile
    product-service/
    order-service/            also src/services/orders.js (checkout and cancel logic)
  frontend/                   Vite + React, src/pages, src/api.js, nginx.conf, Dockerfile
  e2e/                        Playwright tests
  scripts/                    setup-env.sh, package.sh
  docs/
```

Every service has the same shape: `config.js` (reads and validates env), `db.js` (Prisma client), `schemas.js` (Zod), `middleware/` (`auth`, `validate`, `errors`; these three files are identical copies across services by design, so keep them in sync), `routes/`, `app.js` (Express app, exported for tests), `server.js` (listen and shutdown).

## Conventions

- JavaScript, CommonJS in services, ES modules in the frontend.
- Validate every input with Zod through `validate(schema, 'body' | 'query' | 'params')`.
- Throw `HttpError(status, message, details)`; wrap async handlers in `asyncHandler`.
- Money is integer cents everywhere.
- Business logic that must be unit-tested lives in plain modules that receive their dependencies (see `services/orders.js`), so tests can pass fakes.
- API tests mock `src/db` (and `productClient` in the Order Service); integration tests use the real database via `DATABASE_URL` pointing at `*_test`.

## Adding an endpoint

1. Add a Zod schema in `schemas.js`, the route in `routes/`, and a path entry in `openapi.yaml`.
2. Add API tests (mocked Prisma) and, if it touches the database in a non-trivial way, an integration test.
3. Update `docs/API.md` and, if needed, `docs/QA_MANUAL_TEST_CASES.md`.

## Changing the database

Edit `prisma/schema.prisma`, run `npm --prefix services/<name> run db:migrate -- --name <description>`, commit the new migration folder. Never edit an applied migration.

## Environment variables

See each `.env.example`. Secrets are never committed (`.gitignore` excludes `.env*` except examples). `JWT_SECRET` must match across services; `INTERNAL_API_KEY` must match between Product and Order services.

## First things to do with this code base

1. Run the commands in `docs/INSTALLATION.md` and then all test suites. Record the real results in `docs/TEST_EXECUTION_REPORT.md`; fix whatever fails (see the "untested" list in `KNOWN_LIMITATIONS.md`).
2. Commit the generated `package-lock.json` files.
3. Walk through `docs/QA_MANUAL_TEST_CASES.md`.

## Notes for deployment (handled separately)

Run `prisma migrate deploy` before starting each service (the Dockerfiles already do). Provide `JWT_SECRET`, `INTERNAL_API_KEY`, database URLs and `CORS_ORIGIN` through your secret store. Keep the Product Service `/internal/*` routes and the databases off the public internet. Use HTTPS in front of the frontend. Containers expose `/health` for liveness checks.

## Possible next steps

Refund records and a `REFUNDED` status; a reconciliation job for orphaned stock reservations; refresh tokens; rate limiting; product images; component tests for the frontend; moving the shared middleware into a private npm package.
