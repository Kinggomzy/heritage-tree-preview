'use client';

/** Page controls for any list; renders nothing when everything fits on one page. */
export function Pagination({
  page,
  pageCount,
  onPage,
  label,
}: {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  label: string;
}) {
  if (pageCount <= 1) return null;
  const numbers = [...new Set([1, page - 1, page, page + 1, pageCount])].filter(
    (value) => value >= 1 && value <= pageCount,
  );
  return (
    <nav className="pager" aria-label={label}>
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      {numbers.map((value, index) => (
        <span key={value}>
          {index > 0 && value - numbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
          <button
            type="button"
            aria-label={`Page ${value}`}
            aria-current={value === page ? 'page' : undefined}
            onClick={() => onPage(value)}
          >
            {value}
          </button>
        </span>
      ))}
      <button type="button" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}

/** Returns the items on one page, keeping the page number inside the valid range. */
export function paginate<T>(items: T[], page: number, size: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pageCount);
  return { page: current, pageCount, items: items.slice((current - 1) * size, current * size) };
}
