# 10x10 canopy tent configurator

```bash
npm install
npm run dev      # app; /embed-example.html shows the iframe integration
npm run build    # type-check and output dist/ (deploy to Vercel, Netlify, etc.)
```

## Architecture
- `product.ts`: options, sections and compatibility rules as data.
- `types.ts`: the versioned `Configuration` JSON, the single source of truth.
- `render.ts`: one canvas renderer for the 2D editor, 3D textures and PDF, which keeps them in sync.
- `Viewer3D.tsx`: Three.js scene, renders on demand and disposes GPU resources.
- `api/pricing.ts`: `PricingService` interface; mock by default, HTTP when `VITE_PRICING_URL` is set.
- `api/shopify.ts`: cart payload, sent to the parent storefront with `postMessage`.

A new product needs a `ProductDefinition`, pricing data and its own `MODEL`, `PANELS` and `WALLS` settings in `Viewer3D.tsx`.

## Before production
- **Price enforcement:** the client quote is display only. `/cart/add.js` charges the variant price, so the demo artwork fee is not charged. Use a server-created Draft Order, a Cart Transform function or add-on variants, and re-price on the server.
- **Order attachment:** upload the configuration, images and PDF (`doc.output('blob')`) to a backend under `_configuration_id`, then link them from an order webhook.
- **Cart mapping:** fill in `VARIANTS` in the embed script. The add-to-cart call works only on a Shopify storefront.

## 3D model
`public/models/tent.glb` is the supplied `Tent_8_8.glb`, scaled to 10 units (no 10x10 model was supplied). It has no UVs, so canopy UVs are projected per side at load time. Expect some stretching on steep areas; authored UVs would give print-accurate placement. Walls are generated planes.

## Simplifications
Double-sided walls repeat the outside artwork. There is no undo, layer scaling handles or automated test suite.

## Reference data
Variant prices come from the reference page. Its canopy-only, one double-sided wall plus single half walls price ($1,097) breaks the pattern of the other frames, so confirm it with the store.
