# Known limitations and untested features

## Verification status

See `TEST_EXECUTION_REPORT.md`. In short: the code was written offline. Only syntax checks and 37 dependency-free unit tests (run with a minimal Jest-compatible shim, not Jest itself) were executed. Everything else, including every Jest API and integration test, the Playwright tests, the frontend build, Prisma migrations, Docker image builds and `docker compose up`, is **untested**.

Specific unverified risks:

- The hand-written Prisma migration SQL may differ slightly from what Prisma generates, which could make `prisma migrate dev` report drift.
- Dependency versions use caret ranges and there are no lock files; run `npm install` and commit the generated `package-lock.json` files.
- The React pages have never been compiled or rendered.
- Playwright selectors were written against the markup but not run.

## Functional limitations

- Mock payment only. No refunds: cancelling a paid order restocks items but records no refund.
- Stock reserved at checkout is not returned if the Order Service crashes between reserving stock and creating the order (no reconciliation job).
- No email, no password reset, no email verification, no refresh tokens or token revocation (JWT lives 1 hour; logout only forgets the token in the browser).
- No rate limiting or account lockout on login.
- Products have no image upload (`imageUrl` is accepted but the UI does not show images).
- Admin UI cannot reactivate a deactivated product (the API can, via PUT with `isActive: true`, but deactivated products are not listed).
- Search is a simple case-insensitive substring match.
- Currency is fixed to INR in the UI; prices are stored as integer minor units.
- Order list is not paginated for customers; the admin list is capped at 200.
- Carts and orders do not expire; abandoned `PENDING` orders are not cleaned up.
- Service-to-service authentication is a shared key, not mutual TLS.
- Container images install dev dependencies too (the Prisma CLI is needed at runtime for migrations).
- Ports 4001-4003 are published to the host by Docker Compose for convenience; restrict them when deploying anywhere public.
- No HTTPS termination, centralised logging or metrics (out of scope; deployment is handled separately).
- Accessibility was considered (labels, roles, focus styles) but not audited.
