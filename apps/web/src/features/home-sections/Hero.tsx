/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { getHeroMedia } from '@/lib/hero-media';
import { HeroBackdrop } from './HeroBackdrop';
import { START_HREF } from './links';
import './home.css';

const WORDS = ['sold-out sensation', 'fan favorite', 'household name'];
const CHIPS = ['🇳🇬 Naira, cedi and shilling ready', '💳 Paystack and Flutterwave', '🚚 Cash on delivery', '💬 Sell on WhatsApp'];
const link = (h: string | undefined, d: string) => (!h || h === '{signup}' ? d : h);

/** Text comes from the admin "Website pages" editor (home page, hero section). The video is the uploaded one, else the editor's video link. */
export async function Hero({ c }: { c?: Record<string, any> }) {
  const media = await getHeroMedia();
  const video: string | undefined = media.video ?? (c?.video || undefined);
  const poster: string | undefined = media.poster ?? (c?.poster || undefined);
  const words: string[] = (c?.words?.length ? c.words : WORDS).slice(0, 3);
  const chips: string[] = c?.chips ?? CHIPS;
  return (
    <section className="hv" id="top">
      <HeroBackdrop src={video} poster={poster} />
      <div className="hv-in">
        <span className="hv-badge"><i />{c?.kicker ?? 'Your storefront, ready to launch'}</span>
        <h1 className="hv-h">
          {c?.title ?? 'Be the next'}
          <span className="hv-words" aria-label={words[0]}>
            {words.map((w, i) => <span key={w} aria-hidden="true" style={{ animationDelay: `${i * 3}s` }}>{w}</span>)}
          </span>
        </h1>
        <p className="hv-p">{c?.text ?? 'Pick a theme, add your products, connect payments and start selling. Manage orders, customers and shipping from one dashboard.'}</p>
        <div className="hv-cta">
          <Link href={link(c?.button?.href, START_HREF)} className="hv-btn hv-white">{c?.button?.label ?? 'Get started'}</Link>
          <Link href={link(c?.secondary?.href, '/#why')} className="hv-btn hv-ghost">{c?.secondary?.label ?? 'See features'}</Link>
        </div>
        {c?.trusted && <p className="hv-p" style={{ marginTop: 18, marginBottom: 8, fontSize: 14, fontWeight: 700 }}>Trusted by {c.trusted}+ businesses</p>}
        <ul className="hv-chips" aria-label="Highlights">
          {chips.map((x) => <li key={x}>{x}</li>)}
        </ul>
      </div>
    </section>
  );
}
