'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { PhotoTaken } from '@/lib/profile/data';

type Shown = { handle: string; title: string; likes: number; liked: boolean } & PhotoTaken;

export const AUDIENCES = [
  ['tree', 'Everyone in this tree'],
  ['family', 'Close family only'],
  ['me', 'Only me'],
] as const;
const MONTH_NAMES = Array.from({ length: 12 }, (_, index) =>
  new Date(Date.UTC(2000, index, 1)).toLocaleString('en', { month: 'long', timeZone: 'UTC' }),
);
export const takenOn = ({ year, month, day }: PhotoTaken) =>
  [day, month && MONTH_NAMES[month - 1], year].filter(Boolean).join(' ');

/** One photo at a time, with arrow keys, likes and Escape to close. */
export function PhotoViewer({
  photos,
  index,
  name,
  source,
  busy,
  error,
  onIndex,
  onLike,
  onDetails,
  onClose,
}: {
  photos: Shown[];
  index: number;
  name: string;
  source: (handle: string) => string;
  busy: boolean;
  /** The last failure, shown here because the page behind the dialog cannot be read. */
  error: string;
  onIndex: (index: number) => void;
  onLike: (handle: string) => void;
  onDetails: (handle: string, details: Record<string, string>) => Promise<boolean>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saved, setSaved] = useState('');
  const photo = photos[index]!;
  const step = (by: number) => onIndex((index + by + photos.length) % photos.length);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="lightbox"
      aria-label={photo.title || `Photo of ${name}`}
      onClose={onClose}
      onKeyDown={(event) => {
        // Arrow keys in the form move the cursor or change a choice, not the photo.
        if ((event.target as HTMLElement).closest('input, select, textarea')) return;
        if (event.key === 'ArrowRight') step(1);
        if (event.key === 'ArrowLeft') step(-1);
      }}
    >
      <Image
        src={source(photo.handle)}
        alt={photo.title || `Photo of ${name}`}
        width={900}
        height={900}
        unoptimized
      />
      <p>{photo.title}</p>
      {takenOn(photo) && <p>Taken {takenOn(photo)}</p>}
      {photo.canManage && (
        <details className="lightbox__details" key={photo.handle}>
          <summary>Date and privacy</summary>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSaved('');
              void onDetails(
                photo.handle,
                Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>,
              ).then((done) => done && setSaved(photo.handle));
            }}
          >
            <label>
              Year taken
              <input
                name="year"
                type="number"
                min={1800}
                max={new Date().getFullYear()}
                defaultValue={photo.year ?? ''}
              />
            </label>
            <label>
              Month
              <select name="month" defaultValue={photo.month ?? ''}>
                <option value="">Not known</option>
                {MONTH_NAMES.map((label, month) => (
                  <option value={month + 1} key={label}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Day
              <input name="day" type="number" min={1} max={31} defaultValue={photo.day ?? ''} />
            </label>
            <label>
              Who can see it
              <select name="audience" defaultValue={photo.audience}>
                {AUDIENCES.map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="archive-action" disabled={busy}>
              Save
            </button>
          </form>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      {!error && saved === photo.handle && <p role="status">Saved.</p>}
      <div className="lightbox__bar">
        <button
          type="button"
          className="profile-like"
          aria-pressed={photo.liked}
          aria-label={`Like this photo, ${photo.likes} so far`}
          disabled={busy}
          onClick={() => onLike(photo.handle)}
        >
          <span aria-hidden="true">{photo.liked ? '♥' : '♡'}</span>
          {photo.likes}
        </button>
        <div className="archive-inline-actions">
          <button type="button" className="archive-action" onClick={() => step(-1)}>
            Previous
          </button>
          <button type="button" className="archive-action" onClick={() => step(1)}>
            Next
          </button>
          <button
            type="button"
            className="archive-action archive-action--outline"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
