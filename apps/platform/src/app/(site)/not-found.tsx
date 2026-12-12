import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="workspace">
      <h1 className="workspace__title">This page is not in the archive.</h1>
      <p>Check the address, or return to a familiar place.</p>
      <p>
        <Link href="/">Open the home page</Link>
        {' · '}
        <Link href="/app/workspaces">Open your family workspaces</Link>
      </p>
    </main>
  );
}
