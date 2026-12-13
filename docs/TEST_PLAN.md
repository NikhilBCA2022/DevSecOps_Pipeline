# Test plan

## Scope

All three services, the database layer, the React frontend and the complete customer journey. Out of scope: performance and load testing, penetration testing, real payment gateways, cross-browser testing beyond Chromium, deployment infrastructure.

## Test levels

| Level | Tools | Location | What it covers |
|---|---|---|---|
| Unit | Jest | `services/*/test/unit` | Zod schemas, token signing, price and quantity rules, mock gateway, card expiry, stock reserve/release logic, checkout and cancellation orchestration (with fakes) |
| API | Jest + Supertest, Prisma mocked | `services/*/test/api` | Every route: status codes, validation errors, authentication, authorization (401/403/404 ownership), error mapping |
| Integration | Jest + Supertest, real PostgreSQL | `services/*/test/integration` | Real Prisma queries and constraints, unique indexes, transactions and rollback, concurrent last-unit purchase, Order Service talking over real HTTP to a fake Product Service (price snapshot, stock release, outage returns 503) |
| End-to-end | Playwright (Chromium) | `e2e/tests` | Registration, login, browse, add to cart, checkout, mock payment, confirmation; declined card; insufficient funds; out-of-stock; route protection |
| Manual QA | Human | `docs/QA_MANUAL_TEST_CASES.md` | 41 cases: positive, negative, validation, authorization, inventory, payment failures |

## Environments and data

Unit and API tests need only Node. Integration tests need the Docker PostgreSQL container and use the `*_test` databases, cleaned by the tests. E2E and manual tests run against the full stack with seed data. Test secrets in Jest setup files are fixed, non-secret strings used only under `NODE_ENV=test`.

## Entry and exit criteria

Entry: dependencies installed, Prisma clients generated, migrations applied. Exit: all automated suites green, no open defect of high severity in the manual run, and the execution report completed with real results.

## Risks

- Frontend has no component-level tests; it is covered only by E2E and manual testing.
- The Order Service integration tests use a fake Product Service; the real Product Service is covered by its own integration tests, but the two are not run together outside E2E.
- Concurrency is tested for the Product Service's stock reservation, not under load.

## Reporting

Record every run in `docs/TEST_EXECUTION_REPORT.md`: date, command, environment, pass/fail counts and defects. Never mark a test as passed unless it was run.
