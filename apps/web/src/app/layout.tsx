import './globals.css';
import type { ReactNode } from 'react';
import RevealInit from '../components/reveal';
import { SiteNav } from '@/features/home-sections/SiteNav';
import { getSettings } from '../lib/site';
import { getPage } from '../lib/cms';
import type { Viewport } from 'next';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, minimumScale: 1, maximumScale: 5, userScalable: true };

export async function generateMetadata() {
  const seo = (await getPage('site')).sections.find((x) => x.type === 'seo');
  return {
    title: seo?.title || 'Storeway | Sell online and get paid fast',
    description: seo?.description || 'Build your online store, accept local payments and deliver anywhere with Storeway.',
  };
}

const THEME_JS = "(function(){try{var d=document.documentElement,s=d.dataset,p=s.lock==='1'?null:localStorage.getItem('sw-theme'),m=p||s.default||'system',k=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);d.dataset.theme=k?'dark':'light';d.dataset.mode=m}catch(e){}})()";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [s, site] = await Promise.all([getSettings(), getPage('site')]);
  const menu = site.sections.find((x) => x.type === 'menu');
  const topbar = site.sections.find((x) => x.type === 'topbar');
  return (
    <html lang="en" data-default={s.theme} data-lock={s.lock ? '1' : '0'} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_JS }} /><script src="/_sw/loader.js" defer /></head>
      <body>
        <SiteNav menu={menu?.items} topbar={topbar} />
        <RevealInit />
        {children}
        <footer><div className="wrap">© Storeway · Built by Vyberon Technologies LTD</div></footer>
      </body>
    </html>
  );
}
