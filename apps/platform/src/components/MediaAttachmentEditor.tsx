'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
type Media = { handle: string; path?: string; desc?: string; mime?: string };
type AttachedRecord = { media_list?: Array<{ ref?: string }> };
export function MediaAttachmentEditor({
  treeId,
  recordHandle,
  kind,
  onSaved,
}: {
  treeId: string;
  recordHandle: string;
  kind: 'person' | 'family';
  onSaved: (record: AttachedRecord) => void;
}) {
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const selectRef = useRef<HTMLSelectElement>(null);
  const selectedMedia = media.find((item) => item.handle === selected);
  const isImage = selectedMedia?.mime?.startsWith('image/') ?? false;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/media`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Unable to load the media library.');
        setMedia(data.media ?? []);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load the media library.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [treeId]);
  async function attach(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!selected) {
      setStatus('Choose a photo or document first.');
      selectRef.current?.focus();
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      const photo = kind === 'person' && isImage && profilePhoto;
      const endpoint = photo
        ? `/api/trees/${encodeURIComponent(treeId)}/people/${encodeURIComponent(recordHandle)}/profile-photo`
        : `/api/trees/${encodeURIComponent(treeId)}/media/${encodeURIComponent(selected)}/attachments`;
      const response = await fetch(endpoint, {
        method: photo ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(photo ? { mediaHandle: selected } : { type: kind, recordHandle }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'The media could not be attached.');
      onSaved(photo ? data.person : data.record);
      setSelected('');
      setProfilePhoto(false);
      setStatus(photo ? 'Profile photo updated.' : 'Media attached to this record.');
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : 'Unable to attach media. Try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="archive-profile archive-tool-section" aria-label="Attach existing media">
      <div className="archive-section-heading">
        <h2>Add from your collection</h2>
        <p>Choose an uploaded item to connect it to this {kind}.</p>
      </div>
      {loading ? (
        <p role="status">Opening your media library…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : media.length ? (
        <form noValidate onSubmit={attach}>
          <label htmlFor="attach-media">Photo or document</label>
          <select
            ref={selectRef}
            id="attach-media"
            value={selected}
            onChange={(event) => {
              setSelected(event.target.value);
              setProfilePhoto(false);
            }}
          >
            <option value="">Choose from the library</option>
            {media.map((item) => (
              <option key={item.handle} value={item.handle}>
                {item.desc || item.path || 'Untitled media'}
              </option>
            ))}
          </select>
          {kind === 'person' && isImage && (
            <label className="archive-checkbox">
              <input
                type="checkbox"
                checked={profilePhoto}
                onChange={(event) => setProfilePhoto(event.target.checked)}
              />{' '}
              Use as the primary profile photo
            </label>
          )}
          <button disabled={busy} type="submit">
            {busy ? 'Saving…' : 'Attach to record'}
          </button>
        </form>
      ) : (
        <p>No media has been uploaded yet.</p>
      )}
      <p>
        <Link href={`/app/tree/${encodeURIComponent(treeId)}/media`}>Open the media library</Link>
      </p>
      <p className="archive-form-status" role="status" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
