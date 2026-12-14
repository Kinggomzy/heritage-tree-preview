import type { SCOPES } from './plan';

/** What the merge route sends and the merge page reads. */
export type Summary = { handle: string; name: string; year: number };
export type MergeData = {
  requests: Array<{
    id: number;
    giving: boolean;
    status: string;
    scope: keyof typeof SCOPES;
    result: { people?: number; linked?: number; conflicts?: string[]; failed?: boolean } | null;
    expiresAt: string;
  }>;
  people: Array<{ handle: string; name: string }>;
};
export type MergePreview = {
  id: number;
  from: string;
  people: Summary[];
  existing: Summary[];
  matches: Array<{ source: string; target: string }>;
};
export type MergeReview = {
  into: string;
  people: number;
  matches: Array<{ from: Summary; to: Summary }>;
};
