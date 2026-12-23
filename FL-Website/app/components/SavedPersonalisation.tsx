import type { PersonalizationRecord } from '../lib/backend';
import { isStoryGift, hasGiftEditor, valentineMilestones } from '../lib/personalization';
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
  const miles = record.template_key === 'miles-apart';
  let photo = 0;
  const photos = miles ? (data.album || []).map(s => s === 'upload' ? data.photos?.[photo++] || '' : 'art:' + s) : data.photos || [];
  const promises = data.promises || [];
  return <section className={styles.sheet} aria-label="Saved personalisation">
    <header>
      <RecordStatus tone="ready">Locked</RecordStatus>
      {locked_at && <time dateTime={locked_at}>{writtenDate(locked_at)}</time>}
    </header>
    <dl>
      {data.recipient && <div><dt>For</dt><dd>{data.recipient}</dd></div>}
      {data.sender && <div><dt>From</dt><dd>{data.sender}</dd></div>}
      {isStoryGift(record.template_key) && <>
        {data.invite_title && <>
          {data.dates?.map((label, i) => label && <div key={i}><dt>Chapter {i + 1}</dt><dd>{label}</dd></div>)}
          <div><dt>Closing line</dt><dd>{data.ending}</dd></div>
          <div><dt>{data.invite_title}</dt><dd>{[data.invite_when, data.invite_where].filter(Boolean).join(' · ')}</dd><dd>{data.invite_note}</dd></div>
        </>}
        {data.occasions && <>
          <div><dt>Opening note</dt><dd>{data.intro}</dd></div>
          {data.occasions.map((occasion, i) => <div key={i}><dt>Open when {occasion}</dt>
            {data.dates?.[i] && <dd>{writtenDate(data.dates[i])}</dd>}<dd>{data.letters?.[i]}</dd>
            {data.postscripts?.[i] && <dd>P.S. {data.postscripts[i]}</dd>}</div>)}
        </>}
        {data.beginning && <div><dt>{data.opening}</dt><dd>{data.date}</dd><dd>{data.beginning}</dd></div>}
        {data.reasons?.map((reason, i) => <div key={i}><dt>Petal {i + 1}</dt><dd>{reason}</dd></div>)}
        {data.invitation && <div><dt>{data.closing}</dt><dd>{data.invitation}</dd><dt>Bookmark</dt><dd>{data.inscription}</dd></div>}
        {data.apology && <div><dt>Your apology</dt><dd>{data.apology}</dd></div>}
        {data.responses?.map((response, i) => response && <div key={i}><dt>Mood response {i + 1}</dt><dd>{response}</dd></div>)}
        {data.answers?.map((answer, i) => answer && <div key={i}><dt>Answer {i + 1}</dt><dd>{answer}</dd></div>)}
        {data.age && <div><dt>Age</dt><dd>{data.age}</dd></div>}
        {data.pose_photos?.map((slot, i) => slot && <div key={'pose-'+i}><dt>Camera pose {i+1}</dt>
          <dd>{slot === '0' ? 'Original illustration' : slot.startsWith('art:')
            ? ['Cake fight', 'Slow dance', 'Cheek kiss', 'Stargazing'][Number(slot.slice(4))] : 'Photo ' + slot}</dd></div>)}
        {data.year && <div><dt>{data.year} · {data.days} days together</dt><dd>{data.intro}</dd><dd>{data.day_note}</dd></div>}
        {data.stat_labels?.map((label, i) => <div key={i}><dt>{data.stat_values?.[i]} {label}</dt><dd>{data.stat_notes?.[i]}</dd></div>)}
        {data.track && <div><dt>{data.track} · {data.plays} plays</dt><dd>{data.artist}</dd></div>}
        {data.questions?.map((q, i) => <div key={i}><dt>{i + 1}. {q.question}</dt>
          {q.choices.map((choice, j) => <dd key={j}>{String.fromCharCode(65+j)}. {choice}{q.answer === String.fromCharCode(65+j) && ' ✓'}</dd>)}
          <dd>{q.reaction}</dd><dd>Dare · {q.dare}</dd></div>)}
        {data.plan_titles?.map((plan, i) => <div key={i}><dt>{plan}</dt><dd>{data.plan_details?.[i]}</dd></div>)}
        {data.ticket_title && <div><dt>{data.ticket_title}</dt><dd>{data.ticket_note}</dd></div>}
        {[data.sign, data.goodbye, data.ps, data.caption, !data.invitation && data.closing, data.postscript, data.closing_note].some(Boolean) &&
          <div><dt>Closing words</dt>{[data.sign, data.goodbye, data.ps, data.caption, !data.invitation && data.closing, data.postscript, data.closing_note]
            .map((line, i) => line && <dd key={i}>{line}</dd>)}</div>}
        {data.opening_note && <div><dt>Opening note</dt><dd>{data.opening_note}</dd></div>}
        {photos.map((id, i) => {
          const index = i - (record.template_key === 'birthday-book' ? 2 : 0);
          return <div key={id}><dt>{index < 0 ? 'Cover photo ' + (i + 1) : 'Photo ' + (index + 1)}</dt>
            {index >= 0 && <dd>{[data.months?.[index], data.captions?.[index]].filter(Boolean).join(' · ')}</dd>}<dd className={styles.file}>{filename(id)}</dd></div>;
        })}
        {data.notes?.map((note, i) => note && <div key={i}><dt>{data.apology ? 'Mood note' : record.template_key === 'birthday-airmail' ? 'Balloon' : 'Envelope'} {i + 1}</dt><dd>{note}</dd></div>)}
        {!music.length && !['make-some-wishes', 'birthday-airmail', 'birthday-picnic'].includes(record.template_key) && <div><dt>Music</dt><dd>Original music</dd></div>}
      </>}
      {miles && <>
        <div><dt>{data.heading}</dt><dd>{data.days_until} days until we meet · {data.days_together} days of loving you</dd></div>
        <div><dt>Attachment</dt><dd>{data.attachment ? filename(data.attachment) : 'Gift ticket'}</dd></div>
        {!music.length && <div><dt>Music</dt><dd>Original piano</dd></div>}
      </>}
      {(miles || record.template_key === 'our-evening') && <>
        {data.messages?.map((line, i) => <div key={i}><dt>Message {i + 1} · {data.times?.[i]}</dt><dd>{line}</dd></div>)}
        {photos.map((id, i) => <div key={i}>
          <dt>Photo {i + 1} · {data.captions?.[i]}</dt><dd>{data.notes?.[i]}</dd>
          <dd className={styles.file}>{id.startsWith('art:') ? 'Gift illustration' : filename(id) || 'File name unavailable'}</dd>
        </div>)}
      </>}
      {data.message && <div><dt>Your message</dt><dd>{data.message}</dd></div>}
      {data.story && <div><dt>Your story</dt><dd>{data.story}</dd></div>}
      {!isStoryGift(record.template_key) && data.dates?.some(Boolean) && <div><dt>Special dates</dt><dd>{data.dates.filter(Boolean).map(writtenDate).join(' · ')}</dd></div>}
      {valentineMilestones.map(({ date, note, label }) => (data[date] || data[note]) && <div key={date}>
        <dt>{label}</dt>
        {data[date] && <dd>{writtenDate(data[date])}</dd>}
        {data[note] && <dd>{data[note]}</dd>}
      </div>)}
      {data.promise && <div><dt>{data.apology ? 'Your promise' : 'Scratch card message'}</dt><dd>{data.promise}</dd></div>}
      {wishlist.length > 0 && <div><dt>Bucket list</dt>{wishlist.map((item, i) => <dd key={i}>{item}</dd>)}</div>}
      {promises.map((words, i) => words && <div key={i}>
        <dt>Promise {i + 1}</dt><dd>{words}</dd>
        {!hasGiftEditor(record.template_key) && photos[i] && <dd className={styles.file}>Photo {i + 1} · {filename(photos[i]) || 'File name unavailable'}</dd>}
      </div>)}
      {!hasGiftEditor(record.template_key) && photos.map((id, i) => id && !promises[i] && <div key={id}><dt>Photo {i + 1}</dt><dd>{filename(id) || 'File name unavailable'}</dd></div>)}
      {data.final_message && <div><dt>{miles ? 'Last chat message' : 'Closing message'}</dt><dd>{data.final_message}</dd></div>}
      {data.instagram && <div><dt>Instagram replies</dt><dd>@{data.instagram}</dd></div>}
      {record.template_key === 'melody-secret' && (data.use_existing_songs ?? !music.length)
        ? <div><dt>Music</dt><dd>Built-in songs</dd></div>
        : music.map((id, i) => id && <div key={id}><dt>{record.template_key === 'birthday-picnic' ? 'Voice note' : 'Song ' + (i + 1)}</dt><dd>{filename(id) || 'File name unavailable'}</dd></div>)}
    </dl>
  </section>;
}
