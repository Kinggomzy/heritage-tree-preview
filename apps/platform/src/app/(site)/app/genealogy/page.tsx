export default function GenealogyPage() {
  return (
    <main>
      <h1>Genealogy workspace</h1>
      <p>
        People, families, relationships, notes, attributes, privacy, and media are managed through
        the connected Gramps tree.
      </p>
      <nav aria-label="Genealogy tools">
        <ul>
          <li>
            <Link href="/app/trees">Choose a tree to manage people and families</Link>
          </li>
          <li>
            <Link href="/app/trees">Choose a tree to open interactive views</Link>
          </li>
          <li>
            <Link href="/app/trees">
              Choose a tree to work with events, places, sources, and citations
            </Link>
          </li>
          <li>
            <Link href="/app/trees">Choose a tree to manage media</Link>
          </li>
        </ul>
      </nav>
      <p>
        Opening a workspace always stays inside the product shell; the server-side broker authorizes
        tree operations before it exchanges any Gramps credentials.
      </p>
    </main>
  );
}
import Link from 'next/link';
