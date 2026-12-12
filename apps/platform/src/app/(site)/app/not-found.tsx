import Link from 'next/link';

export default function ProductNotFound() {
  return (
    <main className="workspace">
      <h1 className="workspace__title">That workspace is not available.</h1>
      <p className="workspace__lede">
        It may have been removed, or you may not have permission to open it.
      </p>
      <Link href="/app/trees">Return to your trees</Link>
    </main>
  );
}
