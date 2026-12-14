import { FamilyTable } from '@/components/FamilyTable';
export const metadata = { title: 'Family table — Family archive' };
export default async function ListPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  return <FamilyTable key={treeId} treeId={treeId} />;
}
