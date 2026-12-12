import { GenealogyProfile } from '@/components/GenealogyProfile';
export default async function PersonPage({
  params,
}: {
  params: Promise<{ treeId: string; handle: string }>;
}) {
  const { treeId, handle } = await params;
  return (
    <GenealogyProfile key={`${treeId}-${handle}`} treeId={treeId} handle={handle} kind="people" />
  );
}
