# Database documentation

PostgreSQL 16 runs in Docker (`shopsphere-postgres`). On first start `docker/postgres/init-databases.sh` creates `user_db`, `product_db`, `order_db` and the `_test` copies used by integration tests. Each service has its own Prisma schema, so tables never overlap.

## user_db

`User`: `id` (uuid, PK), `email` (unique), `passwordHash`, `name`, `role` (`CUSTOMER` | `ADMIN`, default CUSTOMER), `createdAt`, `updatedAt`.

## product_db

`Product`: `id` (uuid, PK), `sku` (unique), `name`, `description`, `category` (indexed), `priceCents` (int), `stock` (int, default 0), `imageUrl` (nullable), `isActive` (default true), `createdAt`, `updatedAt`.

Stock is changed only with conditional updates (`stock >= quantity`), which makes reservation safe under concurrent requests.

## order_db

```
Cart 1---* CartItem          Order 1---* OrderItem
                              Order 1---* Payment
```

| Table | Columns and constraints |
|---|---|
| `Cart` | `id`, `userId` (unique: one cart per user), timestamps |
| `CartItem` | `id`, `cartId` (FK, cascade), `productId`, `quantity`; unique (`cartId`, `productId`) |
| `Order` | `id`, `userId` (indexed), `status` (`PENDING`, `PAID`, `PAYMENT_FAILED`, `CANCELLED`), `totalCents`, timestamps |
| `OrderItem` | `id`, `orderId` (FK, cascade), `productId`, `productName`, `unitPriceCents`, `quantity` (name and price are a snapshot) |
| `Payment` | `id`, `orderId` (FK, cascade), `status` (`SUCCESS` | `FAILED`), `method` (for example `CARD ****4242`), `amountCents`, `reference` (unique, `MOCK-<uuid>`), `createdAt` |

`userId` and `productId` refer to rows in other databases; no foreign keys can exist across databases.

## Migrations

Located in `services/<service>/prisma/migrations/<timestamp>_init/migration.sql` with `migration_lock.toml`. Apply with `npm run db:migrate` (runs `prisma migrate deploy`). The initial migrations were written to match the Prisma schemas exactly; if `prisma migrate dev` reports drift on your machine, run it once to generate a corrective migration and commit it.

## Seeds

- User Service: `admin@shopsphere.local` (ADMIN) and `customer@shopsphere.local` (CUSTOMER). Passwords come from `SEED_ADMIN_PASSWORD` and `SEED_CUSTOMER_PASSWORD`; the seed refuses placeholder or short values. Uses upsert, so re-running is safe and does not reset passwords.
- Product Service: 12 products across Electronics, Books, Home, Fashion, Sports and Misc, including a low-stock item (Bluetooth Speaker, 3 units) and an always out-of-stock item. Upsert by SKU; re-running does not reset stock.
- Order Service: none (carts and orders are created at runtime).

## Useful commands

```bash
docker exec shopsphere-postgres psql -U <POSTGRES_USER> -d product_db -c 'SELECT sku, name, stock FROM "Product" ORDER BY sku;'
npm --prefix services/order-service run db:studio      # Prisma Studio GUI
docker compose down -v                                 # DELETE all data and start fresh
```
