import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Layer, Quote, SectionDesign } from './types';
import { canopy as product, initialConfig } from './product';
import { loadImage, renderSection } from './render';
import { pricing } from './api/pricing';
import { addToCart } from './api/shopify';
import { buildPdf } from './pdf';
import Viewer3D, { type ViewerHandle } from './Viewer3D';

export default function App() {
  const [config, setConfig] = useState(() => initialConfig(product));
  const [sectionId, setSectionId] = useState('roofFront');
  const [layerId, setLayerId] = useState('');
  const [quote, setQuote] = useState<Quote>();
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0); // bumps when an image finishes loading
  const editor = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ViewerHandle>(null);
  const dragging = useRef(false);

  const visible = product.sections.filter(s => s.visible(config.options));
  const section = visible.find(s => s.id === sectionId) ?? visible[0];
  const design = config.sections[section.id];
  const layer = design.layers.find(l => l.id === layerId);

  useEffect(() => renderSection(editor.current!, section, design), [section, design, revision]);

  useEffect(() => {
    let stale = false;
    setQuote(undefined);
    pricing.quote(config)
      .then(q => { if (!stale) setQuote(q); })
      .catch((e: Error) => { if (!stale) setMessage(e.message); });
    return () => { stale = true; };
  }, [config]);

  const editDesign = (fn: (d: SectionDesign) => SectionDesign) =>
    setConfig(c => ({ ...c, sections: { ...c.sections, [section.id]: fn(c.sections[section.id]) } }));
  const editLayer = (patch: Partial<Layer>) =>
    editDesign(d => ({ ...d, layers: d.layers.map(l => (l.id === layerId ? { ...l, ...patch } : l)) }));

  function addLayer(type: Layer['type'], value: string) {
    const id = crypto.randomUUID();
    const next: Layer = { id, type, value, x: 0.5, y: 0.65, size: type === 'text' ? 0.08 : 0.25, rotation: 0, color: '#ffffff' };
    editDesign(d => ({ ...d, layers: [...d.layers, next] }));
    setLayerId(id);
  }

  function upload(file?: File) {
    if (!file) return;
    if (file.size > 5_000_000) return setMessage('Choose an image under 5 MB.');
    const reader = new FileReader();
    reader.onload = async () => {
      const src = reader.result as string;
      try { await loadImage(src); addLayer('image', src); setRevision(r => r + 1); }
      catch { setMessage('That file could not be read as an image.'); }
    };
    reader.readAsDataURL(file);
  }

  function setOption(id: string, value: string) {
    setMessage('');
    setConfig(c => {
      const options = { ...c.options, [id]: value };
      if (!product.isAllowed(options)) {
        if (id === 'walls') options.half = 'none';
        else options.walls = 'none';
        setMessage('Three full walls cannot be combined with half walls, so the other choice was cleared.');
      }
      return { ...c, options };
    });
  }

  function drag(e: PointerEvent<HTMLCanvasElement>) {
    if (!dragging.current || !layer) return;
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    editLayer({ x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) });
  }

  return (
    <main>
      <section className="previews">
        <Viewer3D ref={viewer} product={product} config={config} revision={revision} />
        <nav>{visible.map(s => (
          <button key={s.id} aria-pressed={s.id === section.id} onClick={() => { setSectionId(s.id); setLayerId(''); }}>{s.label}</button>
        ))}</nav>
        <canvas ref={editor} className={`editor ${section.shape}`} aria-label={`2D editor: ${section.label}`}
          onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); drag(e); }}
          onPointerMove={drag}
          onPointerUp={() => { dragging.current = false; }} />
        <p>Select a layer, then drag on the 2D panel to position it.</p>
      </section>

      <aside>
        <h1>{product.title}</h1>
        {product.options.map(o => (
          <label key={o.id}>{o.label}
            <select value={config.options[o.id]} onChange={e => setOption(o.id, e.target.value)}>
              {o.values.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </label>
        ))}
        <h2>{section.label}</h2>
        <label>Fabric colour
          <input type="color" value={design.color} onChange={e => editDesign(d => ({ ...d, color: e.target.value }))} />
        </label>
        <button onClick={() => setConfig(c => ({ ...c, sections: Object.fromEntries(Object.entries(c.sections).map(([id, d]) => [id, { ...d, color: design.color }])) }))}>Use this colour on all sections</button>
        <button onClick={() => addLayer('text', 'Your text')}>Add text</button>
        <label>Upload image
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <ul>{design.layers.map(l => (
          <li key={l.id}><button aria-pressed={l.id === layerId} onClick={() => setLayerId(l.id)}>{l.type === 'text' ? l.value || 'Empty text' : 'Image'}</button></li>
        ))}</ul>
        {layer && <fieldset>
          <legend>Selected layer</legend>
          {layer.type === 'text' && <>
            <label>Text<input value={layer.value} maxLength={60} onChange={e => editLayer({ value: e.target.value })} /></label>
            <label>Text colour<input type="color" value={layer.color} onChange={e => editLayer({ color: e.target.value })} /></label>
          </>}
          {([['x', 'Horizontal', 0, 1, 0.01], ['y', 'Vertical', 0, 1, 0.01], ['size', 'Size', 0.03, 0.9, 0.01], ['rotation', 'Rotation', -180, 180, 1]] as const).map(([key, label, min, max, step]) => (
            <label key={key}>{label}<input type="range" min={min} max={max} step={step} value={layer[key]} onChange={e => editLayer({ [key]: Number(e.target.value) })} /></label>
          ))}
          <button onClick={() => editDesign(d => ({ ...d, layers: d.layers.filter(l => l.id !== layerId) }))}>Remove layer</button>
        </fieldset>}

        <div className="price" aria-live="polite">
          {quote ? <>
            {quote.lines.map(l => <div key={l.label}>{l.label}: ${l.amount}</div>)}
            <strong>Total ${quote.total}</strong>
          </> : 'Getting price…'}
        </div>
        <button className="primary" disabled={!quote} onClick={() => setMessage(addToCart(config, quote!))}>Add to cart</button>
        <button disabled={!quote} onClick={() => buildPdf(product, config, quote!, viewer.current?.snapshot()).save('tent-configuration.pdf')}>Download PDF</button>
        <p role="status">{message}</p>
      </aside>
    </main>
  );
}
