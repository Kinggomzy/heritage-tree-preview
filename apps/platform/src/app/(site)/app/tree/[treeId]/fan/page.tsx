import { FanChartExplorer } from '@/components/FanChartExplorer';
export const metadata = { title: 'Fan chart — Family archive' };
export default async function FanPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  return <FanChartExplorer key={treeId} treeId={treeId} />;
}
