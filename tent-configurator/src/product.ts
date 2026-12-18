import type { Configuration, ProductDefinition } from './types';

const v = (id: string, label: string) => ({ id, label });
const hasWall = (w: string) => w !== 'none';

export const canopy: ProductDefinition = {
  id: 'canopy-10x10',
  title: '10x10 Logo Canopy Tent',
  options: [
    { id: 'frame', label: 'Size', values: [v('frame', 'Canopy with frame'), v('canopy', 'Canopy only (no frame)'), v('light', 'Canopy with light-up frame')] },
    { id: 'walls', label: 'Side walls', values: [v('none', 'None'), v('s1', '1 wall, single-sided'), v('s3', '3 walls, single-sided'), v('d1', '1 wall, double-sided'), v('d3', '3 walls, double-sided')] },
    { id: 'half', label: 'Half walls (set of 2)', values: [v('none', 'None'), v('s', 'Single-sided'), v('d', 'Double-sided')] },
  ],
  sections: [
    { id: 'roofFront', label: 'Canopy front', width: 1000, height: 600, shape: 'triangle', visible: () => true },
    { id: 'roofRight', label: 'Canopy right', width: 1000, height: 600, shape: 'triangle', visible: () => true },
    { id: 'roofBack', label: 'Canopy back', width: 1000, height: 600, shape: 'triangle', visible: () => true },
    { id: 'roofLeft', label: 'Canopy left', width: 1000, height: 600, shape: 'triangle', visible: () => true },
    { id: 'back', label: 'Back wall', width: 1000, height: 650, shape: 'rect', visible: o => hasWall(o.walls) },
    { id: 'left', label: 'Left wall', width: 1000, height: 650, shape: 'rect', visible: o => o.walls.endsWith('3') },
    { id: 'right', label: 'Right wall', width: 1000, height: 650, shape: 'rect', visible: o => o.walls.endsWith('3') },
    { id: 'halfLeft', label: 'Left half wall', width: 1000, height: 325, shape: 'rect', visible: o => o.half !== 'none' },
    { id: 'halfRight', label: 'Right half wall', width: 1000, height: 325, shape: 'rect', visible: o => o.half !== 'none' },
  ],
  // The store offers no half walls together with three full walls.
  isAllowed: o => !(o.walls.endsWith('3') && o.half !== 'none'),
};

export const initialConfig = (p: ProductDefinition): Configuration => ({
  schemaVersion: 1,
  productId: p.id,
  options: Object.fromEntries(p.options.map(o => [o.id, o.values[0].id])),
  sections: Object.fromEntries(p.sections.map(s => [s.id, { color: '#1f4e9a', layers: [] }])),
});
