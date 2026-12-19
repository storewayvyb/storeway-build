import type { Metadata } from 'next';
import { HeroUploadForm } from '@/features/home-sections/HeroUploadForm';
import { getHeroMedia } from '@/lib/hero-media';

export const metadata: Metadata = { title: 'Hero media · Storeway', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function Page() {
  const { video, poster } = await getHeroMedia();
  return <HeroUploadForm currentVideo={video} currentPoster={poster} />;
}
