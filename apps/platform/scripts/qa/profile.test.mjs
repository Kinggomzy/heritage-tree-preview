// Run: node --import ./scripts/seed-loader.mjs --test scripts/qa/profile.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FIELD,
  FIELDS,
  applyChoice,
  choicesFor,
  isOffered,
} from '../../src/lib/profile/catalogue.ts';
import { canSee, parseProfile, visibleEntries } from '../../src/lib/profile/visibility.ts';

test('keys are unique and every dependency is listed first', () => {
  assert.equal(FIELD.size, FIELDS.length);
  for (const field of FIELDS)
    for (const parent of [field.by?.parent, field.when?.key].filter(Boolean)) {
      const at = FIELDS.findIndex((item) => item.key === parent);
      assert.ok(at >= 0 && at < FIELDS.indexOf(field), `${field.key} follows ${parent}`);
    }
});

test('choices follow the hierarchy', () => {
  const values = { religion: 'Hinduism', veda: 'Samaveda' };
  const shakha = FIELD.get('shakha');
  assert.deepEqual(choicesFor(shakha, values), ['Kauthuma', 'Ranayaniya', 'Jaiminiya']);
  assert.equal(isOffered(FIELD.get('veda'), values), true);
  assert.equal(isOffered(FIELD.get('veda'), { religion: 'Islam' }), false);
  assert.ok(choicesFor(FIELD.get('school'), { denomination: 'Sunni' }).includes('Hanafi'));
  const moved = applyChoice({ ...values, shakha: 'Kauthuma' }, 'veda', 'Rigveda');
  assert.equal(moved.shakha, '');
  const kept = applyChoice({ ...values, shakha: 'Our own shakha' }, 'veda', 'Rigveda');
  assert.equal(kept.shakha, 'Our own shakha');
});

test('privacy is decided by the viewer', () => {
  const stranger = { isSelf: false, isClose: false, isEditor: false, claimed: true };
  assert.equal(canSee('tree', stranger), true);
  assert.equal(canSee('family', stranger), false);
  assert.equal(canSee('family', { ...stranger, isClose: true }), true);
  assert.equal(canSee('me', { ...stranger, isClose: true, isEditor: true }), false);
  assert.equal(canSee('me', { ...stranger, isEditor: true, claimed: false }), true);
  const entries = [
    { key: 'gotra', value: 'Vatsa' },
    { key: 'hometown', value: 'Pune' },
    { key: 'custom', label: 'Secret', value: 'x', level: 'me' },
  ];
  const keys = (privacy) => visibleEntries(entries, privacy, stranger).map((entry) => entry.key);
  assert.deepEqual(keys({}), ['hometown']);
  assert.deepEqual(keys({ lineage: 'tree' }), ['gotra', 'hometown']);
});

test('refuses malformed profiles', () => {
  assert.equal(parseProfile({ entries: [{ key: 'nonsense', value: 'x' }] }), null);
  assert.equal(parseProfile({ entries: [{ key: 'custom', value: 'x' }] }), null);
  assert.equal(parseProfile({ entries: [], privacy: { faith: 'everyone' } }), null);
  assert.deepEqual(parseProfile({ entries: [{ key: 'gotra', value: '  Atri  ' }] }).entries, [
    { key: 'gotra', value: 'Atri' },
  ]);
});
