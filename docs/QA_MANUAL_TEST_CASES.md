# Manual QA test cases

Preconditions for all cases: stack running (`npm run dev` or Docker), migrations applied, seed data loaded (`npm run db:seed`), browser at http://localhost:5173 (or :8080 for Docker). Demo accounts: `admin@shopsphere.local` and `customer@shopsphere.local` (passwords from `npm run setup:env`). Test cards: success `4242424242424242`, declined `4000000000000002`, insufficient funds `4000000000009995`, expiry `12/39`, CVV `123`.

Result column: record Pass / Fail / Blocked and the date when you run each case. **None of these have been executed yet.**

Types: P = positive, N = negative, V = validation, A = authorization, I = inventory, PF = payment failure.

| ID | Type | Area | Steps | Expected result | Result |
|---|---|---|---|---|---|
| TC-01 | P | Registration | Open /register, enter a new name, email and password `Passw0rd1`, click Register | Account created, redirected to Products, your name shown in the header | Not run |
| TC-02 | N | Registration | Register again with the same email (try different letter case) | Error "Email already registered"; no second account | Not run |
| TC-03 | V | Registration | Use password `short1` (6 chars) | Error mentions at least 8 characters; no account | Not run |
| TC-04 | V | Registration | Use password `abcdefgh` (no number), then `12345678` (no letter) | Each rejected with a clear message | Not run |
| TC-05 | V | Registration | Use email `not-an-email` (bypass browser check by API call: `POST /api/auth/register`) | 400 "Validation failed" with the email field named | Not run |
| TC-06 | A | Registration | Call `POST /api/auth/register` with an extra field `"role":"ADMIN"` | Account is created as CUSTOMER; the Admin link never appears | Not run |
| TC-07 | P | Login | Log out, open /login, enter valid credentials | Logged in, redirected to Products | Not run |
| TC-08 | N | Login | Enter a valid email with a wrong password | "Invalid email or password"; stay on login page | Not run |
| TC-09 | N | Login | Enter an email that does not exist | Same message as TC-08 (no hint whether the email exists) | Not run |
| TC-10 | A | Session | Call `GET /api/users/me` with no token, then with a token edited by one character | 401 both times | Not run |
| TC-11 | A | Routes | Logged out, open /cart, /orders, /admin directly | Redirected to /login each time | Not run |
| TC-12 | A | Admin | Log in as customer, open /admin; call `GET /api/users` with the customer token | /admin redirects to Products; API returns 403 | Not run |
| TC-13 | P | Catalogue | Open Products | 12 seeded products shown with price in INR and stock labels | Not run |
| TC-14 | P | Catalogue | Search `mouse`; then clear and filter category Books | Only matching products each time; empty search shows a friendly "no products" message for `zzzz` | Not run |
| TC-15 | P | Catalogue | Open a product detail page from a product name | Name, description, price, stock shown; quantity selector works | Not run |
| TC-16 | N | Catalogue | Open /products/not-a-valid-id and a random valid UUID | Error message with link back to products | Not run |
| TC-17 | P | Admin products | As admin, add product SKU `QA-1`, price 500, stock 10 | "Product created"; appears on the Products page | Not run |
| TC-18 | N | Admin products | Add another product with SKU `QA-1` | Error "A product with this SKU already exists" | Not run |
| TC-19 | V | Admin products | Add a product with price 0, then with stock -1 (use API if the browser blocks) | Rejected with validation messages | Not run |
| TC-20 | P | Admin products | Edit `QA-1`: price 700, stock 3 | Table and storefront show the new values | Not run |
| TC-21 | P | Admin products | Deactivate `QA-1` | Disappears from storefront and from admin list; direct URL shows "Product not found" | Not run |
| TC-22 | P | Cart | As customer, add Wireless Mouse once, then again | One cart line with quantity 2; header badge shows 2 | Not run |
| TC-23 | V | Cart | In the cart, change a quantity to 10, then add the same product again from the catalogue | Error that at most 10 per product are allowed | Not run |
| TC-24 | I | Cart | Add Bluetooth Speaker (3 in stock) with quantity 3 via the product page, then add 1 more | Second add fails with "Only 3 left in stock" | Not run |
| TC-25 | I | Cart | Try to add "Out Of Stock Sample" | Add to cart button is disabled; via API the response is 409 | Not run |
| TC-26 | P | Cart | Change a quantity, then remove a line | Subtotals and total update; removed line gone | Not run |
| TC-27 | A | Cart | Log in as a second customer in another browser profile | Second customer sees an empty cart (carts are private) | Not run |
| TC-28 | P | Checkout | Cart with 2 Wireless Mouse, pay with the success card | "Order confirmed", status PAID, `CARD ****4242`; cart empty; catalogue stock for the item reduced by 2 | Not run |
| TC-29 | PF | Checkout | Pay with the declined card | Error "Payment failed: Card declined"; no confirmation; cart still has the items; stock unchanged afterwards | Not run |
| TC-30 | PF | Checkout | Pay with the insufficient-funds card, then retry with the success card | First shows "Insufficient funds"; retry produces a PAID order | Not run |
| TC-31 | V | Checkout | Submit with card number `1234`, with expiry `01/20`, with CVV `12` | Each rejected with a specific message; no order created | Not run |
| TC-32 | N | Checkout | Open /checkout with an empty cart | "Your cart is empty" message, no payment form | Not run |
| TC-33 | I | Checkout | Customer A and B both put the last Bluetooth Speakers in their carts so the total exceeds stock, both pay | Exactly the available quantity is sold; the other checkout fails with a stock error and creates no PAID order | Not run |
| TC-34 | I | Checkout | Put 3 Speakers in the cart; as admin lower the Speaker stock to 1; then pay | Checkout fails with "Not enough stock"; no order; cart page warns about stock | Not run |
| TC-35 | P | Orders | Open Orders, then a PAID order | List shows the order with status and total; detail shows items, prices at purchase time and payment reference | Not run |
| TC-36 | I | Orders | Cancel a PAID order (confirm the dialog) | Status CANCELLED; stock of those items increases by the ordered quantity; Cancel button gone | Not run |
| TC-37 | N | Orders | Cancel the same order again via `POST /api/orders/:id/cancel` | 409; stock does not increase a second time | Not run |
| TC-38 | A | Orders | As customer B, open customer A's order URL; as admin, open it | B sees "Order not found" (404); admin can view it | Not run |
| TC-39 | A | Orders | As admin open Admin, then "All orders" | All orders listed with short order and customer ids | Not run |
| TC-40 | N | Resilience | Stop the Product Service, then open the cart (with items) and try to pay | Clear "Product service is unavailable" error (503); no order created; app does not crash. Restart the service and confirm recovery | Not run |
| TC-41 | P | Price history | Buy an item; as admin change its price; reopen the old order | Old order still shows the price paid | Not run |
