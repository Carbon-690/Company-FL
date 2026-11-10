import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { gifts, type Gift } from '../data/gifts';
import { ArrowIcon, CloseIcon, GiftIcon, HeartIcon, PictureIcon, PlayIcon, SearchIcon, WandIcon } from './icons';
import styles from './GiftShop.module.css';

const categories = [
  { id: 'all', label: 'All gifts' },
  { id: 'love', label: 'Love & romance' },
  { id: 'anniversary', label: 'Anniversaries' },
  { id: 'care', label: 'A little care' },
  { id: 'sorry', label: 'Say sorry' },
];
const illustrations: Record<string, string> = {
  xxx2: 'melody', xxx1: 'romance', xxx4: 'kiss', xxx3: 'hug', xxx5: 'promises',
};
const shortDescriptions: Record<string, string> = {
  xxx2: 'Your song. Your words. A beautiful little secret.',
  xxx1: 'A love story only the two of you could tell.',
  xxx4: 'A little affection, across any distance.',
  xxx3: 'For the days you wish you could be there.',
  xxx5: 'Little promises. A whole lot of you.',
};
const showcase = [gifts[1], gifts[0], gifts[4], gifts[3], gifts[2]];
const storageKey = 'foreverlink.saved-gifts.v1';
const artwork = (gift: Gift) => `/assets/shop/${illustrations[gift.id]}.webp`;
const price = (gift: Gift) => Number(gift.price.replace(/[^\d.]/g, '')) || 0;

function PauseIcon({ paused }: { paused: boolean }) {
  return paused ? <PlayIcon /> : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M9 5v14M15 5v14" /></svg>;
}

function GiftPreview({ gift, onClose }: { gift: Gift; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    const trigger = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    close.current?.focus();
    return () => { element.close(); document.body.style.overflow = overflow; trigger?.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="gift-preview-title" onCancel={event => { event.preventDefault(); onClose(); }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]');
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    <button ref={close} type="button" className={styles.dialogClose} aria-label="Close gift preview" onClick={onClose}><CloseIcon /></button>
    <img className={styles.previewArtwork} src={artwork(gift)} alt="" width="1024" height="768" />
    <div className={styles.previewBody}>
      <span className={styles.smallLabel}>A PERSONAL LITTLE GESTURE</span>
      <h2 id="gift-preview-title">{gift.title}</h2>
      <p>{gift.description}</p>
      <ul className={styles.features} aria-label="Gift features">{gift.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
      <div className={styles.previewPrice}><strong>{gift.price}</strong><span>Sample price · frontend preview</span></div>
      <a className={styles.primary} href={gift.preview} target="_blank" rel="noopener noreferrer">Open interactive demo <ArrowIcon /></a>
      <p className={styles.demoNote}>Opens a sample gift in a new tab. Personalization and ordering are coming later.</p>
    </div>
  </dialog>;
}

function FeaturedGifts({ onPreview, previewOpen, ready }: { onPreview: (gift: Gift) => void; previewOpen: boolean; ready: boolean }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    const visibility = () => setVisible(!document.hidden);
    update(); visibility();
    query.addEventListener('change', update);
    document.addEventListener('visibilitychange', visibility);
    return () => { query.removeEventListener('change', update); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  useEffect(() => {
    if (paused || hovered || focused || reducedMotion || !visible || previewOpen) return;
    const timer = window.setInterval(() => setActive(index => (index + 1) % showcase.length), 6000);
    return () => window.clearInterval(timer);
  }, [paused, hovered, focused, reducedMotion, visible, previewOpen]);
  const rotate = (direction: number) => setActive(index => (index + direction + showcase.length) % showcase.length);
  return <div className={styles.showcase} role="region" aria-label="Featured gifts" aria-roledescription="carousel"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className={styles.deck}>
      {showcase.map((gift, index) => {
        const offset = ((index - active + showcase.length + 2) % showcase.length) - 2;
        return <div key={gift.id} className={styles.polaroid} data-position={offset} aria-hidden={offset !== 0} inert={offset !== 0}>
          <button type="button" disabled={!ready} className={styles.featuredPreview} aria-label="Preview featured gift" onClick={() => onPreview(gift)}>
            <img src={artwork(gift)} alt="" width="1024" height="768" loading={index === 0 ? 'eager' : 'lazy'} />
            <span className={styles.featuredPlay}><PlayIcon /></span>
          </button>
          <span className={styles.polaroidCaption}>{gift.title}<HeartIcon /></span>
        </div>;
      })}
    </div>
    <div className={styles.carouselControls}>
      <button className={styles.carouselArrow} type="button" disabled={!ready} aria-label="Previous featured gift" onClick={() => rotate(-1)}><ArrowIcon /></button>
      <div className={styles.dots}>{showcase.map((gift, index) => <button key={gift.id} type="button" disabled={!ready} aria-label={`Show ${gift.title}`} aria-pressed={index === active} onClick={() => setActive(index)}><span /></button>)}</div>
      <button className={styles.carouselArrow} type="button" disabled={!ready} aria-label="Next featured gift" onClick={() => rotate(1)}><ArrowIcon /></button>
      <button className={styles.rotation} type="button" disabled={!ready} aria-label={paused ? 'Resume gift rotation' : 'Pause gift rotation'} aria-pressed={paused} onClick={() => setPaused(value => !value)}><PauseIcon paused={paused} /></button>
    </div>
    <span className="sr-only" aria-live={paused || focused || reducedMotion ? 'polite' : 'off'}>{showcase[active].title}, gift {active + 1} of {showcase.length}</span>
  </div>;
}

export function GiftShop() {
  const controls = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('featured');
  const [saved, setSaved] = useState<string[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);
  const [preview, setPreview] = useState<Gift | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    const element = controls.current;
    if (!element) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const dock = parseFloat(getComputedStyle(element).top);
      element.dataset.docked = String(Math.abs(element.getBoundingClientRect().top - dock) < 1);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const resize = new ResizeObserver(schedule);
    resize.observe(element);
    if (element.parentElement) resize.observe(element.parentElement);
    const header = document.querySelector('header');
    if (header) resize.observe(header);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    update();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(stored)) setSaved([...new Set(stored.filter((id): id is string => typeof id === 'string' && gifts.some(gift => gift.id === id)))]);
    } catch { setStorageAvailable(false); }
    setStorageReady(true);
  }, []);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visibleGifts = gifts.filter(gift => (category === 'all' || gift.categories.includes(category))
    && (!savedOnly || saved.includes(gift.id))
    && words.every(word => `${gift.title} ${gift.description} ${gift.search} ${gift.features.join(' ')}`.toLowerCase().includes(word)));
  if (sort !== 'featured') visibleGifts.sort((a, b) => sort === 'price-low' ? price(a) - price(b) : price(b) - price(a));
  const filtered = Boolean(query || category !== 'all' || savedOnly);
  function clearFilters() { setQuery(''); setCategory('all'); setSavedOnly(false); setSort('featured'); }
  function toggleSaved(gift: Gift) {
    const exists = saved.includes(gift.id);
    const next = exists ? saved.filter(id => id !== gift.id) : [...saved, gift.id];
    // Persist before acknowledging the action so an immediate reload keeps it.
    try { localStorage.setItem(storageKey, JSON.stringify(next)); setStorageAvailable(true); } catch { setStorageAvailable(false); }
    setSaved(next);
    setAnnouncement(`${gift.title} ${exists ? 'removed from' : 'added to'} your saved gifts.`);
  }
  return <div className={styles.shop}>
    <section className={styles.hero} aria-labelledby="shop-title" data-aura-section="hero">
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <h1 id="shop-title">A little gift.<br /><em>A forever feeling.</em></h1>
          <p>Turn your words, memories and favourite songs into something only you could give.</p>
          <a className={styles.primary} href="#gift-collection">Find their gift <ArrowIcon /></a>
        </div>
        <FeaturedGifts onPreview={setPreview} previewOpen={preview !== null} ready={storageReady} />
      </div>
      <svg className={styles.thread} viewBox="0 0 1440 120" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M-50 70C150-10 280 150 470 58c70-36 56-77 31-60-28 18-6 48 35 62 50-48 41-76 16-66-20 8-26 31-16 66C760 170 1040-10 1490 74" /></svg>
    </section>
    <div className={styles.principles} aria-label="Made for meaningful moments">
      <span><PictureIcon />Made personal</span><span><WandIcon />Made to interact</span><span><HeartIcon />Made for their screen</span>
    </div>
    <section id="gift-collection" className={styles.collection} aria-label="Gift collection" aria-busy={!storageReady} data-aura-section="storefront">
      <div className={styles.collectionHeading}>
        <div><h2>Find a gift that feels like them.</h2><p>A small collection. A very personal gesture.</p></div>
        <button className={styles.savedButton} type="button" disabled={!storageReady} aria-label="Saved gifts" aria-pressed={savedOnly} onClick={() => setSavedOnly(value => !value)}><HeartIcon fill={savedOnly ? 'currentColor' : 'none'} /><span>Saved <span className={styles.savedCount}>{saved.length}</span></span></button>
      </div>
      <div ref={controls} className={styles.stickyControls} role="search" aria-label="Gift search and filters">
        <div className={styles.searchWrap}>
          <SearchIcon /><input type="search" disabled={!storageReady} aria-label="Search gifts" placeholder="Search gifts, feelings, little moments…" value={query} onChange={event => setQuery(event.target.value)} />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><CloseIcon /></button>}
        </div>
        <div className={styles.filterRow}>
          <div className={styles.categories} role="group" aria-label="Gift occasions">{categories.map(item => <button key={item.id} type="button" disabled={!storageReady} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.id === 'love' && <HeartIcon />}{item.label}</button>)}</div>
          <label className={styles.sort}><span>Sort by:</span><select disabled={!storageReady} aria-label="Sort gifts" value={sort} onChange={event => setSort(event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
        </div>
        <div className={styles.resultRow}><p role="status" aria-live="polite">{visibleGifts.length} {visibleGifts.length === 1 ? 'gift' : 'gifts'}{savedOnly ? ' saved for later' : ' to make their day'}</p>{filtered && <button type="button" onClick={clearFilters}>Clear filters <CloseIcon /></button>}</div>
      </div>
      {savedOnly && <p className={styles.savedNote}>{storageAvailable ? 'Your favourites are saved in this browser.' : 'Your favourites will stay available during this visit.'}</p>}
      {visibleGifts.length ? <div className={styles.grid}>
        {visibleGifts.map(gift => {
          const isSaved = saved.includes(gift.id);
          return <article className={styles.card} key={gift.id} aria-label={gift.title}>
            <div className={styles.cardImage}>
              <button type="button" disabled={!storageReady} className={styles.cardPreview} aria-label={`Preview ${gift.title}`} onClick={() => setPreview(gift)}><img src={artwork(gift)} alt="" width="1024" height="768" loading="lazy" /><span className={styles.play}><PlayIcon /></span><span className={styles.previewLabel}>Take a peek</span></button>
              <button className={styles.favorite} type="button" disabled={!storageReady} aria-label={`${isSaved ? 'Unsave' : 'Save'} ${gift.title}`} aria-pressed={isSaved} onClick={() => toggleSaved(gift)}><HeartIcon fill={isSaved ? 'currentColor' : 'none'} /></button>
            </div>
            <div className={styles.cardBody}><h3>{gift.title}</h3><p>{shortDescriptions[gift.id]}</p><div className={styles.cardBottom}><strong>{gift.price}</strong><button type="button" disabled={!storageReady} className={styles.cardArrow} aria-label={`Explore ${gift.title}`} onClick={() => setPreview(gift)}><ArrowIcon /></button></div></div>
          </article>;
        })}
      </div> : <div className={styles.empty}><GiftIcon /><h3>No gifts found, yet.</h3><p>{savedOnly && saved.length === 0 ? 'Tap a little heart on any gift to keep it here.' : 'Try another feeling, or give all our gifts a little look.'}</p><button type="button" className={styles.primary} onClick={clearFilters}>Explore all gifts <ArrowIcon /></button></div>}
      <p className={styles.previewNote}>Preview collection · Sample prices. Ordering opens later.</p>
    </section>
    <section className={styles.custom} aria-labelledby="custom-gift-title" data-aura-section="invitation">
      <img src="/assets/shop/promises.webp" alt="A sleeping cat beside a ribbon-tied love letter" width="1024" height="768" loading="lazy" />
      <div className={styles.customCopy}><h2 id="custom-gift-title">Some stories need<br /><em>something all their own.</em></h2><p>Have a beautifully specific idea? Let’s make it personal.</p><Link className={styles.lightButton} to="/custom">Explore custom gifts <ArrowIcon /></Link></div>
    </section>
    <p className={styles.signoff}><HeartIcon />A little thought. A lasting feeling.</p>
    <span className="sr-only" role="status" aria-live="polite">{announcement}</span>
    {preview && <GiftPreview gift={preview} onClose={() => setPreview(null)} />}
  </div>;
}
