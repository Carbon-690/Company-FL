import { nightSkyLimits } from '../lib/personalization';

export function SpecialDatesFields({ dates, onChange, disabled, locked, className, labelClass, buttonClass }: {
  dates: string[]; onChange: (dates: string[]) => void; disabled: boolean; locked: boolean;
  className?: string; labelClass?: string; buttonClass?: string;
}) {
  return <>
    <div className={className}>
      {dates.map((date, index) => <div key={index}>
        <label className={labelClass}>Special date {index + 1}
          <input type="date" min="0001-01-01" max="9999-12-31" value={date} disabled={disabled}
            onChange={event => onChange(dates.map((item, slot) => slot === index ? event.target.value : item))} />
        </label>
        {!locked && <button className={buttonClass} type="button" disabled={disabled} aria-label={`Remove date ${index + 1}`}
          onClick={() => onChange(dates.filter((_, slot) => slot !== index))}>Remove</button>}
      </div>)}
    </div>
    {locked && dates.length === 0 && <p>No dates added.</p>}
    {!locked && dates.length < nightSkyLimits.dates && <button className={buttonClass} type="button" disabled={disabled}
      onClick={() => onChange([...dates, ''])}>Add date</button>}
  </>;
}
