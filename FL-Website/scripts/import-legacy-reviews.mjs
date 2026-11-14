// Generates an operator-reviewable SQL artifact. This script never connects to a database.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const products = new Set(['xxx1', 'xxx2', 'xxx3', 'xxx4', 'xxx5']);
const fields = ['id', 'productId', 'isFeatured', 'user', 'isVerified', 'rating', 'date', 'text', 'helpfulVotes', 'avatarFallback'];
const nonempty = (value, maximum) => typeof value === 'string' && value === value.trim() && value.length > 0 && value.length <= maximum && !value.includes('\0');

export function validateLegacyReviewSnapshot(snapshot) {
  if (!snapshot || snapshot.source !== 'foreverlink-legacy-website') throw new Error('Invalid legacy review source.');
  if (!nonempty(snapshot.attestation, 2000)) throw new Error('An owner purchase attestation is required.');
  if (!Array.isArray(snapshot.reviews) || !snapshot.reviews.length || snapshot.reviews.length > 100) throw new Error('Invalid legacy review collection.');
  const ids = new Set();
  for (const review of snapshot.reviews) {
    if (!review || Array.isArray(review) || typeof review !== 'object' || Object.keys(review).length !== fields.length || Object.keys(review).some(key => !fields.includes(key))) throw new Error('Unexpected or missing legacy review fields.');
    if (!nonempty(review.id, 80) || !/^rev_[0-9]+$/.test(review.id)) throw new Error('Invalid original review ID.');
    if (ids.has(review.id)) throw new Error(`Duplicate original review ID: ${review.id}.`);
    ids.add(review.id);
    if (!products.has(review.productId)) throw new Error('Unknown original review product.');
    if (!nonempty(review.user, 200) || !nonempty(review.text, 3000) || review.text.length < 10 || !nonempty(review.avatarFallback, 40)) throw new Error('Invalid original review attribution, text or avatar metadata.');
    if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5) throw new Error('Invalid original review rating.');
    if (typeof review.isVerified !== 'boolean' || typeof review.isFeatured !== 'boolean') throw new Error('Invalid original review flags.');
    if (!Number.isSafeInteger(review.helpfulVotes) || review.helpfulVotes < 0 || review.helpfulVotes > 2147483647) throw new Error('Invalid historical Helpful count.');
    if (typeof review.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(review.date)) throw new Error('Invalid original review date.');
    const date = new Date(`${review.date}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== review.date) throw new Error('Invalid original review date.');
  }
  return snapshot;
}

export function legacyReviewImportSql(snapshot) {
  validateLegacyReviewSnapshot(snapshot);
  const literal = value => `'${value.replaceAll("'", "''")}'`;
  return `begin;\nset local standard_conforming_strings = on;\nselect foreverlink_private.import_legacy_reviews(${literal(snapshot.source)}, ${literal(JSON.stringify(snapshot.reviews))}::jsonb, ${literal(snapshot.attestation)});\ncommit;\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === '--help') {
      process.stdout.write('Generate SQL for the owner-confirmed legacy reviews; never connects to a database.\nUsage: node scripts/import-legacy-reviews.mjs [--out /tmp/legacy-reviews.sql]\n');
    } else {
      if (args.length && (args.length !== 2 || args[0] !== '--out' || args[1].startsWith('-'))) throw new Error('Unknown option. Use --help for SQL generation options.');
      const snapshot = JSON.parse(await readFile(new URL('../data/legacy-reviews.json', import.meta.url), 'utf8'));
      const sql = legacyReviewImportSql(snapshot);
      if (args.length) await writeFile(args[1], sql, { flag: 'wx' });
      else process.stdout.write(sql);
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : 'Legacy review SQL could not be generated.'}\n`);
    process.exitCode = 1;
  }
}
