import { gifts, formatPrice, type Draft } from './samples';
import './ProductSummary.css';

export function ProductSummary({ draft }: { draft: Draft }) {
  const gift = gifts.find(item => item.key === draft.giftKey) ?? gifts[0];

  return <section className="product-summary" aria-label="Selected gift">
    <img className="product-artwork" src={gift.artwork} alt={`${gift.title} artwork`} width="500" height="500" />
    <div className="product-summary-details">
      <h2>{gift.title}</h2>
      <span className="product-price">{draft.kind === 'free' ? 'Free' : formatPrice(gift.price)}</span>
    </div>
  </section>;
}
