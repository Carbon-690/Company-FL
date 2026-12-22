import { useLayoutEffect, useRef, useState } from 'react';
import { backendRequest, type BackendProduct } from '../lib/backend';
import { invalidateCatalog } from '../lib/useCatalog';
import { ArrowIcon } from './icons';
import { LoadingIndicator } from './LoadingSkeleton';
import { useStoreOrderDrag } from './useStoreOrderDrag';
import styles from './AdminWorkspace.module.css';

export function AdminStoreOrder({ products, onSave, onCancel }: {
  products: BackendProduct[];
  onSave: (products: BackendProduct[]) => void;
  onCancel: () => void;
}) {
  const [original] = useState(() => products.filter(gift => gift.published));
  const [order, setOrder] = useState(original);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const movedControl = useRef<HTMLSelectElement | HTMLButtonElement | null>(null);
  const changed = order.some((gift, index) => gift.id !== original[index].id);
  const drag = useStoreOrderDrag(move);
  const busy = saving || !!drag.preview;

  // Keep the moved gift in reach after a jump or repeated keyboard moves.
  useLayoutEffect(() => {
    const control = movedControl.current;
    if (!control) return;
    movedControl.current = null;
    const row = control.closest('li');
    const target = control.disabled ? row?.querySelector('select') : control;
    target?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [order]);

  function move(from: number, to: number, control?: HTMLSelectElement | HTMLButtonElement) {
    const next = [...order];
    const [gift] = next.splice(from, 1);
    next.splice(to, 0, gift);
    movedControl.current = control ?? null;
    setOrder(next);
    setAnnouncement(`${gift.title} moved to position ${to + 1} of ${next.length}.`);
    setError('');
  }

  async function save() {
    if (busy || !changed) return;
    setSaving(true);
    setError('');
    try {
      const result = await backendRequest<{ products: BackendProduct[] }>('admin.catalog.reorder', {
        expected_order: original.map(gift => gift.id),
        product_ids: order.map(gift => gift.id),
      });
      const published = result?.products?.filter(gift => gift.published) ?? [];
      if (published.length !== order.length || published.some((gift, index) => gift.id !== order[index].id)) {
        throw new Error('Could not confirm the saved order. Cancel and refresh records to check it.');
      }
      invalidateCatalog();
      onSave(result.products);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save the store order. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return <section aria-labelledby="store-order-title">
    <h2 id="store-order-title" className={styles.editorTitle}>Store order</h2>
    <p className={styles.contextNote}>Hold and drag a gift, choose a number or use the arrows. Save to update the Store and homepage.</p>
    <span className="sr-only" role="status">{announcement}</span>
    <ol ref={drag.list} className={styles.storeOrder} data-dragging={!!drag.preview || undefined}>
      {order.map((gift, index) => {
        const position = drag.position(index);
        const held = drag.preview?.from === index;
        const shift = drag.preview && !held ? (position - index) * drag.preview.height : 0;
        return <li key={gift.id} data-held={held || undefined} style={shift ? { transform: `translateY(${shift}px)` } : undefined}>
          <div className={styles.dragArea} onPointerDown={saving ? undefined : event => drag.start(event, index)}
            onContextMenu={event => event.preventDefault()}>
            <span data-grip="" aria-hidden="true">
              <svg width="20" height="24" viewBox="0 0 20 24" fill="currentColor">
                <circle cx="6" cy="5" r="2" /><circle cx="14" cy="5" r="2" />
                <circle cx="6" cy="12" r="2" /><circle cx="14" cy="12" r="2" />
                <circle cx="6" cy="19" r="2" /><circle cx="14" cy="19" r="2" />
              </svg>
            </span>
            {gift.image_url && <img src={gift.image_url} alt="" draggable={false} width="48" height="48" />}
            <strong>{gift.title}</strong>
          </div>
          <select aria-label={`Position of ${gift.title}`} disabled={busy} value={position + 1}
            onChange={event => move(index, Number(event.currentTarget.value) - 1, event.currentTarget)}>
            {order.map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          <div className={styles.moveButtons}>
            <button className={styles.secondary} type="button" aria-label={`Move ${gift.title} up`} disabled={busy || index === 0}
              onClick={event => move(index, index - 1, event.currentTarget)}><ArrowIcon /></button>
            <button className={styles.secondary} type="button" aria-label={`Move ${gift.title} down`} disabled={busy || index === order.length - 1}
              onClick={event => move(index, index + 1, event.currentTarget)}><ArrowIcon /></button>
          </div>
        </li>;
      })}
    </ol>
    <div ref={drag.actions} className={styles.orderActions}>
      {error && <div className={styles.errorPanel}><p role="alert">{error}</p></div>}
      <span className={styles.muted}>{changed ? 'Unsaved changes' : `${order.length} published gifts`}</span>
      <button type="button" className={styles.secondary} disabled={busy} onClick={onCancel}>Cancel</button>
      <button type="button" className={styles.primary} disabled={!changed || busy} onClick={save}>
        {saving ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Save order'}
      </button>
    </div>
  </section>;
}
