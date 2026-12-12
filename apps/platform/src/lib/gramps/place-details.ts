import type { GenealogyDate } from './dates';
export type PlaceName = {
  value?: string;
  lang?: string;
  date?: GenealogyDate;
  [key: string]: unknown;
};
export type PlaceReference = { ref?: string; date?: GenealogyDate; [key: string]: unknown };
export type PlaceRecord = Record<string, unknown> & {
  change?: number;
  handle?: string;
  name?: PlaceName;
  alt_names?: PlaceName[];
  placeref_list?: PlaceReference[];
};
export type PlaceSection = 'name' | 'alt_names' | 'placeref_list';
export function placeName(place: PlaceRecord) {
  return (
    place.name?.value || (typeof place.title === 'string' ? place.title : '') || 'Unnamed place'
  );
}
