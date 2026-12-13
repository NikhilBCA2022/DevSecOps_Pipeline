# Test execution report

This report lists only what was actually run. Anything not listed as executed has **not** been run.

## Run 1: authoring environment (offline sandbox, Node 22, no npm registry access)

The sandbox could not install npm packages, run Docker or PostgreSQL, or download browsers. Only checks that need no third-party packages could be run.

### Executed

| Check | Command (summary) | Result |
|---|---|---|
| JavaScript syntax check of all service source, test and config files, plus e2e files | `node --check <file>` for every `.js` file | Passed (no syntax errors) |
| OpenAPI files parse as valid YAML with no stray keys | PyYAML parse and walk | Passed after fixing three unquoted-comma descriptions found by this check |
| Package manifests parse as JSON | `node -e JSON.parse` | Passed |
| Dependency-free unit tests (37 tests), run with a **minimal Jest-compatible shim written for this purpose, not with Jest** | `node -r jestshim.js <test file>` | 37 passed, 0 failed |
| `.env` generation script logic (in a scratch copy) | `bash scripts/setup-env.sh` | Produced env files with no `CHANGE_ME` left; `JWT_SECRET` identical across services; `INTERNAL_API_KEY` identical in Product and Order |
| Rough tag-balance check of JSX files (not a compiler) | Python regex | All 13 files balanced |

The 37 tests run via the shim: `order-service/test/unit/pricing.test.js` (8), `paymentGateway.test.js` (10), `orders.test.js` (16: checkout and cancellation orchestration with hand-written fakes), `product-service/test/unit/stock.test.js` (3). Because the shim implements only a small subset of Jest, treat these as a smoke test; re-run them with Jest.

### Not executed (could not be run in the authoring environment)

| Suite | Location | Test blocks written | Status |
|---|---|---|---|
| User unit (schemas, token) | `services/user-service/test/unit` | 8 (+1 table-driven) | Not executed with Jest |
| User API | `services/user-service/test/api` | 22 | Not executed |
| User integration | `services/user-service/test/integration` | 6 | Not executed (needs PostgreSQL) |
| Product unit (schemas) | `services/product-service/test/unit/schemas.test.js` | 7 (+1 table-driven) | Not executed with Jest |
| Product API | `services/product-service/test/api` | 22 | Not executed |
| Product integration | `services/product-service/test/integration` | 7 | Not executed (needs PostgreSQL) |
| Order unit (schemas) | `services/order-service/test/unit/schemas.test.js` | 3 (+2 table-driven) | Not executed with Jest |
| Order API | `services/order-service/test/api` | 28 (+1 table-driven) | Not executed |
| Order integration | `services/order-service/test/integration` | 11 | Not executed (needs PostgreSQL) |
| Playwright E2E | `e2e/tests` | 7 (1 full customer journey + 6 failure and access tests) | Not executed (needs browsers and a running stack) |
| Manual QA | `docs/QA_MANUAL_TEST_CASES.md` | 41 | Not executed |
| Frontend build (`vite build`) | `frontend/` | n/a | Not executed |
| Prisma migrations applied to PostgreSQL, seeds | `services/*/prisma` | n/a | Not executed |
| Docker image builds and `docker compose up` | repo root | n/a | Not executed |

Because none of the Jest API and integration suites, the E2E suite or the migrations have run, there is **no evidence yet** that they pass. Expect to fix some failures on first run (typical candidates: migration drift reported by Prisma, a Playwright selector, a mock shape in an API test).

## Run 2 onward: your environment (to be filled in)

Run the commands below and record the results here.

| Date | Suite | Command | Environment | Passed | Failed | Notes |
|---|---|---|---|---|---|---|
|  | Unit + API (all services) | `npm run test:unit` |  |  |  |  |
|  | Integration (all services) | `npm run test:integration` |  |  |  |  |
|  | E2E | `npm run test:e2e` |  |  |  |  |
|  | Manual QA | see QA document |  |  |  |  |

## Defects found

None recorded from real runs yet.
