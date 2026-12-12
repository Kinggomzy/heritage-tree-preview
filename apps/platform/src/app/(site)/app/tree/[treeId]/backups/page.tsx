import { BackupWorkspace } from '@/components/BackupWorkspace';
export const metadata = { title: 'Backups — Family archive' };
export default async function BackupsPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  return <BackupWorkspace key={treeId} treeId={treeId} />;
}
