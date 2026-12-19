import type { IconName } from './Icon';

export type NavItem = { href: string; label: string; icon: IconName; hint: string; badge?: string };

/** Every sidebar link maps to a route folder in app/(console). */
export const NAV: NavItem[] = [
  { href: '/overview', label: 'Dashboard', icon: 'home', hint: 'Platform summary' },
  { href: '/merchants', label: 'Tenants / Stores', icon: 'store', hint: 'All merchant stores' },
  { href: '/subscriptions', label: 'Subscriptions', icon: 'card', hint: 'Plans and subscribers' },
  { href: '/payments', label: 'Transactions', icon: 'file', hint: 'Payments and payouts' },
  { href: '/analytics', label: 'Analytics', icon: 'chart', hint: 'Growth and sales insights' },
  { href: '/marketing', label: 'Marketing', icon: 'megaphone', hint: 'Campaigns and coupons' },
  { href: '/pages', label: 'Website Pages', icon: 'file', hint: 'Edit home, pricing and more' },
  { href: '/appearance', label: 'Appearance', icon: 'sliders', hint: 'Default site theme' },
  { href: '/customers', label: 'Customers', icon: 'users', hint: 'Shoppers across stores' },
  { href: '/support-tickets', label: 'Support Tickets', icon: 'ticket', hint: 'Merchant help requests', badge: '4' },
  { href: '/platform-settings', label: 'Settings', icon: 'sliders', hint: 'Platform configuration' },
  { href: '/integrations', label: 'Integrations', icon: 'plug', hint: 'Payments, SMS, WhatsApp' },
  { href: '/reports', label: 'Reports', icon: 'trend', hint: 'Exports and statements' },
  { href: '/audit-logs', label: 'Activity Logs', icon: 'clock', hint: 'Who did what, and when' },
];
