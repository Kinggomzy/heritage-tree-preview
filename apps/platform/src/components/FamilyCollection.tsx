'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Pagination, paginate } from '@/components/Pagination';
type Person = {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
};
type Family = {
  handle: string;
  gramps_id?: string;
  father_handle?: string;
  mother_handle?: string;
  child_ref_list?: Array<{ ref?: string }>;
};
function nameOf(person?: Person) {
  return person
    ? [
        person.primary_name?.first_name,
        ...(person.primary_name?.surname_list ?? []).map((item) => item.surname),
      ]
        .filter(Boolean)
        .join(' ') || 'Unnamed person'
    : 'Person unavailable';
}
export function FamilyCollection({
  treeId,
  connectionPerson = '',
  connection,
}: {
  treeId: string;
  connectionPerson?: string;
  connection?: 'parent' | 'spouse' | 'child';
}) {
  const [families, setFamilies] = useState<Family[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Loading families…');
  const [formError, setFormError] = useState('');
  const [page, setPage] = useState(1);
  const firstParentRef = useRef<HTMLSelectElement>(null);
  const router = useRouter();
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const selectedPerson = people.find((person) => person.handle === connectionPerson);
  const connecting = Boolean(connection && selectedPerson);
  const relatedFamilies = !connecting
    ? []
    : families.filter((family) =>
        connection === 'parent'
          ? family.child_ref_list?.some((child) => child.ref === connectionPerson)
          : family.father_handle === connectionPerson || family.mother_handle === connectionPerson,
      );
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const responses = await Promise.all([
        fetch(`/api/trees/${encodeURIComponent(treeId)}/families`, { signal: controller.signal }),
        fetch(`/api/trees/${encodeURIComponent(treeId)}/people?view=compact`, {
          signal: controller.signal,
        }),
      ]);
      const [familyData, peopleData] = await Promise.all(
        responses.map((response) => response.json()),
      );
      if (!responses[0].ok || !responses[1].ok)
        throw new Error(familyData.error ?? peopleData.error ?? 'Unable to load families.');
      if (controller.signal.aborted) return;
      setFamilies(familyData.families ?? []);
      setPeople(peopleData.people ?? []);
      setCanEdit(familyData.capabilities?.edit === true);
      setLoaded(true);
      setStatus('');
    })().catch((reason) => {
      if (!controller.signal.aborted)
        setStatus(reason instanceof Error ? reason.message : 'Unable to load families.');
    });
    return () => controller.abort();
  }, [treeId]);
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const father = String(data.get('father') ?? '');
    const mother = String(data.get('mother') ?? '');
    const child = String(data.get('child') ?? '');
    if (
      (!father && !mother) ||
      (father && father === mother) ||
      (child && (child === father || child === mother))
    ) {
      setFormError('Choose at least one parent. Each selected person must be different.');
      firstParentRef.current?.focus();
      return;
    }
    if (
      connecting &&
      ((connection === 'child' && !child) || (connection === 'spouse' && (!father || !mother)))
    ) {
      setFormError(
        connection === 'child'
          ? 'Choose a child to connect to this family.'
          : 'Choose both people to connect as spouses.',
      );
      firstParentRef.current?.focus();
      return;
    }
    if (
      connecting &&
      (connection === 'parent'
        ? child !== connectionPerson
        : father !== connectionPerson && mother !== connectionPerson)
    ) {
      setFormError(
        `Keep ${nameOf(selectedPerson)} in ${connection === 'parent' ? 'the child position' : 'one of the parent positions'} to connect this family.`,
      );
      firstParentRef.current?.focus();
      return;
    }
    setFormError('');
    setBusy(true);
    setStatus('Creating family…');
    try {
      const response = await fetch(`/api/trees/${encodeURIComponent(treeId)}/families`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(father ? { father_handle: father } : {}),
          ...(mother ? { mother_handle: mother } : {}),
          child_ref_list: child ? [{ ref: child }] : [],
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.family?.handle)
        throw new Error(result.error ?? 'The family could not be created.');
      router.push(`${base}/families/${encodeURIComponent(result.family.handle)}`);
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : 'Unable to create this family.');
      setBusy(false);
    }
  }
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Families</span>
      </nav>
      <h1 className="workspace__title">
        Lives connected.
        <br />
        <em>Families remembered.</em>
      </h1>
      <p className="workspace__lede">
        Bring people together in a family record, then follow the connections as your archive grows.
      </p>
      {loaded && connection && (
        <section
          className="archive-profile archive-tool-section"
          id="family-connection"
          aria-labelledby="family-connection-title"
        >
          <h2 id="family-connection-title">
            {selectedPerson
              ? `Add a ${connection} for ${nameOf(selectedPerson)}`
              : 'Person unavailable'}
          </h2>
          {selectedPerson ? (
            <>
              <p>
                {canEdit
                  ? 'Open an existing family to link someone, or create a new family below. Use people who already have a profile in this tree.'
                  : 'Your role can view these connections. Ask an editor to make changes.'}
              </p>
              {relatedFamilies.length > 0 && (
                <ul>
                  {relatedFamilies.map((family) => (
                    <li key={family.handle}>
                      <Link href={`${base}/families/${encodeURIComponent(family.handle)}`}>
                        {nameOf(people.find((person) => person.handle === family.father_handle))}{' '}
                        &amp;{' '}
                        {nameOf(people.find((person) => person.handle === family.mother_handle))}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link href={`${base}/chart?person=${encodeURIComponent(connectionPerson)}`}>
                Return to this person in the chart
              </Link>
            </>
          ) : (
            <p>This person is no longer available to you. Choose a person from the chart again.</p>
          )}
        </section>
      )}
      <div className="archive-record-layout">
        <section aria-label="Family records">
          <p className="archive-result-count">
            {loaded ? `${families.length} family records` : 'Opening the collection…'}
          </p>
          {loaded && families.length === 0 && (
            <div className="archive-empty" data-glow>
              <Icon name="tree" size={22} />
              <h2>No family connections yet</h2>
              <p>
                {canEdit
                  ? 'Select people from your tree to create the first family.'
                  : 'Family records shared with you will appear here.'}
              </p>
            </div>
          )}
          <ul className="archive-person-list">
            {paginate(families, page, 12).items.map((family) => (
              <li key={family.handle}>
                <Link href={`${base}/families/${encodeURIComponent(family.handle)}`}>
                  <span className="archive-person-avatar" aria-hidden="true">
                    <Icon name="tree" size={20} />
                  </span>
                  <span>
                    <strong>
                      {[family.father_handle, family.mother_handle]
                        .filter(Boolean)
                        .map((handle) => nameOf(people.find((person) => person.handle === handle)))
                        .join(' & ') || `Family ${family.gramps_id ?? ''}`}
                    </strong>
                    <small>
                      {family.child_ref_list?.length ?? 0} children · Open family profile
                    </small>
                  </span>
                  <Icon name="arrow" size={16} />
                </Link>
              </li>
            ))}
          </ul>
          <Pagination {...paginate(families, page, 12)} onPage={setPage} label="Families pages" />
        </section>
        {canEdit && (!connection || selectedPerson) && (
          <aside className="archive-profile archive-person-create">
            <h2>{connecting ? 'Create a connected family' : 'Create a family'}</h2>
            <p>
              Choose people who already have a profile. Either parent position may be left empty.
            </p>
            {connecting && (
              <p>
                {connection === 'parent'
                  ? `${nameOf(selectedPerson)} is selected as the child. Choose at least one parent.`
                  : `Select ${nameOf(selectedPerson)} in either parent position, then choose the ${connection === 'spouse' ? 'other parent' : 'child'}.`}
              </p>
            )}
            {people.length ? (
              <form noValidate onSubmit={create}>
                {(['father', 'mother', 'child'] as const).map((field, index) => (
                  <div className="auth-field" key={field}>
                    <label htmlFor={`family-${field}`}>
                      {field === 'child' ? 'Child (optional)' : `Parent · ${field}`}
                    </label>
                    <select
                      ref={index === 0 ? firstParentRef : undefined}
                      id={`family-${field}`}
                      name={field}
                      disabled={busy}
                      defaultValue={
                        connecting && connection === 'parent' && field === 'child'
                          ? connectionPerson
                          : ''
                      }
                      aria-describedby="family-create-help"
                    >
                      <option value="">Choose a person</option>
                      {people.map((person) => (
                        <option value={person.handle} key={person.handle}>
                          {nameOf(person)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
                <p id="family-create-help" className={formError ? 'archive-field-error' : ''}>
                  {formError ||
                    'The parent positions use the genealogy record’s father/mother labels.'}
                </p>
                <button disabled={busy} type="submit">
                  {busy ? 'Creating…' : 'Create family'}
                </button>
              </form>
            ) : (
              <p>
                <Link href={`${base}/people`}>Add people before creating a family</Link>
              </p>
            )}
          </aside>
        )}
      </div>
      <p className="archive-form-status" role="status" aria-live="polite">
        {status}
      </p>
    </main>
  );
}
