import { ProductDetailView } from '@/features/products/ProductDetailView';

export default async function Page({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  return <ProductDetailView productId={productId} />;
}
