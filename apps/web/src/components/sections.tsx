/* eslint-disable @typescript-eslint/no-explicit-any */
import type { CSSProperties } from 'react';
import HeroVideo from './hero-video';
import { Mock, MOCK_CSS } from './mocks';
import { START_HREF } from '../features/home-sections/links';
import type { Section } from '../lib/cms';

type S = Record<string, any>;
const link = (h?: string) => (!h || h === '{signup}' ? START_HREF : h);
const d = (i: number) => ({ ['--d' as string]: i } as CSSProperties);

function Img({ src, hint, name, store }: { src?: string; hint?: string; name?: string; store?: boolean }) {
  if (src) return <img className="img" src={src} alt="" loading="lazy" />;
  return <Mock hint={hint} name={name} store={store} />;
}
function Btn({ b, gold }: { b?: S; gold?: boolean }) {
  return b?.label ? <a className={'btn' + (gold ? ' gold' : '')} href={link(b.href)}>{b.label}</a> : null;
}
const Heading = ({ s }: { s: S }) => (s.title ? <h2 className="rv">{s.title}</h2> : null);

function Block({ s, n }: { s: S; n: number }) {
  const items: S[] = s.items ?? [];
  switch (s.type) {
    case 'hero': {
      const w: string[] = (s.words ?? []).slice(0, 4);
      return (
        <section className={'hero2' + (s.video ? ' hasvid' : '')}>
          {s.video && <HeroVideo src={s.video} poster={s.poster} />}
          <div className="wrap">
          {s.kicker && <span className="tag rv">{s.kicker}</span>}
          <h1 className="rv">{s.title}{w.length > 0 && <> <span className="rot">{w.map((x, i) => <em key={i} style={{ ['--i' as string]: i } as CSSProperties}>{x}</em>)}</span></>}</h1>
          <p className="rv" style={d(1)}>{s.text}</p>
          {s.emailCta
            ? <form className="emailrow rv" style={d(2)} action={START_HREF} method="get"><input type="email" name="email" placeholder={s.placeholder ?? 'Enter your email'} required /><button className="btn gold" type="submit">{s.button?.label ?? 'Start free'}</button></form>
            : <div className="row rv" style={d(2)}><Btn b={s.button} gold /><Btn b={s.secondary} /></div>}
          {s.note && <small className="rv">{s.note}</small>}
        </div>
          {s.video && s.chips && <div className="chips" aria-hidden="true">{(s.chips as string[]).map((c, i) => <span className="chip" key={i} style={{ ['--i' as string]: i } as CSSProperties}>{c}</span>)}</div>}
          {s.video && <span className="cue" aria-hidden="true" />}
        </section>
      );
    }
    case 'rail': {
      const loop = [...items, ...items];
      return (
        <section className="sec"><div className="wrap"><Heading s={s} /></div>
          <div className="rail"><div className="track">{loop.map((x, i) => <figure className="tile" key={i}><Img src={x.image} name={x.name} store /><figcaption>{x.name}</figcaption></figure>)}</div></div>
        </section>
      );
    }
    case 'tiles': case 'stories':
      return (
        <section className="sec"><div className="wrap"><Heading s={s} />
          <div className="grid">{items.map((x, i) => <div className="card lift rv" style={d(i)} key={i}><Img src={x.image} hint={x.title} /><h3>{x.title}</h3><p>{x.text}</p><Btn b={x.cta} /></div>)}</div>
        </div></section>
      );
    case 'split':
      return (
        <section className="sec"><div className={'wrap split' + (s.reverse ? ' rev' : '')}>
          <div className="media rv"><Img src={s.image} hint={s.title} /></div>
          <div className="rv" style={d(1)}><h2>{s.title}</h2><p className="mut">{s.text}</p>
            <ul className="ticks">{(s.bullets ?? []).map((b: string, i: number) => <li key={i}>{b}</li>)}</ul><Btn b={s.cta} gold />
          </div>
        </div></section>
      );
    case 'features':
      return (
        <section className="sec"><div className="wrap"><Heading s={s} />
          <div className="grid">{items.map((x, i) => <div className="card lift rv" style={d(i)} key={i}><div className="ico">{x.icon}</div><h3>{x.title}</h3><p>{x.text}</p></div>)}</div>
        </div></section>
      );
    case 'stats':
      return (
        <section className="sec"><div className="wrap stats">{items.map((x, i) => <div className="card rv" style={d(i)} key={i}><b>{x.value}</b><span>{x.label}</span></div>)}</div></section>
      );
    case 'steps':
      return (
        <section className="sec"><div className="wrap"><Heading s={s} />
          <div className="grid">{items.map((x, i) => <div className="card step lift rv" style={d(i)} key={i}><span className="num">{i + 1}</span><div><h3>{x.title}</h3><p>{x.text}</p></div></div>)}</div>
        </div></section>
      );
    case 'plans':
      return (
        <section className="sec"><div className="wrap"><div className="grid">{items.map((p, i) => (
          <div className={'card plan lift rv' + (p.hot ? ' hot' : '')} style={d(i)} key={i}>
            {p.hot && <span className="tag">Most popular</span>}<h3>{p.name}</h3>
            <div className="price">{p.price}<small> {p.period}</small></div>
            <ul>{(p.features ?? []).map((f: string, j: number) => <li key={j}>{f}</li>)}</ul><Btn b={p.cta} gold={!!p.hot} />
          </div>))}</div></div></section>
      );
    case 'faq':
      return (
        <section className="sec"><div className="wrap"><Heading s={s} />
          {items.map((x, i) => <details className="card rv" style={d(i)} key={i}><summary>{x.q}</summary><p>{x.a}</p></details>)}
        </div></section>
      );
    case 'testimonials': {
      const t = items.filter((x) => x.quote);
      return t.length ? (
        <section className="sec"><div className="wrap"><Heading s={s} />
          <div className="grid">{t.map((x, i) => <figure className="card rv" style={{ ...d(i), margin: 0 }} key={i}>
            <blockquote style={{ margin: 0 }}>{x.quote}</blockquote>
            <figcaption style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 16 }}>
              {x.image && <img src={x.image} alt="" loading="lazy" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }} />}
              <span><b>{x.name}</b>{x.role && <><br /><small>{x.role}</small></>}</span>
            </figcaption>
          </figure>)}</div>
        </div></section>
      ) : null;
    }
    case 'screenshots': {
      const t = items.filter((x) => x.image);
      return t.length ? (
        <section className="sec"><div className="wrap"><Heading s={s} />
          <div className="grid">{t.map((x, i) => <figure className="card rv" style={{ ...d(i), margin: 0 }} key={i}>
            <img src={x.image} alt={x.caption || ''} loading="lazy" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 12 }} />
            {x.caption && <figcaption style={{ marginTop: 10, textAlign: 'center' }}>{x.caption}</figcaption>}
          </figure>)}</div>
        </div></section>
      ) : null;
    }
    case 'cta':
      return (
        <section className="band wrap"><div className="card cta rv"><h2>{s.title}</h2><p className="sub">{s.text}</p><Btn b={s.button} gold /></div></section>
      );
    default:
      return null;
  }
}

export default function Sections({ items }: { items: Section[] }) {
  return (
    <>
      <style>{MOCK_CSS}</style>
      <noscript><style>{'.rv{opacity:1!important;transform:none!important}'}</style></noscript>
      {items.map((s, n) => <div key={n} id={s.anchor || undefined} className={s.anchor ? 'anchor' : undefined}><Block s={s} n={n} /></div>)}
    </>
  );
}
