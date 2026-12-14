import type { Kind } from '@/lib/hindu/shradh';

/** What the calendar route sends and the calendar page reads. */
export type CalendarData = {
  today: { label: string; samvat: number };
  people: Array<{
    handle: string;
    name: string;
    death: string;
    upcoming: Array<{ kind: Kind; date: string; daysAway: number; label: string }>;
    favourites: string[];
  }>;
  mine: { reminders: boolean; whatsapp: string };
  whatsappReady: boolean;
};
