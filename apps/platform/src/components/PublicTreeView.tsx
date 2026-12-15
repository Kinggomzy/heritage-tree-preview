'use client';

import { useState } from 'react';
import { FamilyTreeCanvas } from '@/components/FamilyTreeCanvas';
import { bestStart } from '@/components/useFamilyData';
import type { KinFamily, KinPerson } from '@/lib/kinship';

export function PublicTreeView({
  people,
  families,
}: {
  people: KinPerson[];
  families: KinFamily[];
}) {
  const [focus, setFocus] = useState(() =>
    bestStart(people, families, (person) => !(person as { placeholder?: boolean }).placeholder),
  );
  return <FamilyTreeCanvas people={people} families={families} focus={focus} onFocus={setFocus} />;
}
