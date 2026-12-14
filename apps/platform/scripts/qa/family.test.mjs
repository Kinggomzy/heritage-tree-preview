import assert from 'node:assert/strict';
import test from 'node:test';
import { LANGUAGES, kinTerm } from '../../src/lib/kin-terms.ts';
import { buildGraph, findRelatives } from '../../src/lib/kinship.ts';
import { likelyFinder, planMerge, scopeHandles } from '../../src/lib/merge/plan.ts';

const person = (handle, gender, born) => ({
  handle,
  gender,
  born,
  primary_name: { first_name: handle, surname_list: [{ surname: 'Rao' }] },
});
const family = (handle, father_handle, mother_handle, ...children) => ({
  handle,
  father_handle,
  mother_handle,
  child_ref_list: children.map((ref) => ({ ref })),
});
const people = [
  person('me', 0, 19950101),
  person('father', 1, 19650101),
  person('mother', 0, 19670101),
  person('tau', 1, 19600101),
  person('chacha', 1, 19700101),
  person('grandfather', 1, 19300101),
  person('husband', 1, 19930101),
  person('saas', 0, 19660101),
  person('dadisaas', 0, 19400101),
  person('sasur', 1, 19620101),
];
const families = [
  family('f1', 'father', 'mother', 'me'),
  family('f2', 'grandfather', undefined, 'tau', 'father', 'chacha'),
  family('f3', 'husband', 'me'),
  family('f4', 'sasur', 'saas', 'husband'),
  family('f5', undefined, 'dadisaas', 'sasur'),
];

test('relatives are named as families call them', () => {
  const relatives = new Map(
    findRelatives(buildGraph(people, families), 'me').map((item) => [item.handle, item.steps]),
  );
  const hindi = (handle) => kinTerm('hi', relatives.get(handle))?.match(/\((.*)\)/)[1];
  assert.equal(hindi('tau'), 'Tau');
  assert.equal(hindi('chacha'), 'Chacha');
  assert.equal(hindi('saas'), 'Saas');
  assert.equal(hindi('sasur'), 'Sasur');
  assert.equal(hindi('dadisaas'), 'Dadi Saas');
  assert.equal(hindi('grandfather'), 'Dada');
  for (const [code] of LANGUAGES.slice(1))
    for (const [handle, steps] of relatives)
      assert.ok(kinTerm(code, steps), `${code} has no term for ${handle}`);
  assert.equal(kinTerm('en', ['F']), null);
});

test('a merge copies the chosen branch and joins matched people once', () => {
  const scope = { kind: 'ancestors', person: 'me', depth: 2, includePrivate: false };
  const included = scopeHandles(people, families, scope);
  assert.ok(included.has('grandfather') && !included.has('husband'));
  let next = 0;
  const plan = planMerge(
    { people, families, events: new Map(), places: new Map() },
    { people: [person('theirFather', 1, 19650101)], families: [] },
    included,
    [{ source: 'father', target: 'theirFather' }],
    false,
    () => `new${++next}`,
  );
  assert.equal(plan.counts.linked, 1);
  assert.equal(plan.counts.people, included.size - 1);
  assert.equal(plan.personUpdates[0].handle, 'theirFather');
  const classes = plan.objects.map((item) => item._class);
  assert.ok(classes.lastIndexOf('Person') < classes.indexOf('Family'));
});

test('merge suggestions share a name and come nearest birth year first', () => {
  const find = likelyFinder([
    { name: 'Asha Rao', year: 1950 },
    { name: 'Asha Rao', year: 1990 },
    { name: 'Ravi Rao', year: 1951 },
    { name: 'Meera Shah', year: 1950 },
  ]);
  assert.deepEqual(
    find({ name: 'Asha Rao', year: 1988 }).map((item) => `${item.name} ${item.year}`),
    ['Asha Rao 1990', 'Asha Rao 1950', 'Ravi Rao 1951'],
  );
  assert.equal(find({ name: 'Asha Rao', year: 1988 }, 1).length, 1);
});
