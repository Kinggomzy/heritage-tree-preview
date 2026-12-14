import { ShradhCalendar } from '@/components/ShradhCalendar';
export const metadata = { title: 'Shradh calendar — Family archive' };
export default async function ShradhPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  return <ShradhCalendar key={treeId} treeId={treeId} />;
}
