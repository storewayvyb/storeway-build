import { notFound } from 'next/navigation';
import { PageRenderer } from '@storeway/renderer';
import { loadPublishedPage } from '@/renderer/document-loader/load';

export default async function StorefrontPage({
  params,
}: {
  params: Promise<{ tenant: string; slug?: string[] }>;
}) {
  const { tenant, slug } = await params;
  const handle = slug?.join('/') || 'home';
  const page = await loadPublishedPage(tenant, handle);
  if (!page) notFound();
  return <PageRenderer document={page.document} data={page.data} />;
}
