/* eslint-disable @typescript-eslint/no-explicit-any */
export type Section = Record<string, any>;

export async function getPage(slug: string): Promise<{ sections: Section[] }> {
  try {
    const base = process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1';
    const r = await fetch(`${base}/pages/${slug}`, { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      const d = j.data ?? j;
      if (Array.isArray(d.sections)) return d;
    }
  } catch {}
  return { sections: [{ type: 'hero', title: 'Storeway', text: 'We will be right back.' }] };
}
