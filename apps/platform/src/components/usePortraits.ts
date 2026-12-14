'use client';

import { useEffect, useState } from 'react';

/** Picture addresses by person. They arrive late; until then views show the person's initial. */
export function usePortraits(treeId: string, wanted = true) {
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const api = `/api/trees/${encodeURIComponent(treeId)}`;
    void fetch(`${api}/portraits`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { portraits: {} }))
      .then((body: { portraits: Record<string, string> }) =>
        setPortraits(
          Object.fromEntries(
            Object.entries(body.portraits).map(([person, photo]) => [
              person,
              `${api}/media/${encodeURIComponent(photo)}/file`,
            ]),
          ),
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [treeId, wanted]);
  return portraits;
}
