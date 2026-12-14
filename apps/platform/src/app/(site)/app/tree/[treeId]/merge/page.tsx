import { MergeTrees } from '@/components/MergeTrees';
export const metadata = { title: 'Merge trees — Family archive' };
export default async function MergePage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  return <MergeTrees key={treeId} treeId={treeId} />;
}
