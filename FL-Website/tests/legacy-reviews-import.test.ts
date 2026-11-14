import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const scriptUrl = new URL('../scripts/import-legacy-reviews.mjs', import.meta.url);
const snapshotUrl = new URL('../data/legacy-reviews.json', import.meta.url);
const snapshot = async () => JSON.parse(await readFile(snapshotUrl, 'utf8'));
const importer = async () => import(scriptUrl.href);

test('the archived snapshot retains all 20 original records and exact source content', async () => {
  const archive = await snapshot();
  assert.equal(archive.source, 'foreverlink-legacy-website');
  assert.equal(archive.reviews.length, 20);
  assert.deepEqual([...new Set(archive.reviews.map((r: { productId: string }) => r.productId))].sort(), ['xxx1', 'xxx2', 'xxx3', 'xxx4', 'xxx5']);
  // Independent digest of JSON.stringify(reviewData) from the original data-reviews.js.
  assert.equal(createHash('sha256').update(JSON.stringify(archive.reviews)).digest('hex'), 'ac877944164519f85be51eb52368aed8c8aa142c6df812f127190c46fab0804d');
});

test('generated import SQL preserves original fields, separate historical counts and operator attestation', async () => {
  const { legacyReviewImportSql } = await importer();
  const archive = await snapshot();
  const sql = legacyReviewImportSql(archive);
  assert.match(sql, /^begin;\nset local standard_conforming_strings = on;\n/);
  assert.match(sql, /\ncommit;\n$/);
  const args = sql.match(/select foreverlink_private\.import_legacy_reviews\('((?:''|[^'])*)', '((?:''|[^'])*)'::jsonb, '((?:''|[^'])*)'\);/s);
  assert.ok(args);
  const unquote = (value: string) => value.replaceAll("''", "'");
  assert.equal(unquote(args[1]), archive.source);
  assert.deepEqual(JSON.parse(unquote(args[2])), archive.reviews);
  assert.equal(unquote(args[3]), archive.attestation);
  assert.equal(archive.reviews.find((r: { id: string }) => r.id === 'rev_012').isVerified, false);
  assert.equal(archive.reviews.find((r: { id: string }) => r.id === 'rev_018').helpfulVotes, 88);
  assert.doesNotMatch(sql, /insert into .*orders|auth\.users|https?:/i);
  assert.equal(legacyReviewImportSql(archive), sql, 'Repeat generation is deterministic; SQL importer handles duplicate source IDs.');
});

test('import validation rejects duplicate identities, unknown products, invalid dates and malformed counts', async () => {
  const { legacyReviewImportSql } = await importer();
  const archive = await snapshot();
  for (const [field, value] of [['productId', 'unknown'], ['date', '2026-02-30'], ['helpfulVotes', -1], ['helpfulVotes', 1.5], ['rating', 6], ['isVerified', 'true'], ['id', ''], ['unexpected', true]]) {
    const invalid = structuredClone(archive);
    invalid.reviews[0][field as string] = value;
    assert.throws(() => legacyReviewImportSql(invalid), /invalid|unknown|unexpected/i, String(field));
  }
  const duplicate = structuredClone(archive);
  duplicate.reviews.push(duplicate.reviews[0]);
  assert.throws(() => legacyReviewImportSql(duplicate), /duplicate/i);
  assert.throws(() => legacyReviewImportSql({ ...archive, attestation: '' }), /attestation/i);
});

test('SQL escaping retains quotes and backslashes inside the JSON argument', async () => {
  const { legacyReviewImportSql } = await importer();
  const archive = await snapshot();
  archive.reviews[0].text = "A real quote '); select pg_sleep(9); -- with \\slashes and 😀";
  const sql = legacyReviewImportSql(archive);
  assert.ok(sql.includes("quote ''); select pg_sleep(9); --"));
  const args = sql.match(/select foreverlink_private\.import_legacy_reviews\('((?:''|[^'])*)', '((?:''|[^'])*)'::jsonb, '((?:''|[^'])*)'\);/s);
  assert.ok(args);
  assert.deepEqual(JSON.parse(args[2].replaceAll("''", "'")), archive.reviews);
});
