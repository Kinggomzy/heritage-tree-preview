'use client';
import { useEffect, useRef, useState } from 'react';
type Person = {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
};
type Family = {
  change?: number;
  father_handle?: string;
  mother_handle?: string;
  child_ref_list?: Array<{ ref?: string }>;
};
function personName(person: Person) {
  return (
    [
      person.primary_name?.first_name,
      ...(person.primary_name?.surname_list ?? []).map((item) => item.surname),
    ]
      .filter(Boolean)
      .join(' ') || 'Unnamed person'
  );
}
export function FamilyRelationshipsEditor({
  treeId,
  handle,
  family,
  onSaved,
}: {
  treeId: string;
  handle: string;
  family: Family;
  onSaved: (family: Family) => void;
}) {
  const submitting = useRef(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/people?view=compact`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Unable to load people.');
        setPeople(data.people ?? []);
        setReady(true);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setStatus(reason instanceof Error ? reason.message : 'Unable to load people.');
      });
    return () => controller.abort();
  }, [treeId]);
  async function save(event: React.FormEvent<HTMLFormElement>, mode: 'parents' | 'child') {
    event.preventDefault();
    if (submitting.current || !ready) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const changes =
      mode === 'parents'
        ? {
            fatherHandle: String(data.get('father') ?? ''),
            motherHandle: String(data.get('mother') ?? ''),
          }
        : { childHandle: String(data.get('child') ?? '') };
    if (mode === 'child' && !('childHandle' in changes && changes.childHandle)) {
      setStatus('Choose a child to link.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch(
        `/api/trees/${encodeURIComponent(treeId)}/families/${encodeURIComponent(handle)}/relationships`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...changes, expectedChange: family.change }),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.family)
        throw new Error(result.error ?? 'Unable to save this relationship.');
      onSaved(result.family);
      if (mode === 'child') form.reset();
      setStatus(mode === 'child' ? 'Child linked to this family.' : 'Parents updated.');
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : 'Unable to save. Try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const children = new Set((family.child_ref_list ?? []).map((child) => child.ref));
  const availableChildren = people.filter(
    (person) =>
      !children.has(person.handle) &&
      person.handle !== family.father_handle &&
      person.handle !== family.mother_handle,
  );
  return (
    <section className="archive-profile archive-tool-section" aria-labelledby="family-links-title">
      <div className="archive-section-heading">
        <h2 id="family-links-title">Manage family connections</h2>
        <p>
          Choose people already in this tree. Existing child relationship details are preserved.
        </p>
      </div>
      {!ready ? (
        <p role="status">{status || 'Loading people…'}</p>
      ) : (
        <div className="archive-relationship-forms">
          <form
            key={`${family.father_handle}-${family.mother_handle}`}
            noValidate
            onSubmit={(event) => void save(event, 'parents')}
          >
            <h3>Parents</h3>
            {(['father', 'mother'] as const).map((field) => (
              <div className="auth-field" key={field}>
                <label htmlFor={`edit-family-${field}`}>Parent · {field}</label>
                <select
                  id={`edit-family-${field}`}
                  name={field}
                  defaultValue={family[`${field}_handle`] ?? ''}
                >
                  <option value="">No person assigned</option>
                  {people
                    .filter((person) => !children.has(person.handle))
                    .map((person) => (
                      <option key={person.handle} value={person.handle}>
                        {personName(person)}
                      </option>
                    ))}
                </select>
              </div>
            ))}
            <button disabled={busy} type="submit">
              {busy ? 'Saving…' : 'Save parents'}
            </button>
          </form>
          <form noValidate onSubmit={(event) => void save(event, 'child')}>
            <h3>Link another child</h3>
            <label htmlFor="edit-family-child">Child</label>
            <select id="edit-family-child" name="child" defaultValue="">
              <option value="">Choose a person</option>
              {availableChildren.map((person) => (
                <option value={person.handle} key={person.handle}>
                  {personName(person)}
                </option>
              ))}
            </select>
            {!availableChildren.length && (
              <p>No other people are available. Add a person to this tree first.</p>
            )}
            <button disabled={busy || !availableChildren.length} type="submit">
              {busy ? 'Saving…' : 'Link child'}
            </button>
          </form>
        </div>
      )}
      <p className="archive-form-status" role="status" aria-live="polite">
        {ready ? status : ''}
      </p>
    </section>
  );
}
