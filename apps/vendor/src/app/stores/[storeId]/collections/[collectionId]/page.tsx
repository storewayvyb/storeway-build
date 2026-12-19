import { CollectionEditor } from '@/features/collections/CollectionEditor';

export default async function Page({ params }: { params: Promise<{ collectionId: string }> }) {
  const { collectionId } = await params;
  return <CollectionEditor collectionId={collectionId} />;
}
