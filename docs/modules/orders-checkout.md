# Cart, checkout and orders

Shopper side (public, no sign-in, rate limited): /storefront/:tenant/carts, /checkout, /products/:handle.
- A cart is a random token kept in the browser. Only its hash is stored, and it only works in the store that made it.
- Prices and stock are read from the database every time, so the cart always shows today's price and availability.
- Checkout holds stock for each line with one atomic statement, saves a copy of what was sold (title, price, SKU),
  then confirms cash-on-delivery orders at once. Bank-transfer orders wait up to 24 hours for the merchant to mark them paid.
- An idempotency key makes a double click safe. Unpaid orders whose time ran out are expired and their stock released.

Merchant side (/stores/:storeId/orders, needs orders:read / orders:write): list, view, mark paid, ship, deliver, cancel.
Cancelling a confirmed order puts its items back into stock. Order numbers count up per store from 1001.

Order moves allowed: pending payment -> confirmed | cancelled | expired; confirmed -> shipped | cancelled; shipped -> delivered.

Not built yet: card payments (next), tax, discount codes, shipping zones and carriers, customer accounts and
order lookup pages, email and SMS notifications, refunds and returns, and the scheduler hook that calls
OrdersService.expireStale() and InventoryService.releaseExpired(). Until then checkout cleans up opportunistically.
Custom store domains need the API's CORS list extended (CORS_ORIGINS).
