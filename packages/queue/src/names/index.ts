export const QUEUES = {
  payments: 'payments',
  orders: 'orders',
  shipping: 'shipping',
  notifications: 'notifications',
  webhooks: 'webhooks',
  deadLetter: 'dead-letter',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];
