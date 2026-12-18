import { jsPDF } from 'jspdf';
import type { Configuration, ProductDefinition, Quote } from './types';
import { renderSection } from './render';

/** Returns the document so callers can save it or upload doc.output('blob') to an order. */
export function buildPdf(p: ProductDefinition, c: Configuration, q: Quote, preview3d?: string) {
  const doc = new jsPDF();
  let y = 18;
  const room = (h: number) => { if (y + h > 285) { doc.addPage(); y = 18; } };
  const line = (text: string, size = 11) => {
    doc.setFontSize(size);
    for (const t of doc.splitTextToSize(text, 180) as string[]) { room(7); doc.text(t, 15, y); y += 6; }
  };
  line(`${p.title}: production summary`, 16);
  line(`SKU ${q.sku}   Date ${new Date().toISOString().slice(0, 10)}`);
  p.options.forEach(o => line(`${o.label}: ${o.values.find(x => x.id === c.options[o.id])?.label}`));
  q.lines.forEach(l => line(`${l.label}: $${l.amount.toFixed(2)}`));
  line(`Total: $${q.total.toFixed(2)} ${q.currency}`, 13);
  if (preview3d) { room(95); doc.addImage(preview3d, 'PNG', 15, y, 120, 90); y += 98; }
  const canvas = document.createElement('canvas');
  p.sections.filter(s => s.visible(c.options)).forEach(s => {
    const d = c.sections[s.id];
    const h = (100 * s.height) / s.width;
    room(h + 14);
    line(`${s.label}: fabric ${d.color}`);
    renderSection(canvas, s, d);
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', 15, y, 100, h);
    y += h + 6;
    d.layers.forEach(l => line(
      `${l.type === 'text' ? `Text "${l.value}", ${l.color}` : 'Uploaded image'}; centre ${Math.round(l.x * 100)}% x ${Math.round(l.y * 100)}% y; size ${Math.round(l.size * 100)}%; rotation ${l.rotation}°`, 9));
  });
  return doc;
}
