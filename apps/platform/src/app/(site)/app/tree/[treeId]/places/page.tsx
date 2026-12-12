import { redirect } from 'next/navigation';
export default async function PlacesAlias({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  redirect(`/app/tree/${encodeURIComponent(treeId)}/records/place`);
}
