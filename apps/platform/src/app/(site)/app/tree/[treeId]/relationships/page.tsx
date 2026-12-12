import { RelationshipExplorer } from '@/components/RelationshipExplorer';
export const metadata = { title: 'Relationships — Family archive' };
export default async function RelationshipPage({
  params,
}: {
  params: Promise<{ treeId: string }>;
}) {
  const { treeId } = await params;
  return <RelationshipExplorer key={treeId} treeId={treeId} />;
}
