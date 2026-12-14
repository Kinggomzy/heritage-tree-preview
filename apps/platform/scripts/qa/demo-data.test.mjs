// The preview's generated families: size, linking and complete profiles.
// Usage: node --import ./scripts/seed-loader.mjs --test scripts/qa/demo-data.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { TREES, profileEntries, profileEvents, profilePhotos } from '../static-demo/generate.ts';
import { picture } from '../static-demo/pictures.ts';
import { FIELDS, isOffered } from '../../src/lib/profile/catalogue.ts';
import { parseProfile } from '../../src/lib/profile/visibility.ts';
import { buildGraph, findRelatives } from '../../src/lib/kinship.ts';

test('there are tens of trees with hundreds of people each', () => {
  assert.ok(TREES.length >= 20);
  for (const tree of TREES)
    assert.ok(tree.people.length >= 200, `${tree.name} ${tree.people.length}`);
});

test('every tree is one connected family', () => {
  for (const tree of TREES) {
    const graph = buildGraph(tree.people, tree.families);
    const seen = new Set([tree.people[0].handle]);
    for (const handle of seen) {
      for (const parent of graph.parents.get(handle) ?? []) seen.add(parent.handle);
      for (const next of graph.children.get(handle) ?? []) seen.add(next);
      for (const next of graph.partners.get(handle) ?? []) seen.add(next);
    }
    assert.equal(seen.size, tree.people.length, tree.tradition.id);
  }
});

test('nobody has two sets of parents or is born before a parent is grown', () => {
  for (const tree of TREES) {
    const children = tree.families.flatMap((family) =>
      family.child_ref_list.map((item) => item.ref),
    );
    assert.equal(new Set(children).size, children.length, tree.tradition.id);
    for (const family of tree.families)
      for (const { ref } of family.child_ref_list)
        for (const parent of [family.father_handle, family.mother_handle])
          assert.ok(
            tree.byHandle.get(ref).born - tree.byHandle.get(parent).born >= 15,
            `${ref} ${parent}`,
          );
  }
});

test('every profile fills every field its religion offers', () => {
  for (const tree of TREES)
    for (const member of tree.people) {
      const entries = profileEntries(member);
      const values = Object.fromEntries(entries.map((entry) => [entry.key, entry.value]));
      const missing = FIELDS.filter(
        (field) =>
          // Marriage details are kept per marriage, and unmarried people have no second gotra.
          !field.perMarriage &&
          field.key !== 'gotraMarried' &&
          isOffered(field, values) &&
          !values[field.key]?.trim(),
      );
      assert.deepEqual(
        missing.map((field) => field.key),
        [],
        member.handle,
      );
      assert.ok(values.religion && parseProfile({ entries, privacy: {} }), member.handle);
      assert.ok(profileEvents(member).length >= 2, member.handle);
      assert.ok(profilePhotos(member).length >= 4, member.handle);
    }
});

test('people are heavily related and pictures draw', () => {
  const [tree] = TREES;
  const graph = buildGraph(tree.people, tree.families);
  const sample = tree.people.filter((member) => member.generation === 3).slice(0, 10);
  for (const member of sample) assert.ok(findRelatives(graph, member.handle).length > 30);
  assert.match(picture(`${sample[0].handle}-1`), /^data:image\/svg\+xml,/);
});
