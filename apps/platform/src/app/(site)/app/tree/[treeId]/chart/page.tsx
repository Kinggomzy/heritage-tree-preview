import { FamilyTreeExplorer } from '@/components/FamilyTreeExplorer';
export const metadata = { title: 'Family chart — Family archive' };
export default async function ChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ treeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { treeId } = await params;
  const query = await searchParams;
  const person = typeof query.person === 'string' && query.person.length <= 128 ? query.person : '';
  return <FamilyTreeExplorer key={treeId} treeId={treeId} initialPerson={person} />;
}
