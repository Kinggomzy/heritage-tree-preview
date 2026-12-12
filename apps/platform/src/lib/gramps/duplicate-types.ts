import type { GenealogyDate } from './dates';
export type DuplicatePerson = { handle: string; name: string; reference: string; private: boolean };
export type DuplicateCandidate = { key: string; name: string; people: DuplicatePerson[] };
export type MergePersonReview = DuplicatePerson & {
  birth?: GenealogyDate;
  death?: GenealogyDate;
  alternateNames: string[];
  families: number;
  parentFamilies: number;
  media: number;
  notes: number;
  citations: number;
};
export type MergeReview = {
  primary: MergePersonReview;
  duplicate: MergePersonReview;
  ticket?: string;
  canMerge: boolean;
};
