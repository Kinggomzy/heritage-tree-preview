'use client';
import Link from 'next/link';
import Image from 'next/image';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';

type Media = { handle?: string; path?: string; mime?: string; desc?: string };
const fileTypeNames: Record<string, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'application/pdf': 'PDF',
};
export default function MediaPage() {
  const { treeId } = useParams<{ treeId: string }>();
  return <MediaLibrary key={treeId} treeId={treeId} />;
}
function MediaLibrary({ treeId }: { treeId: string }) {
  const [capabilities, setCapabilities] = useState({ upload: false, delete: false });
  const [uploadPolicy, setUploadPolicy] = useState<{
    maxBytes: number;
    allowedMimeTypes: string[];
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [canViewHistory, setCanViewHistory] = useState(false);
  const [media, setMedia] = useState<Media[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removalError, setRemovalError] = useState('');
  const [selected, setSelected] = useState<Media | null>(null);
  const [limit, setLimit] = useState(24);
  const fileRef = useRef<HTMLInputElement>(null);
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/media`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as {
          media?: Media[];
          canViewHistory?: boolean;
          capabilities?: { upload?: boolean; delete?: boolean };
          uploadPolicy?: { maxBytes: number; allowedMimeTypes: string[] };
          error?: string;
        };
        if (!response.ok) throw new Error(data.error ?? 'Unable to load media.');
        if (controller.signal.aborted) return;
        setMedia(data.media ?? []);
        setCanViewHistory(data.canViewHistory === true);
        setCapabilities({
          upload: data.capabilities?.upload === true,
          delete: data.capabilities?.delete === true,
        });
        setUploadPolicy(data.uploadPolicy ?? null);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setLoadError(reason instanceof Error ? reason.message : 'Unable to load media.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, attempt]);
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading || removing || !capabilities.upload || !uploadPolicy) return;
    if (!file) {
      setStatus('Choose a photo or document first.');
      fileRef.current?.focus();
      return;
    }
    if (
      !file.size ||
      file.size > uploadPolicy.maxBytes ||
      !uploadPolicy.allowedMimeTypes.includes(file.type.toLowerCase())
    ) {
      setStatus('Choose a non-empty file that matches the permitted size and file types below.');
      fileRef.current?.focus();
      return;
    }
    setUploading(true);
    setStatus('Uploading your file…');
    try {
      const body = new FormData();
      body.set('file', file);
      const response = await fetch(endpoint, { method: 'POST', body });
      const data = (await response.json()) as { media?: Media; error?: string };
      if (!response.ok || !data.media) throw new Error(data.error ?? 'Upload failed. Try again.');
      setMedia((items) => [data.media!, ...items]);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setStatus('Your file has been added to the library.');
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : 'Upload failed. Try again.');
    } finally {
      setUploading(false);
    }
  }
  async function remove() {
    if (removing || uploading || !capabilities.delete || !selected?.handle) return;
    setRemoving(true);
    setRemovalError('');
    try {
      const response = await fetch(endpoint, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle: selected.handle }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? 'Unable to remove this item.');
      }
      setMedia((items) => items.filter((item) => item.handle !== selected.handle));
      setSelected(null);
      setStatus('Media removed from this tree.');
    } catch (reason) {
      setRemovalError(
        reason instanceof Error ? reason.message : 'Unable to remove this item. Try again.',
      );
    } finally {
      setRemoving(false);
    }
  }
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`/app/tree/${encodeURIComponent(treeId)}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Media</span>
      </nav>
      <h1 className="workspace__title">
        Keep the faces.
        <br />
        <em>Keep the memories.</em>
      </h1>
      <p className="workspace__lede">
        A photograph, a letter, a piece of evidence. Give the family story something to hold on to.
      </p>
      {capabilities.upload && uploadPolicy && (
        <section className="archive-upload-panel" aria-labelledby="upload-title">
          <div>
            <span aria-hidden="true">↥</span>
            <h2 id="upload-title">Add to the collection</h2>
            <p>Choose a photo or document from your device.</p>
            <p id="media-upload-policy">
              Maximum size: {uploadPolicy.maxBytes.toLocaleString('en-US')} bytes. File types:{' '}
              {uploadPolicy.allowedMimeTypes.map((type) => fileTypeNames[type] || type).join(', ')}.
            </p>
          </div>
          <form noValidate onSubmit={upload}>
            <label htmlFor="archive-media-file">Photo or document</label>
            <input
              ref={fileRef}
              id="archive-media-file"
              type="file"
              disabled={uploading || removing}
              accept={uploadPolicy.allowedMimeTypes.join(',')}
              aria-describedby="media-upload-policy"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <button type="submit" disabled={uploading || removing}>
              {uploading ? 'Uploading…' : 'Upload file'}
            </button>
          </form>
        </section>
      )}
      {!loading && !loadError && !capabilities.upload && (
        <p>You can view and download the media shared with you. Ask an editor to add files.</p>
      )}
      <p className="archive-form-status" role="status" aria-live="polite">
        {status}
      </p>
      <div className="archive-section-heading">
        <h2>Your collection</h2>
        <p>
          {loading
            ? 'Loading the library…'
            : loadError
              ? 'The library could not be loaded.'
              : `${media.length} ${media.length === 1 ? 'item' : 'items'} in this tree`}
        </p>
      </div>
      {loadError && (
        <section>
          <p role="alert">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoadError('');
              setLoading(true);
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      )}
      {!loading && !loadError && media.length === 0 && (
        <section className="archive-empty" data-glow>
          <Icon name="image" size={22} />
          <h2>A place for the things worth keeping</h2>
          <p>
            {capabilities.upload
              ? 'Your collection is empty. Add your first photo or document using the form above.'
              : 'Photos and documents shared with you will appear here.'}
          </p>
        </section>
      )}
      <ul className="media-gallery">
        {media.slice(0, limit).map((item, index) => (
          <li key={item.handle ?? index}>
            {item.handle && item.mime?.startsWith('image/') ? (
              <Image
                src={`${endpoint}/${encodeURIComponent(item.handle)}/thumbnail`}
                alt={item.desc || item.path || 'Family archive photograph'}
                width={320}
                height={240}
                unoptimized
              />
            ) : (
              <div className="archive-document-cover" aria-hidden="true">
                ▤
              </div>
            )}
            <strong>{item.desc || item.path || 'Untitled media'}</strong>
            <small>{item.mime || 'Document'}</small>
            {item.handle && (
              <a href={`${endpoint}/${encodeURIComponent(item.handle)}/file`}>
                Download original
                <span className="sr-only"> {item.desc || item.path || 'media item'}</span>
              </a>
            )}
            {item.handle && canViewHistory && (
              <Link
                href={`/app/tree/${encodeURIComponent(treeId)}/history?class=Media&handle=${encodeURIComponent(item.handle)}`}
              >
                View item history
              </Link>
            )}
            {item.handle && capabilities.delete && (
              <button
                type="button"
                className="archive-media-remove"
                disabled={uploading || removing}
                onClick={() => {
                  setRemovalError('');
                  setSelected(item);
                }}
              >
                Remove<span className="sr-only"> {item.desc || item.path || 'media item'}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {media.length > limit && (
        <button type="button" onClick={() => setLimit((value) => value + 24)}>
          Show more media
        </button>
      )}
      <ConfirmDialog
        open={Boolean(selected)}
        title="Remove this item?"
        description={`Remove “${selected?.desc || selected?.path || 'this media item'}” from this family tree?`}
        confirmLabel="Remove media"
        busy={removing}
        error={removalError}
        onCancel={() => setSelected(null)}
        onConfirm={() => void remove()}
      />
    </main>
  );
}
