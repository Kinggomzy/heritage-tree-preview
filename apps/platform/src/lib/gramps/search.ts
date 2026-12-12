export const searchableObjectTypes = [
  'person',
  'family',
  'event',
  'place',
  'citation',
  'source',
] as const;
export type SearchableObjectType = (typeof searchableObjectTypes)[number];

export type GrampsSearchResult = {
  handle: string;
  object_type: SearchableObjectType;
  score?: number;
  object?: Record<string, unknown>;
};

export type GrampsSearchOptions = {
  types?: readonly SearchableObjectType[];
  page?: number;
  pageSize?: number;
  profile?: readonly ('all' | 'self' | 'families' | 'events' | 'age' | 'span')[];
};

export type StructuredQuery = {
  select?: readonly string[];
  whereExpr?: string;
  limit?: number;
  after?: string;
  orderBy?: readonly string[];
};

export function searchPath(query: string, options: GrampsSearchOptions = {}) {
  const params = new URLSearchParams({ query });
  if (options.types?.length) params.set('type', options.types.join(','));
  if (options.profile?.length) params.set('profile', options.profile.join(','));
  if (options.page) params.set('page', String(options.page));
  if (options.pageSize) params.set('pagesize', String(options.pageSize));
  return `/api/search/?${params.toString()}`;
}

export function queryBody(query: StructuredQuery) {
  if (
    query.limit !== undefined &&
    (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 1000)
  ) {
    throw new Error('Structured query limit must be between 1 and 1000.');
  }
  return {
    ...(query.select ? { select: [...query.select] } : {}),
    ...(query.whereExpr ? { where_expr: query.whereExpr } : {}),
    ...(query.limit ? { limit: query.limit } : {}),
    ...(query.after ? { after: query.after } : {}),
    ...(query.orderBy ? { order_by: [...query.orderBy] } : {}),
  };
}
