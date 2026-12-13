# Architecture

## Overview

```
                      Browser
                         |
        Vite dev server (5173)  /  nginx (8080 in Docker)
        routes /api/* to the right service
          |                 |                  |
   User Service      Product Service     Order Service
     :4001              :4002               :4003
       |                  ^  |                |
   user_db            product_db           order_db
       \________ one PostgreSQL 16 server (three databases) ________/

   Order Service --HTTP, x-internal-api-key--> Product Service /internal/*
```

| Route prefix | Service |
|---|---|
| `/api/auth`, `/api/users` | User Service |
| `/api/products` | Product Service (public + admin) |
| `/internal/*` | Product Service (service-to-service only) |
| `/api/cart`, `/api/orders`, `/api/admin` | Order Service |

## Responsibilities

- **User Service** owns accounts. It hashes passwords with bcrypt, issues JWTs (`sub` = user id, claims `role`, `email`) and lets admins list users and change roles.
- **Product Service** owns the catalogue and **stock**. It exposes an internal API to read products in bulk and to reserve or release stock atomically.
- **Order Service** owns carts, orders, order items and payments. It calls the Product Service for live prices and stock. The mock payment gateway is a module inside this service.

## Data ownership

Each service has its own database and never reads another service's tables. References between services (`userId`, `productId`) are plain ids without foreign keys. Orders store a **snapshot** of product name and unit price, so later catalogue changes never rewrite history.

## Authentication and authorization

- The User Service signs JWTs with `JWT_SECRET`. The other two services verify them with the same secret, so no per-request call to the User Service is needed.
- Authorization is role-based (`requireRole`) plus ownership checks (customers only see their own cart and orders; someone else's order returns 404, not 403).
- `/internal/*` routes require the shared `INTERNAL_API_KEY` header (compared in constant time). They are not meant to be reachable from the internet.

## Checkout flow (Order Service)

1. Load the user's cart. Empty gives 400.
2. Fetch live product data from the Product Service. Inactive or missing product, or stock below quantity, gives 409.
3. `POST /internal/stock/reserve` (all lines in one database transaction, each line a conditional `UPDATE ... WHERE stock >= qty`). If any line fails, nothing is decremented and the response is 409.
4. Create the order (`PENDING`) with items and the price snapshot. If this fails, stock is released.
5. Charge the mock gateway.
6. Success: order `PAID`, payment `SUCCESS`, cart cleared (one transaction). Failure: order `PAYMENT_FAILED`, payment `FAILED`, stock released, cart kept, HTTP 402.

Cancelling a `PENDING` or `PAID` order uses a conditional update so stock is released only once even if two requests race.

## Consistency trade-offs

There is no distributed transaction. Stock reservation and order creation are separate steps with compensation (release) on failure. If the process crashes between reserve and order creation, reserved stock is not returned automatically (see Known Limitations).

## Error format

Every error is JSON: `{ "error": { "message": "...", "details": [...] } }`. `details` holds Zod field errors for 400s or context (such as `productId`) for 409s.

## Security measures

bcrypt hashing, JWT expiry, generic login failure message, role not accepted from client input, Zod validation on all inputs, Helmet headers, 100 KB body limit, secrets only from environment variables, full card numbers never stored (only `CARD ****1234`).
