import { CartView } from '@/features/shop/CartView';

export default async function CartPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  return <CartView tenant={tenant} />;
}
