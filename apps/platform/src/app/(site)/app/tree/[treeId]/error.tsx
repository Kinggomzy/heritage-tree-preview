'use client';

export default function TreeError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="workspace">
      <h1 className="workspace__title">This tree could not be opened.</h1>
      <p className="workspace__lede">
        Check your access and connection, then try again. Your tree data has not been changed.
      </p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
