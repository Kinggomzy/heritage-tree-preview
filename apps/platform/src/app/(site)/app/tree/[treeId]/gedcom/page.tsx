import { GedcomWorkspace } from '@/components/GedcomWorkspace';
export const metadata = { title: 'Import & export — Family archive' };
export default async function GedcomPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  return <GedcomWorkspace key={treeId} treeId={treeId} />;
}
