-- MariaDB 11.4 constraints not represented directly in the Prisma schema.
-- Apply this file once to the target database after the first Prisma migration.
-- Generated nullable keys provide conditional uniqueness on MariaDB:
-- inactive/non-default rows produce NULL (multiple NULLs are allowed by a UNIQUE index).

-- Held units can never go negative. (onHand may go below zero only through backorders.)
ALTER TABLE `InventoryLevel`
  ADD CONSTRAINT `inventory_reserved_nonneg` CHECK (`reserved` >= 0);

-- At most one default location per store.
ALTER TABLE `Location`
  ADD COLUMN `defaultStoreId` VARCHAR(191)
    GENERATED ALWAYS AS (CASE WHEN `isDefault` = 1 THEN `storeId` ELSE NULL END) STORED;
CREATE UNIQUE INDEX `one_default_location_per_store` ON `Location` (`defaultStoreId`);

-- At most one active theme per store.
ALTER TABLE `StoreTheme`
  ADD COLUMN `activeStoreId` VARCHAR(191)
    GENERATED ALWAYS AS (CASE WHEN `active` = 1 THEN `storeId` ELSE NULL END) STORED;
CREATE UNIQUE INDEX `one_active_theme_per_store` ON `StoreTheme` (`activeStoreId`);

-- At most one primary domain per store.
ALTER TABLE `Domain`
  ADD COLUMN `primaryStoreId` VARCHAR(191)
    GENERATED ALWAYS AS (CASE WHEN `isPrimary` = 1 THEN `storeId` ELSE NULL END) STORED;
CREATE UNIQUE INDEX `one_primary_domain_per_store` ON `Domain` (`primaryStoreId`);
