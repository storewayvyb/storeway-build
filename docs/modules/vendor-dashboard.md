# Vendor dashboard (apps/vendor, port 3001)

Sign in at /login, pick or create a store at /stores, then work inside /stores/:storeId:

- Products: search and filter, add a product (options generate the variant table), edit details and images,
  edit price, SKU and stock settings per variant, add or delete variants, adjust stock, archive.
- Collections: create, publish, choose and order products. The handle goes into a Product grid component in the builder.
- Inventory: stock across the store with low-stock highlighting (5 or fewer), quick adjustments, recent changes.

Buttons are hidden when the member's role lacks the permission; the API enforces the same rules.
Money is typed in naira and sent as kobo. The shared client (packages/api-client) renews expired sessions itself.

Not built yet: locations screen, bulk edit and import, image upload, the page list that opens the builder, staff management.
