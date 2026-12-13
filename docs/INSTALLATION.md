# Installation and setup

## 1. Prerequisites

Node.js 20 or newer (22 recommended), npm, Docker Desktop (with WSL integration enabled on Windows), Git, and `openssl` (preinstalled on WSL Ubuntu).

On Windows, work inside WSL and keep the project under your Linux home (for example `~/ShopSphere`), not under `/mnt/c`. Open it with `code ~/ShopSphere` so VS Code uses the WSL environment.

## 2. Get the project

```bash
cd ~
unzip ShopSphere_Complete_Project.zip      # creates ~/ShopSphere
cd ShopSphere
```

## 3. Local development (services run on your machine, only PostgreSQL in Docker)

```bash
npm install
npm run install:all
npm run setup:env
```

`setup:env` writes `.env` (root, used by Docker Compose) and `services/*/.env`, using freshly generated secrets, and prints the demo account passwords once. It refuses to overwrite an existing root `.env`. To fill in the files by hand instead, copy each `.env.example` to `.env` and replace every `CHANGE_ME_*` value; `JWT_SECRET` must be identical in all three services and `INTERNAL_API_KEY` identical in the Product and Order services.

```bash
npm run db:up                                        # PostgreSQL in Docker; first start creates user_db, product_db, order_db and *_test copies
npm --prefix services/user-service run db:generate   # generate the Prisma client (repeat for product-service and order-service)
npm --prefix services/product-service run db:generate
npm --prefix services/order-service run db:generate
npm run db:migrate                                   # prisma migrate deploy for all three services
npm run db:seed                                      # demo users and products
npm run dev                                          # user :4001, product :4002, order :4003, frontend :5173
```

Open http://localhost:5173. Swagger UIs: http://localhost:4001/api-docs, :4002/api-docs, :4003/api-docs.

## 4. Everything in Docker

```bash
cp .env.example .env     # or: npm run setup:env (also creates the per-service files, which Docker does not need)
# edit .env and replace every CHANGE_ME_* value (skip if you used setup:env)
docker compose up -d --build
docker compose exec user-service npx prisma db seed
docker compose exec product-service npx prisma db seed
```

Open http://localhost:8080. Containers run `prisma migrate deploy` on start, so migrations apply automatically.

## 5. Running the tests

```bash
npm run test:unit            # unit + API tests, no database needed
npm run test:integration     # PostgreSQL container must be up; uses user_db_test, product_db_test, order_db_test
npm --prefix e2e run install:browsers    # once, downloads Chromium
npm run test:e2e             # full stack must be running with seed data; for Docker use E2E_BASE_URL=http://localhost:8080
```

Integration tests read `POSTGRES_USER` and `POSTGRES_PASSWORD` from the root `.env` (or `TEST_DATABASE_URL` if set). They delete rows in the `*_test` databases only.

The E2E tests create new users with unique emails and buy seeded products, which reduces their stock. Re-run `npm run db:seed` after many runs. Seeding does not reset stock of existing products; to fully reset, run `docker compose down -v` and start again from step 3.

## 6. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| `Missing required environment variable JWT_SECRET` | `.env` missing or still contains `CHANGE_ME_*`. Run `npm run setup:env`. |
| Prisma `P1001` cannot reach database | PostgreSQL not running (`docker compose ps`) or the password in `DATABASE_URL` differs from the root `.env`. If you changed the password after the first start, run `docker compose down -v` to recreate the volume. |
| `Cannot find module '.prisma/client'` | Run `npm --prefix services/<name> run db:generate`. |
| Port already in use | Another process uses 4001-4003, 5173, 5432 or 8080. Stop it or change the port. |
| Cart or checkout returns 503 | The Order Service cannot reach the Product Service. Check it is running and `PRODUCT_SERVICE_URL`. |
| Integration test: `Set TEST_DATABASE_URL, or create the repo-root .env` | Run `npm run setup:env`. |
| `bcrypt` fails to install | Needs a normal glibc Node image or build tools (`sudo apt install build-essential python3`). |
| `docker compose` not found in WSL | Enable WSL integration for your distro in Docker Desktop settings. |

Migrations are committed under `services/*/prisma/migrations`. After changing a `schema.prisma`, run `npm --prefix services/<name> run db:migrate -- --name <change>` and commit the generated folder.
