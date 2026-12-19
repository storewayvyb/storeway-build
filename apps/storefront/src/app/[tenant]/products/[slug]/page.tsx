import { notFound } from 'next/navigation';
import { ProductView } from '@/features/shop/ProductView';
import { loadProduct } from '@/renderer/document-loader/load';

export default async function ProductPage({ params }: { params: Promise<{ tenant: string; slug: string }> }) {
  const { tenant, slug } = await params;
  const product = await loadProduct(tenant, slug);
  if (!product) notFound();
  return <ProductView tenant={tenant} product={product} />;
}
