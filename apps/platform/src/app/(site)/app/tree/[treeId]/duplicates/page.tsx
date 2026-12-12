'use client';
import { useParams } from 'next/navigation';
import { DuplicateReviewWorkspace } from '@/components/DuplicateReviewWorkspace';
export default function DuplicatesPage() {
  const { treeId } = useParams<{ treeId: string }>();
  return <DuplicateReviewWorkspace key={treeId} treeId={treeId} />;
}
