'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';

type Shown = { handle: string; title: string; likes: number; liked: boolean };

/** One photo at a time, with arrow keys, likes and Escape to close. */
export function PhotoViewer({
  photos,
  index,
  name,
  source,
  busy,
  onIndex,
  onLike,
  onClose,
}: {
  photos: Shown[];
  index: number;
  name: string;
  source: (handle: string) => string;
  busy: boolean;
  onIndex: (index: number) => void;
  onLike: (handle: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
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
