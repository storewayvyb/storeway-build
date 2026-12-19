import { PlatformSettingsModule } from './platform/platform-settings.module';
import { SitePagesModule } from './site-pages/site-pages.module';
import { SiteSettingsModule } from './site-settings/site-settings.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { AccessControlModule } from './modules/access-control/access-control.module';
import { TenancyModule } from './modules/tenancy/tenancy.module';
import { StoresModule } from './modules/stores/stores.module';
import { DomainsModule } from './modules/domains/domains.module';
import { RegionalSettingsModule } from './modules/regional-settings/regional-settings.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { ProductsModule } from './modules/products/products.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { BrandsModule } from './modules/brands/brands.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { InquiriesModule } from './modules/inquiries/inquiries.module';
import { BarcodesModule } from './modules/barcodes/barcodes.module';
import { BundlesModule } from './modules/bundles/bundles.module';
import { CustomFieldsModule } from './modules/custom-fields/custom-fields.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { CartModule } from './modules/cart/cart.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { OrdersModule } from './modules/orders/orders.module';
import { ReturnsModule } from './modules/returns/returns.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { RefundsModule } from './modules/refunds/refunds.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { SettlementsModule } from './modules/settlements/settlements.module';
import { WithdrawalsModule } from './modules/withdrawals/withdrawals.module';
import { CommissionsModule } from './modules/commissions/commissions.module';
import { ShippingModule } from './modules/shipping/shipping.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { CouriersModule } from './modules/couriers/couriers.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { CustomersModule } from './modules/customers/customers.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { BillingModule } from './modules/billing/billing.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { MarketingModule } from './modules/marketing/marketing.module';
import { CouponsModule } from './modules/coupons/coupons.module';
import { PromotionsModule } from './modules/promotions/promotions.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { SearchModule } from './modules/search/search.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { DeveloperPlatformModule } from './modules/developer-platform/developer-platform.module';
import { AppMarketplaceModule } from './modules/app-marketplace/app-marketplace.module';
import { ThemesModule } from './modules/themes/themes.module';
import { ThemeMarketplaceModule } from './modules/theme-marketplace/theme-marketplace.module';
import { ThemeEngineModule } from './modules/theme-engine/theme-engine.module';
import { BuilderModule } from './modules/builder/builder.module';
import { ComponentRegistryModule } from './modules/component-registry/component-registry.module';
import { DesignSystemModule } from './modules/design-system/design-system.module';
import { PagesModule } from './modules/pages/pages.module';
import { TemplatesModule } from './modules/templates/templates.module';
import { AssetsModule } from './modules/assets/assets.module';
import { StorefrontModule } from './modules/storefront/storefront.module';
import { AiModule } from './modules/ai/ai.module';
import { SupportModule } from './modules/support/support.module';
import { ComplianceModule } from './modules/compliance/compliance.module';
import { AuditModule } from './modules/audit/audit.module';
import { FeatureFlagsModule } from './modules/feature-flags/feature-flags.module';
import { PlatformAdminModule } from './modules/platform-admin/platform-admin.module';
import { TaxModule } from './modules/tax/tax.module';
import { CurrencyModule } from './modules/currency/currency.module';
import { LocationsModule } from './modules/locations/locations.module';
import { BlogModule } from './modules/blog/blog.module';
import { SeoModule } from './modules/seo/seo.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { FraudModule } from './modules/fraud/fraud.module';
import { KycModule } from './modules/kyc/kyc.module';
import { LoyaltyModule } from './modules/loyalty/loyalty.module';
import { GiftCardsModule } from './modules/gift-cards/gift-cards.module';
import { ReferralsModule } from './modules/referrals/referrals.module';
import { CollectionsModule } from './modules/collections/collections.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    HealthModule, SitePagesModule, SiteSettingsModule, PlatformSettingsModule,
    IdentityModule,
    AccessControlModule,
    TenancyModule,
    StoresModule,
    DomainsModule,
    RegionalSettingsModule,
    CatalogModule,
    ProductsModule,
    CategoriesModule,
    BrandsModule,
    ReviewsModule,
    InquiriesModule,
    BarcodesModule,
    BundlesModule,
    CustomFieldsModule,
    PricingModule,
    InventoryModule,
    WarehousesModule,
    CartModule,
    CheckoutModule,
    OrdersModule,
    ReturnsModule,
    PaymentsModule,
    RefundsModule,
    WalletModule,
    LedgerModule,
    SettlementsModule,
    WithdrawalsModule,
    CommissionsModule,
    ShippingModule,
    DeliveryModule,
    CouriersModule,
    TrackingModule,
    CustomersModule,
    VendorsModule,
    SubscriptionsModule,
    BillingModule,
    NotificationsModule,
    MessagingModule,
    MarketingModule,
    CouponsModule,
    PromotionsModule,
    AnalyticsModule,
    ReportingModule,
    SearchModule,
    IntegrationsModule,
    WebhooksModule,
    DeveloperPlatformModule,
    AppMarketplaceModule,
    ThemesModule,
    ThemeMarketplaceModule,
    ThemeEngineModule,
    BuilderModule,
    ComponentRegistryModule,
    DesignSystemModule,
    PagesModule,
    TemplatesModule,
    AssetsModule,
    StorefrontModule,
    AiModule,
    SupportModule,
    ComplianceModule,
    AuditModule,
    FeatureFlagsModule,
    PlatformAdminModule,
    TaxModule,
    CurrencyModule,
    LocationsModule,
    BlogModule,
    SeoModule,
    UploadsModule,
    FraudModule,
    KycModule,
    LoyaltyModule,
    GiftCardsModule,
    ReferralsModule,
    CollectionsModule,
  ],
})
export class AppModule {}
