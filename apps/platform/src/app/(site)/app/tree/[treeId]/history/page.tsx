import type { Metadata } from 'next';
import { HistoryWorkspace } from '@/components/HistoryWorkspace';
export const metadata: Metadata = { title: 'Change history - Family archive' };
export default async function HistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ treeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { treeId } = await params;
  const search = await searchParams;
  const value = (key: string) =>
    typeof search[key] === 'string' ? (search[key] as string) : undefined;
  const props = {
    treeId,
    revision: value('revision'),
    objectClass: value('class'),
    handle: value('handle'),
    page: value('page') || '1',
  };
  return <HistoryWorkspace key={JSON.stringify(props)} {...props} />;
}
