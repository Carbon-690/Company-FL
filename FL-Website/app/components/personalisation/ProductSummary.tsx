import { formatMoney, type BackendProduct } from '../../lib/backend';
import { coverSources } from '../../lib/cover-sources';

export function ProductSummary({ product }: { product: BackendProduct }) {
  const artwork = coverSources(product.cover_image?.url || product.image_url, product.cover_image, '(max-width: 760px) 88px, min(38vw, 480px)');
  return <section className="product-summary" aria-label="Selected gift">
    {artwork && <img className="product-artwork" {...artwork} alt={product.cover_image?.alt || product.image_alt || `${product.title} artwork`} width="500" height="500" decoding="async" fetchPriority="low" />}
    <div className="product-summary-details">
      <h2>{product.title}</h2>
      <span className="product-price">{product.kind === 'free' ? 'Free' : formatMoney(product.price_minor, product.currency)}</span>
    </div>
  </section>;
}
