import type { Configuration, Quote } from '../types';

export function cartPayload(config: Configuration, quote: Quote) {
  // Image data is too large for line item properties; a backend should store it under this ID.
  const configurationId = crypto.randomUUID();
  return {
    type: 'configurator:add-to-cart',
    item: {
      sku: quote.sku,
      quantity: 1,
      properties: { _configuration_id: configurationId, ...config.options, _quoted_total: String(quote.total) },
    },
    configuration: config,
    quote,
  };
}

export function addToCart(config: Configuration, quote: Quote): string {
  const payload = cartPayload(config, quote);
  if (window.parent === window) {
    console.info('Mock Shopify cart', payload);
    return 'Added to mock cart (payload is in the console).';
  }
  // Only send to the storefront origin named in ?parent=
  const origin = new URLSearchParams(location.search).get('parent');
  if (!origin) return 'Cannot add to cart: the embed URL has no parent origin.';
  window.parent.postMessage(payload, origin);
  return 'Sent to the store cart.';
}
