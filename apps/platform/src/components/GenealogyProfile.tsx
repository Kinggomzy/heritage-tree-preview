'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { PersonNameEditor } from './PersonNameEditor';
import { FamilyRelationshipsEditor } from './FamilyRelationshipsEditor';
import { MediaAttachmentEditor } from './MediaAttachmentEditor';
import { PersonDetails } from './PersonDetails';
import { PersonAnnotations } from './PersonAnnotations';
import { RecordEvidenceLinks } from './RecordEvidenceLinks';
import type { PersonDetailRecord } from '@/lib/gramps/person-details';
import { Icon } from '@/components/icons';

type RecordData = PersonDetailRecord & {
  change?: number;
  gramps_id?: string;
  private?: boolean;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
  alternate_names?: Array<{ first_name?: string; surname_list?: Array<{ surname?: string }> }>;
  family_list?: string[];
  parent_family_list?: string[];
  father_handle?: string;
  mother_handle?: string;
  child_ref_list?: Array<{ ref?: string }>;
  media_list?: Array<{ ref?: string }>;
};
function displayName(name: RecordData['primary_name']) {
  return (
    [name?.first_name, ...(name?.surname_list ?? []).map((surname) => surname.surname)]
      .filter(Boolean)
      .join(' ') || 'Unnamed person'
  );
}

export function GenealogyProfile({
  treeId,
  handle,
  kind,
}: {
  treeId: string;
  handle: string;
  kind: 'people' | 'families';
}) {
  const [record, setRecord] = useState<RecordData | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [canEdit, setCanEdit] = useState(false);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/${kind}/${encodeURIComponent(handle)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'This record could not be loaded.');
        if (controller.signal.aborted) return;
        setRecord(data[kind === 'people' ? 'person' : 'family']);
        setCanEdit(data.capabilities?.edit === true);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'This record could not be loaded.');
      });
    return () => controller.abort();
  }, [treeId, handle, kind, attempt]);
  const connections = record
    ? kind === 'people'
      ? [
          ...(record.family_list ?? []).map((ref) => ({
            ref,
            label: 'Family connection',
            path: 'families',
          })),
          ...(record.parent_family_list ?? []).map((ref) => ({
            ref,
            label: 'Parent family',
            path: 'families',
          })),
        ]
      : [
          ...(record.father_handle
            ? [{ ref: record.father_handle, label: 'Parent · father', path: 'people' }]
            : []),
          ...(record.mother_handle
            ? [{ ref: record.mother_handle, label: 'Parent · mother', path: 'people' }]
            : []),
          ...(record.child_ref_list ?? [])
            .filter((child) => child.ref)
            .map((child) => ({ ref: child.ref!, label: 'Child', path: 'people' })),
        ]
    : [];
  return (
    <main className="workspace archive-workspace">
      <nav aria-label="Breadcrumb" className="archive-breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <Link href={`${base}/${kind}`}>{kind === 'people' ? 'People' : 'Families'}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Profile</span>
      </nav>
      {kind === 'people' && (
        <nav className="archive-inline-actions" aria-label="Family views">
          <Link
            className="archive-action archive-action--outline"
            href={`${base}/chart?person=${encodeURIComponent(handle)}`}
          >
            Family tree
          </Link>
          <Link
            className="archive-action archive-action--outline"
            href={`${base}/relatives?person=${encodeURIComponent(handle)}`}
          >
            Relatives
          </Link>
        </nav>
      )}
      {error ? (
        <section className="archive-empty" data-glow>
          <h1>Unable to open this record</h1>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              setRecord(null);
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      ) : !record ? (
        <section className="archive-profile-loading" aria-busy="true">
          <p role="status">Opening the record…</p>
        </section>
      ) : (
        <>
          <header className="archive-profile-header">
            <span className="archive-profile-monogram" aria-hidden="true">
              {kind === 'people' ? (
                displayName(record.primary_name).charAt(0)
              ) : (
                <Icon name="tree" size={22} />
              )}
            </span>
            <div>
              <h1>
                {kind === 'people'
                  ? displayName(record.primary_name)
                  : `Family ${record.gramps_id ?? ''}`}
              </h1>
              <p className="archive-profile-meta">
                {record.gramps_id
                  ? `Archive reference ${record.gramps_id}`
                  : 'Family archive record'}
                {record.private ? ' · Private record' : ''}
              </p>
            </div>
          </header>
          {canEdit && (
            <p>
              <Link
                href={`${base}/history?class=${kind === 'people' ? 'Person' : 'Family'}&handle=${encodeURIComponent(handle)}`}
              >
                View this record’s history
              </Link>
            </p>
          )}
          {kind === 'people' && canEdit && (
            <PersonNameEditor treeId={treeId} handle={handle} person={record} onSaved={setRecord} />
          )}
          {kind === 'families' && canEdit && (
            <FamilyRelationshipsEditor
              treeId={treeId}
              handle={handle}
              family={record}
              onSaved={setRecord}
            />
          )}
          <div className="archive-record-layout">
            <section>
              <div className="archive-section-heading">
                <h2>Family connections</h2>
                <p>Follow a connection to open the related record.</p>
              </div>
              {connections.length ? (
                <ul className="archive-person-list">
                  {connections.map((connection, index) => (
                    <li key={`${connection.path}-${connection.ref}-${index}`}>
                      <Link
                        href={`${base}/${connection.path}/${encodeURIComponent(connection.ref)}`}
                      >
                        <span className="archive-person-avatar" aria-hidden="true">
                          <Icon name="tree" size={20} />
                        </span>
                        <span>
                          <strong>{connection.label}</strong>
                          <small>Open related profile</small>
                        </span>
                        <Icon name="arrow" size={16} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="archive-empty" data-glow>
                  <h3>No connections recorded</h3>
                  <p>There are no linked family records to show here yet.</p>
                </div>
              )}
            </section>
            <aside className="archive-profile">
              <div className="archive-section-heading">
                <h2>Explore the archive</h2>
                <p>Find the evidence and moments around this story.</p>
              </div>
              <Link className="archive-related-link" href={`${base}/records/event`}>
                Events <Icon name="arrow" size={16} />
              </Link>
              <Link className="archive-related-link" href={`${base}/records/source`}>
                Sources <Icon name="arrow" size={16} />
              </Link>
              <Link className="archive-related-link" href={`${base}/media`}>
                Media library <Icon name="arrow" size={16} />
              </Link>
            </aside>
          </div>
          <RecordEvidenceLinks
            treeId={treeId}
            kind={kind === 'people' ? 'person' : 'family'}
            handle={handle}
            change={record.change}
            onSaved={setRecord}
          />
          {kind === 'people' && (
            <PersonDetails
              treeId={treeId}
              handle={handle}
              person={record}
              canEdit={canEdit}
              onSaved={setRecord}
            />
          )}
          {kind === 'people' && (
            <PersonAnnotations
              treeId={treeId}
              handle={handle}
              person={record}
              canEdit={canEdit}
              onSaved={setRecord}
            />
          )}
          <section className="archive-tool-section">
            <div className="archive-section-heading">
              <h2>Photos & documents</h2>
              <p>Media attached to this record.</p>
            </div>
            {record.media_list?.length ? (
              <ul className="media-gallery">
                {record.media_list
                  .filter((item) => item.ref)
                  .map((item, index) => (
                    <li key={`${item.ref}-${index}`}>
                      <Image
                        src={`/api/trees/${encodeURIComponent(treeId)}/media/${encodeURIComponent(item.ref!)}/thumbnail`}
                        width={320}
                        height={240}
                        alt={`Attached media ${index + 1}`}
                        unoptimized
                      />
                    </li>
                  ))}
              </ul>
            ) : (
              <div className="archive-empty" data-glow>
                <p>No photographs or documents are attached yet.</p>
                <Link href={`${base}/media`}>Open the media library</Link>
              </div>
            )}
          </section>
          {canEdit && (
            <MediaAttachmentEditor
              treeId={treeId}
              recordHandle={handle}
              kind={kind === 'people' ? 'person' : 'family'}
              onSaved={setRecord}
            />
          )}
        </>
      )}
    </main>
  );
}
