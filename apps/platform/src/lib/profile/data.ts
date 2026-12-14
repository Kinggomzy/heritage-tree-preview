import type { ShradhInfo } from '@/lib/hindu/shradh';
import type { Relative } from '@/lib/kinship';
import type { Marriage, Named, TimelineItem } from './timeline';
import type { Entry, Level, Privacy } from './visibility';

export type PhotoTaken = {
  year: number | null;
  month: number | null;
  day: number | null;
  audience: Level;
  canManage: boolean;
};
export type ShradhData = ShradhInfo & {
  favourites: string[];
  contacts?: Array<{ name: string; email?: string; whatsapp?: string }>;
  remindersOff: boolean;
  family: Named[];
  canRecord: boolean;
  canManage: boolean;
};

/** What the profile route sends and the profile page reads. */
export type Photo = PhotoTaken & {
  handle: string;
  title: string;
  ofPerson: boolean;
  byPerson: boolean;
  likes: number;
  liked: boolean;
};
export type ProfileData = {
  person: { handle: string; name: string; gender: string; private: boolean };
  entries: Entry[];
  events: TimelineItem[] | null;
  marriages: Marriage[] | null;
  shradh: ShradhData | null;
  relatives: Relative[] | null;
  photos: Photo[] | null;
  privacy?: Privacy;
  viewer: {
    isSelf: boolean;
    claimed: boolean;
    canEdit: boolean;
    canAddPhoto: boolean;
    canLink: boolean;
  };
  link?: { userId: string | null; members: Array<{ userId: string; name: string }> };
};
