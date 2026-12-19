import { InkArrow, ScarfDiamonds } from './StorefrontArtwork';

// The Pages build also renders this screen without a router, auth or JavaScript.
const messages = {
  page: {
    label: 'Error 404', title: <>Page <em>not found.</em></>,
    detail: 'This page may have moved, or the gift you’re looking for may no longer be available.',
  },
  gift: {
    label: 'Error 404', title: <>Gift <em>not found.</em></>,
    detail: 'This gift may no longer be available. You can still browse the rest of the collection.',
  },
  unavailable: {
    label: 'Personalisation', title: <>This gift is <em>unavailable.</em></>,
    detail: 'We can’t open this gift for personalisation. Please choose another gift from the store.',
  },
  catalogue: {
    label: 'Gift store', title: <>We couldn’t load <em>the gifts.</em></>,
    detail: 'The catalogue is temporarily unavailable. Please try again in a moment.',
  },
  error: {
    label: 'Page error', title: <>Something <em>went wrong.</em></>,
    detail: <>We couldn’t display this page. Try loading it again, or <a href="/help#contact-support">contact us</a> if the problem continues.</>,
  },
  draft: {
    label: 'Personalisation', title: <>Your saved draft <em>could not be opened.</em></>,
  },
};

type PageErrorProps = { embedded?: boolean } & (
  | { kind: Exclude<keyof typeof messages, 'draft'> }
  | { kind: 'draft'; detail: string }
);

export function PageError(props: PageErrorProps) {
  const { kind, embedded } = props;
  const { label, title } = messages[kind];
  const detail = kind === 'draft' ? props.detail : messages[kind].detail;
  const retry = kind === 'catalogue' || kind === 'error' || kind === 'draft';
  return <section className="page-error" data-paper-page data-error={kind} aria-labelledby="error-title">
    {!embedded && <header>
      <a className="error-logo" href="/" aria-label="Forever Link home">Forever Link<span>.</span></a>
      <a href="/help">Help &amp; Support <InkArrow /></a>
    </header>}
    <div className="error-layout">
      <div className={retry ? 'error-ribbon' : 'error-signpost'} aria-hidden="true" />
      <div className="error-copy">
        <p className="error-label"><ScarfDiamonds />{label}</p>
        <h1 id="error-title">{title}</h1>
        <p role={kind === 'draft' || kind === 'unavailable' || kind === 'catalogue' || embedded ? 'alert' : undefined}>{detail}</p>
        <nav aria-label="Find your way">
          {retry ?
            <button type="button" onClick={() => window.location.reload()}>
              {kind === 'draft' ? 'Try opening my draft again' : 'Try again'} <InkArrow />
            </button> :
            <a href="/gifts">{kind === 'unavailable' || embedded ? 'Back to gifts' : 'Explore digital gifts'} <InkArrow /></a>}
          {kind === 'catalogue' ? <a href="/help#contact-support">Contact support</a>
            : kind === 'draft' ? <a href="/account#orders">My orders</a>
            : kind === 'error' ? <a href="/gifts">Explore digital gifts</a>
            : <a href="/">Return home</a>}
        </nav>
      </div>
    </div>
  </section>;
}
