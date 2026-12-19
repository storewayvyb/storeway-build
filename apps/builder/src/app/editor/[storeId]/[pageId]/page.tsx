import { EditorLoader } from '@/features/editor/EditorLoader';

export default async function EditorPage({
  params,
}: {
  params: Promise<{ storeId: string; pageId: string }>;
}) {
  const { storeId, pageId } = await params;
  return <EditorLoader storeId={storeId} pageId={pageId} />;
}
