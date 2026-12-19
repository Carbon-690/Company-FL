import { useEffect, useRef, useState } from 'react';
import type { Design } from './Study';
import products from './products.json';
import './comparison.css';

const layouts = [
  { id: 'current', title: 'Current', short: 'Current' },
  { id: 'a', title: 'A · Cover tabs', short: 'A' },
  { id: 'b', title: 'B · Inline details', short: 'B' },
] as const;

export function Comparison({ design }: { design: Design }) {
  const params = new URLSearchParams(location.search);
  const [selected, setSelected] = useState(design);
  const [slug, setSlug] = useState(products.find(item => item.slug === params.get('gift'))?.slug ?? products[0].slug);
  const [phone, setPhone] = useState(params.get('size') === 'phone');
  const frame = useRef<HTMLIFrameElement>(null);
  const page = '/gifts/' + slug + '?design=' + selected;
  // Only toolbar changes replace the frame. In-page navigation keeps its own history.
  const [preview, setPreview] = useState({ url: page, key: 0 });

  function choose(design: Design, gift: string) {
    setSelected(design);
    setSlug(gift);
    setPreview(previous => ({ url: '/gifts/' + gift + '?design=' + design, key: previous.key + 1 }));
  }

  useEffect(() => {
    document.title = 'Compare gift pages · Forever Link';
    const onProduct = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      const chosen = products.find(item => item.slug === event.data?.product);
      if (chosen) setSlug(chosen.slug);
    };
    window.addEventListener('message', onProduct);
    return () => window.removeEventListener('message', onProduct);
  }, []);

  useEffect(() => {
    const query = new URLSearchParams({ design: selected, gift: slug });
    if (phone) query.set('size', 'phone');
    history.replaceState(history.state, '', '?' + query);
  }, [selected, slug, phone]);

  return <main className="compare" data-phone={phone}>
    <div className="compare-row">
      <div role="group" aria-label="Page design">
        {layouts.map(option => <button key={option.id} type="button" aria-pressed={option.id === selected}
          aria-label={option.title} onClick={() => choose(option.id, slug)}>
          <span>{option.title}</span><span>{option.short}</span>
        </button>)}
      </div>
      <select value={slug} aria-label="Gift to preview" onChange={event => choose(selected, event.target.value)}>
        {products.map(item => <option key={item.id} value={item.slug}>{item.title}</option>)}
      </select>
      <button className="phone-button" aria-pressed={phone} onClick={() => setPhone(!phone)}>
        <svg viewBox="0 0 20 24" width="16" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="3" y="1.5" width="14" height="21" rx="2.6" /><path d="M8 19.5h4" />
        </svg>Phone view
      </button>
      <a href={page} target="_blank" rel="noreferrer" aria-label="Open this design in a new tab" title="Open this design in a new tab">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M13 4h7v7m0-7L10 14m1-9H4v15h15v-7" />
        </svg>
      </a>
    </div>
    <div className="sample">
      <iframe name="product-review" title="Forever Link product page" key={preview.key} src={preview.url} ref={frame} />
    </div>
  </main>;
}
