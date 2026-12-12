import { PersonProfile } from '@/components/PersonProfile';
export const metadata = { title: 'Profile — Family archive' };
export default async function PersonPage({
  params,
}: {
  params: Promise<{ treeId: string; handle: string }>;
}) {
  const { treeId, handle } = await params;
  return <PersonProfile key={`${treeId}-${handle}`} treeId={treeId} handle={handle} />;
}
