# API reference

Base URLs in development: User `http://localhost:4001`, Product `http://localhost:4002`, Order `http://localhost:4003`. Through the frontend (5173 or 8080) all `/api/*` paths are served from one origin. Machine-readable specs are in `services/*/openapi.yaml` and served at `/api-docs`.

Authenticated endpoints need `Authorization: Bearer <token>`. Errors look like `{"error":{"message":"...","details":[...]}}`. Money is integer cents (`priceCents`, `totalCents`), shown as INR in the UI.

## User Service

| Method and path | Auth | Description | Success | Errors |
|---|---|---|---|---|
| POST `/api/auth/register` | none | Body `{email, password, name}`. Password min 8 chars with a letter and a number. Always creates a CUSTOMER. | 201 `{user, token}` | 400, 409 |
| POST `/api/auth/login` | none | Body `{email, password}` | 200 `{user, token}` | 400, 401 |
| GET `/api/users/me` | any | Current user | 200 `{user}` | 401, 404 |
| GET `/api/users` | ADMIN | All users | 200 `{data}` | 401, 403 |
| PATCH `/api/users/:id/role` | ADMIN | Body `{role}`; cannot change own role | 200 `{user}` | 400, 401, 403, 404 |
| GET `/health` | none | Liveness | 200 | |

## Product Service

| Method and path | Auth | Description | Success | Errors |
|---|---|---|---|---|
| GET `/api/products` | none | Query `search`, `category`, `inStock`, `page` (default 1), `limit` (default 12, max 50). Active products only. | 200 `{data, pagination}` | 400 |
| GET `/api/products/categories` | none | Distinct categories | 200 `{data}` | |
| GET `/api/products/:id` | none | One active product | 200 `{product}` | 400, 404 |
| POST `/api/products` | ADMIN | `{sku, name, category, priceCents, stock, description?, imageUrl?, isActive?}` | 201 `{product}` | 400, 401, 403, 409 (duplicate SKU) |
| PUT `/api/products/:id` | ADMIN | Any of the fields except `sku` | 200 `{product}` | 400, 401, 403, 404 |
| DELETE `/api/products/:id` | ADMIN | Soft delete (`isActive=false`) | 204 | 401, 403, 404 |

Internal (header `x-internal-api-key`; Order Service only):

| Method and path | Body | Result |
|---|---|---|
| POST `/internal/products/batch` | `{ids: uuid[]}` | `{data: [{id,name,priceCents,stock,isActive}]}` |
| POST `/internal/stock/reserve` | `{items:[{productId, quantity}]}` | 200, or 409 if any line lacks stock (nothing is decremented) |
| POST `/internal/stock/release` | same | 200 |

## Order Service (all endpoints need a token)

| Method and path | Description | Success | Errors |
|---|---|---|---|
| GET `/api/cart` | Cart with live names, prices, stock, totals | 200 `{items, totalCents, itemCount}` | 401, 503 |
| POST `/api/cart/items` | `{productId, quantity 1-10}`; merges with existing line; max 10 per product | 201 cart | 400, 404, 409, 503 |
| PATCH `/api/cart/items/:productId` | `{quantity 1-10}` | 200 cart | 400, 404, 409 |
| DELETE `/api/cart/items/:productId` | Remove a line | 200 cart | 400 |
| DELETE `/api/cart` | Empty the cart | 200 cart | |
| POST `/api/orders/checkout` | `{cardholderName, cardNumber (16 digits), expiry MM/YY, cvv}` | 201 `{order}` (PAID) | 400, 402 `{error, order}` (payment failed), 409, 503 |
| GET `/api/orders` | Own orders, newest first | 200 `{data}` | |
| GET `/api/orders/:id` | Own order (admins: any); others get 404 | 200 `{order}` | 400, 404 |
| POST `/api/orders/:id/cancel` | Cancel PENDING or PAID order, restock | 200 `{order}` | 404, 409 |
| GET `/api/admin/orders` | ADMIN: latest 200 orders | 200 `{data}` | 403 |

Mock payment: `4242424242424242` approves, `4000000000000002` declines ("Card declined"), `4000000000009995` fails ("Insufficient funds"); any other 16-digit number approves. Expired cards are rejected with 400.
