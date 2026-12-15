import { PublicListing } from '@/components/PublicListing';
export const metadata = { title: 'Public listing — Family archive' };
export default async function PublicListingPage({
  params,
}: {
  params: Promise<{ treeId: string }>;
}) {
  const { treeId } = await params;
  return <PublicListing key={treeId} treeId={treeId} />;
}
