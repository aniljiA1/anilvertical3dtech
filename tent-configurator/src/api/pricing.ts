import type { Configuration, Quote } from '../types';

export interface PricingService { quote(config: Configuration): Promise<Quote> }

// Mock server data. Rows are side walls; columns are half walls [none, single, double].
// Variant prices were copied from the reference product page.
const table: Record<string, Record<string, number[]>> = {
  frame:  { none: [849, 1189, 1285], s1: [1045, 1385, 1479], s3: [1435], d1: [1165, 1467, 1567], d3: [1795] },
  canopy: { none: [549, 889, 985], s1: [745, 1085, 1179], s3: [1135], d1: [865, 1097, 1197], d3: [1495] },
  light:  { none: [1249, 1589, 1685], s1: [1445, 1785, 1879], s3: [1835], d1: [1565, 1867, 1967], d3: [2195] },
};
const ARTWORK_FEE = 15; // demo surcharge per uploaded image; not a real store fee

export const mockPricing: PricingService = {
  async quote({ options: o, sections }) {
    await new Promise(r => setTimeout(r, 150));
    const base = table[o.frame]?.[o.walls]?.[['none', 's', 'd'].indexOf(o.half)];
    if (base === undefined) throw new Error('This combination is not available.');
    const images = Object.values(sections).flatMap(s => s.layers).filter(l => l.type === 'image').length;
    const lines = [{ label: 'Tent variant', amount: base }];
    if (images) lines.push({ label: `Artwork review × ${images} (demo fee)`, amount: images * ARTWORK_FEE });
    return { sku: `CT10-${o.frame}-${o.walls}-${o.half}`, lines, total: base + images * ARTWORK_FEE, currency: 'USD' };
  },
};

/** Real backend: POST the configuration, receive a Quote. */
export const httpPricing = (url: string): PricingService => ({
  async quote(config) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config) });
    if (!res.ok) throw new Error(`Pricing failed (${res.status})`);
    return res.json() as Promise<Quote>;
  },
});

const apiUrl: string | undefined = import.meta.env.VITE_PRICING_URL;
export const pricing = apiUrl ? httpPricing(apiUrl) : mockPricing;
