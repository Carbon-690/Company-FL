import { formatMoney, type BackendProduct } from '../../lib/backend';

export function ProductSummary({ product }: { product: BackendProduct }) {
  const artwork = product.cover_image?.url || product.image_url;
  return <section className="product-summary" aria-label="Selected gift">
    {artwork && <img className="product-artwork" src={artwork} alt={product.cover_image?.alt || product.image_alt || `${product.title} artwork`} width="500" height="500" />}
    <div className="product-summary-details">
      <h2>{product.title}</h2>
      <span className="product-price">{product.kind === 'free' ? 'Free' : formatMoney(product.price_minor, product.currency)}</span>
    </div>
  </section>;
}
