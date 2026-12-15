// Run: node --import ./scripts/seed-loader.mjs --test scripts/qa/public-trees.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLACEHOLDER_NAME, publicView, topSurnames } from '../../src/lib/public-trees/redact.ts';

const p = (handle, extra = {}) => ({
  handle,
  gender: 1,
  primary_name: { first_name: handle, surname_list: [{ surname: 'Rao' }] },
  born: 19500315,
  ...extra,
});
const people = [
  p('gran', { died: 20100607 }),
  p('dad'),
  p('mum', { died: 0 }),
  p('kid', { born: 20100101 }),
  p('secret', { died: 19990101, private: true }),
  p('quiet', { died: 19990101 }),
];
const families = [
  { father_handle: 'gran', child_ref_list: [{ ref: 'dad' }], married: 19400505 },
  {
    father_handle: 'dad',
    mother_handle: 'mum',
    child_ref_list: [{ ref: 'kid' }, { ref: 'secret' }],
  },
];

test('the dead are named, the living and unknown are private members', () => {
  const { people: out } = publicView(people, families);
  const by = Object.fromEntries(out.map((x) => [x.handle, x]));
  assert.equal(by.gran.primary_name.first_name, 'gran');
  assert.equal(by.mum.primary_name.first_name, 'mum'); // death year unknown but they have died
  assert.equal(by.dad.primary_name.first_name, PLACEHOLDER_NAME);
  assert.equal(by.kid.primary_name.first_name, PLACEHOLDER_NAME);
});

test('private records never appear, even when the owner chose public', () => {
  const { people: out, families: fams } = publicView(
    people,
    families,
    new Map([['secret', 'public']]),
  );
  assert.ok(!out.some((x) => x.handle === 'secret'));
  assert.ok(!JSON.stringify(fams).includes('secret'));
});

test('placeholders carry no name, gender or dates', () => {
  const { people: out } = publicView(people, families);
  const dad = out.find((x) => x.handle === 'dad');
  assert.deepEqual(Object.keys(dad).sort(), ['gender', 'handle', 'placeholder', 'primary_name']);
  assert.equal(dad.gender, 2);
  assert.ok(!JSON.stringify(dad).includes('Rao'));
});

test('public people show years only', () => {
  const { people: out, families: fams } = publicView(people, families);
  const gran = out.find((x) => x.handle === 'gran');
  assert.equal(Math.floor(gran.born / 10000), 1950);
  assert.equal(gran.born % 10000, 101);
  assert.equal(Math.floor(fams[0].married / 10000), 1940);
});

test('a chosen level overrides the default in both directions', () => {
  const chosen = new Map([
    ['gran', 'hidden'],
    ['dad', 'public'],
    ['quiet', 'placeholder'],
  ]);
  const { people: out } = publicView(people, families, chosen);
  const by = Object.fromEntries(out.map((x) => [x.handle, x]));
  assert.equal(by.gran, undefined);
  assert.equal(by.dad.primary_name.first_name, 'dad');
  assert.equal(by.quiet.primary_name.first_name, PLACEHOLDER_NAME);
});

test('families lose hidden members and thin families disappear', () => {
  const { families: fams } = publicView(people, families, new Map([['gran', 'hidden']]));
  assert.ok(!fams.some((f) => f.father_handle === 'gran'));
  assert.equal(fams.length, 1);
  assert.deepEqual(fams[0].child_ref_list, [{ ref: 'kid' }]);
});

test('counts and surnames ignore private members', () => {
  const view = publicView(people, families);
  assert.equal(view.named, 3); // gran, mum, quiet
  assert.deepEqual(topSurnames(view.people), ['Rao']);
  assert.deepEqual(topSurnames([{ handle: 'x', placeholder: true }]), []);
});
