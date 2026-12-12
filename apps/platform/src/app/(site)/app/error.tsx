'use client';

export default function ProductError({ reset }: { reset: () => void }) {
  return (
    <main className="workspace">
      <h1 className="workspace__title">We could not open that view.</h1>
      <p className="workspace__lede">
        Your data has not been changed. Try again, or return to your trees and choose another
        workspace.
      </p>
      <p>
        <button type="button" onClick={reset}>
          Try again
        </button>
      </p>
    </main>
  );
}
