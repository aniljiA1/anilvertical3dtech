export interface Layer {
  id: string;
  type: 'text' | 'image';
  value: string; // text content, or image data URL
  x: number; // centre, 0..1 of section width
  y: number; // centre, 0..1 of section height
  size: number; // width (image) or font height (text), relative to section width
  rotation: number;
  color: string;
}
export interface SectionDesign { color: string; layers: Layer[] }
export interface Configuration {
  schemaVersion: 1;
  productId: string;
  options: Record<string, string>;
  sections: Record<string, SectionDesign>;
}
export interface OptionDef { id: string; label: string; values: { id: string; label: string }[] }
export interface SectionDef {
  id: string; label: string; width: number; height: number;
  shape: 'rect' | 'triangle';
  visible: (o: Record<string, string>) => boolean;
}
/** Everything product-specific lives in one of these. */
export interface ProductDefinition {
  id: string; title: string; options: OptionDef[]; sections: SectionDef[];
  isAllowed: (o: Record<string, string>) => boolean;
}
export interface Quote { sku: string; lines: { label: string; amount: number }[]; total: number; currency: 'USD' }
