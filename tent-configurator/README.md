# 10x10 Logo Canopy Tent: Interactive Product Configurator


**Live demo:** https://YOUR-PROJECT.vercel.app *(replace with your Vercel link after deploying)*
**Repository:** https://github.com/YOUR-USERNAME/tent-configurator *(replace with your repo link)*

React + TypeScript configurator with a 2D editor, a 3D preview, mock pricing and Shopify integration, and a PDF production summary. It replicates https://mvpvisuals.com/products/10x10-custom-canopy-tent.

## Run

```bash
npm install
npm run dev      # http://localhost:5173 (iframe demo at /embed-example.html)
npm run build    # type-check and bundle to dist/
```

Deploy to Vercel: import the repository, framework preset **Vite**, build command `npm run build`, output directory `dist`. Set `VITE_PRICING_URL` to use a real pricing API instead of the mock.

## Project structure

```
tent-configurator/
├── index.html
├── package.json
├── tsconfig.json
├── public/
│   ├── embed-example.html   # parent-page iframe + cart handler
│   └── models/tent.glb      # compressed 3D tent model
└── src/
    ├── main.tsx             # entry point
    ├── App.tsx              # UI and state
    ├── Viewer3D.tsx         # Three.js scene, GLB loading, texture sync
    ├── product.ts           # product definition (options, sections, rules)
    ├── types.ts             # Configuration, ProductDefinition, Quote
    ├── render.ts            # shared canvas renderer (2D, 3D, PDF)
    ├── pdf.ts               # production summary PDF
    ├── styles.css
    └── api/
        ├── pricing.ts       # PricingService: mock + HTTP
        └── shopify.ts       # add-to-cart payload + postMessage bridge
```

## NPM dependencies

| Package | Version | Purpose |
|---|---|---|
| react, react-dom | ^18.3.1 | UI |
| three | ^0.169.0 | 3D preview, GLB loader, orbit controls |
| jspdf | ^4.0.0 | PDF generation |
| typescript | ^5.6.3 | Type checking (dev) |
| vite | ^6.0.0 | Dev server and bundler (dev) |
| @types/react, @types/react-dom, @types/three | 18.3.x / 18.3.x / ^0.169.0 | Type definitions (dev) |

## Architecture

- **One source of truth:** a versioned `Configuration` JSON object. Layer positions are relative (0 to 1).
- **2D/3D sync:** `render.ts` draws each section to a canvas. The 2D editor shows it, the 3D scene uses it as a texture and the PDF embeds it.
- **Reusable:** a product is data in `product.ts`. A new product needs a definition, pricing data and its model settings in `Viewer3D.tsx`.
- **Pricing:** the `PricingService` interface returns `{ sku, lines, total }`. The mock holds the variant table plus a demo artwork fee, and the UI never computes prices.
- **Shopify:** `shopify.ts` posts `{ sku, properties, configuration, quote }` to the parent page. The parent maps the SKU to a variant and calls `/cart/add.js`.


## Limitations

- The supplied model is 8x8 and has no UVs, so canopy artwork is projected onto it at load time. Walls are generated planes.
- The browser quote is for display only. Production needs server-side pricing (Draft Order or Cart Transform) and backend storage for images and PDFs, linked to the order.
- Double-sided walls repeat the outside artwork. There is no undo and no automated tests.

**Author:** 
-- Anil Kumar --
