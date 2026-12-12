import { EvidenceProfile } from '@/components/EvidenceProfile';
import { notFound } from 'next/navigation';
export default async function EvidencePage({
  params,
}: {
  params: Promise<{ treeId: string; type: string; handle: string }>;
}) {
  const { treeId, type, handle } = await params;
  if (!['event', 'place', 'source', 'citation'].includes(type)) notFound();
  return (
    <EvidenceProfile
      key={`${treeId}-${type}-${handle}`}
      treeId={treeId}
      type={type}
      handle={handle}
    />
  );
}
