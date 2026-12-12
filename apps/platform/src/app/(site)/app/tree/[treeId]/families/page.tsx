import { FamilyCollection } from '@/components/FamilyCollection';

export default async function FamiliesPage({
  params,
  searchParams,
}: {
  params: Promise<{ treeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { treeId } = await params;
  const query = await searchParams;
  const person = typeof query.person === 'string' && query.person.length <= 128 ? query.person : '';
  const connection =
    typeof query.connection === 'string' && ['parent', 'spouse', 'child'].includes(query.connection)
      ? (query.connection as 'parent' | 'spouse' | 'child')
      : undefined;
  return (
    <FamilyCollection
      key={`${treeId}-${person}-${connection || ''}`}
      treeId={treeId}
      connectionPerson={person}
      connection={connection}
    />
  );
}
