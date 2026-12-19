import { Hero } from '@/features/home-sections/Hero';
import Sections from '@/components/sections';
import { getPage } from '@/lib/cms';

export const dynamic = 'force-dynamic'; // hero media and page content are read on each request

export default async function HomePage() {
  const page = await getPage('home');
  const hero = page.sections.find((x) => x.type === 'hero');
  const rest = page.sections.filter((x) => x.type !== 'hero' && x.type !== 'plans');
  return (
    <main>
      <Hero c={hero} />
      <Sections items={rest} />
    </main>
  );
}
