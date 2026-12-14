/** Who may see each part of a profile. The server applies these before anything is sent. */
import { FIELD, SECTIONS, type SectionKey } from './catalogue';

export const LEVELS = ['tree', 'family', 'me'] as const;
export type Level = (typeof LEVELS)[number];

export type Entry = { key: string; label?: string; value: string; level?: Level };
export type Privacy = Partial<Record<SectionKey, Level>>;

export type Viewer = {
  /** The viewer's account is linked to this profile. */
  isSelf: boolean;
  /** The viewer is a parent, child, sibling, partner, grandparent or grandchild. */
  isClose: boolean;
  /** The viewer can edit the tree. */
  isEditor: boolean;
  /** Some member account is linked to this profile. */
  claimed: boolean;
};

export function canSee(level: Level, viewer: Viewer): boolean {
  if (viewer.isSelf || level === 'tree') return true;
  // Once a person manages their own profile, roles no longer override their choice.
  if (!viewer.claimed && viewer.isEditor) return true;
  return level === 'family' && viewer.isClose;
}

export function sectionLevel(privacy: Privacy, section: SectionKey): Level {
  return privacy[section] ?? SECTIONS.find((item) => item.key === section)!.level;
}

export function entrySection(entry: Entry): SectionKey {
  return FIELD.get(entry.key)?.section ?? 'custom';
}

export function visibleEntries(entries: Entry[], privacy: Privacy, viewer: Viewer): Entry[] {
  return entries.filter((entry) =>
    canSee(entry.level ?? sectionLevel(privacy, entrySection(entry)), viewer),
  );
}

const LIMITS = { entries: 200, label: 60, value: 1000 };

/** Accepts only well-formed entries; returns null when the request should be refused. */
export function parseProfile(body: unknown): { entries: Entry[]; privacy: Privacy } | null {
  const input = body as { entries?: unknown; privacy?: unknown } | null;
  if (!input || !Array.isArray(input.entries) || input.entries.length > LIMITS.entries) return null;
  const entries: Entry[] = [];
  for (const raw of input.entries as Array<Record<string, unknown>>) {
    if (!raw || typeof raw.key !== 'string' || typeof raw.value !== 'string') return null;
    const value = raw.value.trim();
    if (value.length > LIMITS.value) return null;
    const custom = raw.key === 'custom';
    if (!custom && !FIELD.has(raw.key)) return null;
    const labelled = custom || Boolean(FIELD.get(raw.key)?.perMarriage);
    const label = typeof raw.label === 'string' ? raw.label.trim() : '';
    if (labelled && (!label || label.length > LIMITS.label)) return null;
    if (raw.level !== undefined && !LEVELS.includes(raw.level as Level)) return null;
    if (!value) continue;
    entries.push({
      key: raw.key,
      value,
      ...(labelled ? { label } : {}),
      ...(raw.level ? { level: raw.level as Level } : {}),
    });
  }
  const privacy: Privacy = {};
  if (input.privacy !== undefined) {
    if (!input.privacy || typeof input.privacy !== 'object') return null;
    for (const [key, level] of Object.entries(input.privacy)) {
      if (!SECTIONS.some((section) => section.key === key) || !LEVELS.includes(level as Level))
        return null;
      privacy[key as SectionKey] = level as Level;
    }
  }
  return { entries, privacy };
}
