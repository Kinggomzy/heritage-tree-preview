// Run: node --test scripts/qa/kinship.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NO_FILTERS,
  buildGraph,
  filterOptions,
  filterRelatives,
  findRelatives,
} from '../../src/lib/kinship.ts';

const F = 0;
const M = 1;
const person = (handle, gender) => ({ handle, gender, primary_name: { first_name: handle } });
const family = (father_handle, mother_handle, ...children) => ({
  father_handle,
  mother_handle,
  child_ref_list: children.map((ref) => ({ ref })),
});
const people = [
  ['pgf', M],
  ['pgm', F],
  ['mgf', M],
  ['mgm', F],
  ['dad', M],
  ['mum', F],
  ['uncleP', M],
  ['auntP', F],
  ['uncleM', M],
  ['auntMwife', F],
  ['me', M],
  ['sis', F],
  ['bro', M],
  ['half', F],
  ['other', F],
  ['cousin', F],
  ['niece', F],
  ['nephew', M],
  ['broWife', F],
  ['wife', F],
  ['wifeDad', M],
  ['son', M],
  ['daughter', F],
  ['grandson', M],
  ['daughterHusband', M],
].map(([handle, gender]) => person(handle, gender));
const families = [
  family('pgf', 'pgm', 'dad', 'uncleP', 'auntP'),
  family('mgf', 'mgm', 'mum', 'uncleM'),
  family('dad', 'mum', 'me', 'sis', 'bro'),
  family('dad', 'other', 'half'),
  family('uncleM', 'auntMwife', 'cousin'),
  family('bro', 'broWife', 'niece'),
  family(undefined, 'sis', 'nephew'),
  family('me', 'wife', 'son', 'daughter'),
  family('wifeDad', undefined, 'wife'),
  family('daughterHusband', 'daughter', 'grandson'),
];
const relatives = findRelatives(buildGraph(people, families), 'me');
const title = (handle) => relatives.find((item) => item.handle === handle)?.title;

test('names the relationships', () => {
  const expected = {
    dad: 'Father',
    mum: 'Mother',
    pgf: 'Paternal grandfather',
    mgm: 'Maternal grandmother',
    uncleM: 'Maternal uncle',
    uncleP: 'Paternal uncle',
    auntP: 'Paternal aunt',
    auntMwife: 'Maternal aunt by marriage',
    sis: 'Sister',
    bro: 'Brother',
    half: 'Paternal half-sister',
    cousin: 'Maternal first cousin',
    niece: 'Paternal niece',
    nephew: 'Maternal nephew',
    broWife: 'Sister-in-law',
    wife: 'Wife',
    wifeDad: 'Father-in-law',
    son: 'Son',
    grandson: 'Maternal grandson',
    daughterHusband: 'Son-in-law',
    other: 'Stepmother',
  };
  for (const [handle, value] of Object.entries(expected))
    assert.equal(title(handle), value, handle);
});

test('describes the route and leaves out the starting person', () => {
  assert.equal(
    relatives.find((item) => item.handle === 'cousin').path,
    'Mother’s brother’s daughter',
  );
  assert.equal(relatives.find((item) => item.handle === 'mgm').path, 'Mother’s mother');
  assert.equal(title('me'), undefined);
});

test('filters narrow the other choices', () => {
  const maternal = { ...NO_FILTERS, side: 'maternal' };
  const names = (filters) =>
    filterRelatives(relatives, filters)
      .map((item) => item.handle)
      .sort();
  assert.deepEqual(names({ ...maternal, group: 'Grandparents' }), ['mgf', 'mgm']);
  assert.deepEqual(names({ ...maternal, group: 'Grandparents', gender: 'female' }), ['mgm']);
  assert.deepEqual(names({ ...NO_FILTERS, term: 'Uncle' }), ['uncleM', 'uncleP']);
  const groups = filterOptions(relatives, { ...NO_FILTERS, generation: '2' }, 'group');
  assert.deepEqual(groups, [{ value: 'Grandparents', count: 4 }]);
});

test('survives a cycle in bad data', () => {
  const loop = [person('a', M), person('b', M)];
  assert.doesNotThrow(() =>
    findRelatives(
      buildGraph(loop, [family('a', undefined, 'b'), family('b', undefined, 'a')]),
      'a',
    ),
  );
});
