'use client';

import { useState } from 'react';
import { FamilyTreeCanvas } from '@/components/FamilyTreeCanvas';
import { bestStart } from '@/components/useFamilyData';
import type { KinFamily, KinPerson } from '@/lib/kinship';

type Shown = KinPerson & { placeholder?: boolean };

export function PublicTreeView({
  slug,
  people,
  families,
  start,
}: {
  slug: string;
  people: Shown[];
  families: KinFamily[];
  /** Opens the tree on this person, when they are in it. */
  start?: string;
}) {
  const [focus, setFocus] = useState(() =>
    start && people.some((person) => person.handle === start)
      ? start
      : bestStart(people, families, (person) => !(person as Shown).placeholder),
  );
  const named = new Set(people.filter((person) => !person.placeholder).map((p) => p.handle));
  return (
    <FamilyTreeCanvas
      people={people}
      families={families}
      focus={focus}
      onFocus={setFocus}
      // People shown as private members have no page; everyone shown by name does.
      profileHref={(handle) =>
        named.has(handle)
          ? `/trees/${encodeURIComponent(slug)}/people/${encodeURIComponent(handle)}`
          : undefined
      }
    />
  );
}
