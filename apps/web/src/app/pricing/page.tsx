import Sections from '../../components/sections';
import { getPage } from '../../lib/cms';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const page = await getPage('pricing');
  return <main><Sections items={page.sections} /></main>;
}
