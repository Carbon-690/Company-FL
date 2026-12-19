import type { PersonalizationRecord } from '../lib/backend';
import { valentineMilestones } from '../lib/personalization';
import { RecordStatus } from './AccountStationery';
import styles from './SavedPersonalisation.module.css';

function writtenDate(value: string) {
  const day = new Date(value);
  if (Number.isNaN(day.valueOf())) return value;
  return day.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    timeZone: value.length === 10 ? 'UTC' : undefined,
  });
}

export function SavedPersonalisation({ record }: { record: PersonalizationRecord }) {
  const { data, locked_at } = record.personalization;
  const filename = (id: string) => record.uploads.find(file => file.id === id)?.filename;
  const music = Array.isArray(data.music) ? data.music : data.music ? [data.music] : [];
  const wishlist = [data.bucket_list, ...(data.bucket_list_extra || [])].filter(Boolean);
  const photos = data.photos || [];
  const promises = data.promises || [];
  return <section className={styles.sheet} aria-label="Saved personalisation">
    <header>
      <RecordStatus tone="ready">Locked</RecordStatus>
      {locked_at && <time dateTime={locked_at}>{writtenDate(locked_at)}</time>}
    </header>
    <dl>
      {data.recipient && <div><dt>For</dt><dd>{data.recipient}</dd></div>}
      {data.sender && <div><dt>From</dt><dd>{data.sender}</dd></div>}
      {record.template_key === 'our-evening' && <>
        {data.messages?.map((line, i) => <div key={i}><dt>Message {i + 1} · {data.times?.[i]}</dt><dd>{line}</dd></div>)}
        {photos.map((id, i) => <div key={id}>
          <dt>Photo {i + 1} · {data.captions?.[i]}</dt><dd>{data.notes?.[i]}</dd>
          <dd className={styles.file}>{filename(id) || 'File name unavailable'}</dd>
        </div>)}
      </>}
      {data.message && <div><dt>Your message</dt><dd>{data.message}</dd></div>}
      {data.story && <div><dt>Your story</dt><dd>{data.story}</dd></div>}
      {data.dates?.some(Boolean) && <div><dt>Special dates</dt><dd>{data.dates.filter(Boolean).map(writtenDate).join(' · ')}</dd></div>}
      {valentineMilestones.map(({ date, note, label }) => (data[date] || data[note]) && <div key={date}>
        <dt>{label}</dt>
        {data[date] && <dd>{writtenDate(data[date])}</dd>}
        {data[note] && <dd>{data[note]}</dd>}
      </div>)}
      {data.promise && <div><dt>Scratch card message</dt><dd>{data.promise}</dd></div>}
      {wishlist.length > 0 && <div><dt>Bucket list</dt>{wishlist.map((item, i) => <dd key={i}>{item}</dd>)}</div>}
      {promises.map((words, i) => words && <div key={i}>
        <dt>Promise {i + 1}</dt><dd>{words}</dd>
        {record.template_key !== 'our-evening' && photos[i] && <dd className={styles.file}>Photo {i + 1} · {filename(photos[i]) || 'File name unavailable'}</dd>}
      </div>)}
      {record.template_key !== 'our-evening' && photos.map((id, i) => id && !promises[i] && <div key={id}><dt>Photo {i + 1}</dt><dd>{filename(id) || 'File name unavailable'}</dd></div>)}
      {data.final_message && <div><dt>Closing message</dt><dd>{data.final_message}</dd></div>}
      {data.instagram && <div><dt>Instagram replies</dt><dd>@{data.instagram}</dd></div>}
      {record.template_key === 'melody-secret' && (data.use_existing_songs ?? !music.length)
        ? <div><dt>Music</dt><dd>Built-in songs</dd></div>
        : music.map((id, i) => id && <div key={id}><dt>Song {i + 1}</dt><dd>{filename(id) || 'File name unavailable'}</dd></div>)}
    </dl>
  </section>;
}
