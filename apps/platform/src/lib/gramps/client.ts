export type GrampsPerson = {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname: string }> };
  alternate_names?: Array<{ first_name?: string; surname_list?: Array<{ surname: string }> }>;
  note_list?: string[];
  attribute_list?: Array<{ type: string; value: string }>;
  address_list?: Array<{ city?: string; country?: string }>;
  urls?: Array<{ path: string; desc?: string }>;
  tag_list?: string[];
  private?: boolean;
};
export type GrampsFamily = {
  handle: string;
  father_handle?: string;
  mother_handle?: string;
  child_ref_list?: Array<{ ref: string }>;
};

export type RelationshipType = {
  value: string;
  label?: string;
};

export type GrampsRecord = {
  handle: string;
  private?: boolean;
  [key: string]: unknown;
};

export async function grampsRequest<T>(
  path: string,
  accessToken: string,
  init?: RequestInit,
): Promise<T> {
  const baseUrl = process.env.GRAMPS_API_URL;
  if (!baseUrl) throw new Error('GRAMPS_API_URL is not configured.');
  // Gramps collection URLs end in '/', individual object URLs do not. Keep
  // subresources such as /media/<handle>/file intact while normalizing records.
  const requestPath = path.replace(
    /^(\/api\/(?:people|families|events|places|sources|citations|media|notes|tags)\/[^/?]+)\/(?=\?|$)/,
    '$1',
  );
  const response = await fetch(`${baseUrl}${requestPath}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Gramps request failed: ${response.status}`);
  if (response.status === 204 || response.status === 205) return undefined as T;
  const text = await response.text();
  if (!text.trim()) return undefined as T;
  const result: unknown = JSON.parse(text);
  const method = init?.method?.toUpperCase();
  const recordPath = path.match(
    /^\/api\/(people|families|events|places|sources|citations|media|notes|tags)\/(?:([^/?]+)\/?)?(?:\?.*)?$/,
  );
  if ((method === 'POST' || method === 'PUT') && recordPath && Array.isArray(result)) {
    // Gramps mutations return transaction entries, not the object sent by the UI.
    // Resolve the intended class and handle so related-object updates cannot be
    // mistaken for the object the caller just created or edited.
    const classes: Record<string, string> = {
      people: 'Person',
      families: 'Family',
      events: 'Event',
      places: 'Place',
      sources: 'Source',
      citations: 'Citation',
      media: 'Media',
      notes: 'Note',
      tags: 'Tag',
    };
    const expectedHandle = recordPath[2] ? decodeURIComponent(recordPath[2]) : undefined;
    const entry = result.find((item: unknown) => {
      if (!item || typeof item !== 'object') return false;
      const transaction = item as { _class?: unknown; handle?: unknown; type?: unknown };
      return (
        transaction._class === classes[recordPath[1]] &&
        typeof transaction.handle === 'string' &&
        (expectedHandle ? transaction.handle === expectedHandle : transaction.type === 'add')
      );
    }) as { handle: string } | undefined;
    const handle = expectedHandle ?? entry?.handle;
    if (!handle)
      throw new Error(
        'Gramps accepted the mutation but returned no matching record handle. Refresh before retrying.',
      );
    return grampsRequest<T>(`/api/${recordPath[1]}/${encodeURIComponent(handle)}/`, accessToken);
  }
  return result as T;
}

export const genealogyEndpoints = {
  people: '/api/people/',
  families: '/api/families/',
  events: '/api/events/',
  places: '/api/places/',
  sources: '/api/sources/',
  citations: '/api/citations/',
  media: '/api/media/',
  relationshipTypes: '/api/metadata/relationship-types',
};

export function entityEndpoint(collection: string, handle: string) {
  return `${collection}${encodeURIComponent(handle)}/`;
}
