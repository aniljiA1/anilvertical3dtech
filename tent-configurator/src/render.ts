import type { SectionDef, SectionDesign, Layer } from './types';

// One renderer feeds the 2D editor, the 3D textures and the PDF, so they cannot drift apart.
const cache = new Map<string, HTMLImageElement>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { cache.set(src, img); resolve(img); };
    img.onerror = reject;
    img.src = src;
  });
}

function drawLayer(ctx: CanvasRenderingContext2D, s: SectionDef, l: Layer) {
  ctx.save();
  ctx.translate(l.x * s.width, l.y * s.height);
  ctx.rotate((l.rotation * Math.PI) / 180);
  const size = l.size * s.width;
  if (l.type === 'text') {
    ctx.fillStyle = l.color;
    ctx.font = `bold ${size}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(l.value, 0, 0);
  } else {
    const img = cache.get(l.value);
    if (img) {
      const h = (size * img.height) / img.width;
      ctx.drawImage(img, -size / 2, -h / 2, size, h);
    }
  }
  ctx.restore();
}

export function renderSection(canvas: HTMLCanvasElement, s: SectionDef, d: SectionDesign) {
  canvas.width = s.width;
  canvas.height = s.height;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.fillStyle = d.color;
  ctx.fillRect(0, 0, s.width, s.height);
  d.layers.forEach(l => drawLayer(ctx, s, l));
  ctx.restore();
}
