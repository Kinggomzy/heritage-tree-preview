import { LineageDirectory } from '@/components/LineageDirectory';
export const metadata = { title: 'Lineage directory — Family archive' };
export default async function CommunityPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  return <LineageDirectory key={treeId} treeId={treeId} />;
}
