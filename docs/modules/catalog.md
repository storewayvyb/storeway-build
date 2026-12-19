# Catalog and inventory

Routes (all need sign-in, store membership and the permission shown):

- /stores/:storeId/products  (products:read / products:write): list, create, get, patch, archive (DELETE),
  plus /:productId/variants (add, patch, remove).
- /stores/:storeId/collections  (products:read / products:write): manual collections, PUT /:id/products sets the list.
- /stores/:storeId/inventory  (inventory:read / inventory:write): locations, per-variant levels, adjust, movements.
- Public: /storefront/:tenant/pages/:handle (also returns the products its product grids need) and
  /storefront/:tenant/products/:handle.

Rules worth knowing:

- Money is whole minor units (kobo). `priceMinor: 1500000` is NGN 15,000.00.
- Options (up to 3, max 100 variants) are set when the product is created. Add variants later, but changing the
  option list means archiving and recreating the product.
- Stock changes only through inventory movements. Units reserved by carts and orders cannot be removed by hand.
- Reservations are one atomic SQL statement, so the last unit can only be held once. `releaseExpired()` must be run
  by the scheduler (not wired yet). Checkout will call reserve, commit and release.
- Product descriptions are plain text, and image URLs must be https.
