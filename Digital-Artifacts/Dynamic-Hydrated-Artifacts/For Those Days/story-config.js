// A print always travels with its occasion, message, P.S. and opening date.
const prints = ['window', 'sea', 'pond', 'fuji', 'lotus'];

function text(value, max, optional = false) {
  if (optional && value === undefined) return '';
  if (typeof value !== 'string' || [...value].length > max || (!optional && !value.trim()))
    throw new Error('Invalid letter text');
  return value.trim();
}

function slots(values, max, optional = false) {
  if (optional && values === undefined) return prints.map(() => '');
  if (!Array.isArray(values) || values.length !== prints.length)
    throw new Error('Expected five letter slots');
  return values.map(value => text(value, max, optional));
}

function openingDate(value) {
  if (!value) return '';
  const day = new Date(value + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000') ||
      !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== value)
    throw new Error('Invalid letter date');
  return value;
}

export function storyConfig(p) {
  const occasions = slots(p.occasions, 46);
  const bodies = slots(p.letters, 2400);
  const postscripts = slots(p.postscripts, 130, true);
  const dates = slots(p.dates, 10, true);
  return {
    to: text(p.recipient, 24),
    from: text(p.sender, 24),
    opening: text(p.intro, 200),
    sign: text(p.sign, 40, true) || 'With love,',
    letters: prints.map((art, i) => ({
      art, when: occasions[i], date: openingDate(dates[i]), body: bodies[i], ps: postscripts[i],
    })),
    closing: text(p.message, 1600),
  };
}
