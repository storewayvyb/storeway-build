import { CheckoutForm } from '@/features/shop/CheckoutForm';

export default async function CheckoutPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  return <CheckoutForm tenant={tenant} />;
}
