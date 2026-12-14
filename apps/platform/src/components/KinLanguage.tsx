'use client';

import { useSyncExternalStore } from 'react';
import { LANGUAGES, kinTerm, type Language } from '@/lib/kin-terms';

const KEY = 'kin-language';
const CHANGED = 'kin-language-change';

// Used when the browser blocks storage: the choice then lasts for this visit.
let remembered: string | null = null;
const stored = () => {
  try {
    return window.localStorage.getItem(KEY) ?? remembered;
  } catch {
    return remembered;
  }
};
const current = (): Language => {
  const saved = stored();
  return LANGUAGES.some(([code]) => code === saved) ? (saved as Language) : 'en';
};
const subscribe = (change: () => void) => {
  window.addEventListener(CHANGED, change);
  window.addEventListener('storage', change);
  return () => {
    window.removeEventListener(CHANGED, change);
    window.removeEventListener('storage', change);
  };
};

type Kin = { title?: string; relation?: string; steps?: string[] };

export const kinName = (language: Language, relative: Kin) =>
  kinTerm(language, relative.steps) ?? relative.title ?? relative.relation ?? '';

/** The language relations are named in, shared by every view and remembered on this device. */
export function useKinLanguage() {
  const language = useSyncExternalStore(subscribe, current, () => 'en' as Language);
  const of = (relative: Kin) => kinName(language, relative);
  return { language, of };
}

export function LanguagePicker() {
  const { language } = useKinLanguage();
  return (
    <label className="kin-language">
      Relation names in
      <select
        value={language}
        onChange={(event) => {
          remembered = event.target.value;
          try {
            window.localStorage.setItem(KEY, event.target.value);
          } catch {
            // Storage is blocked; `remembered` carries the choice.
          }
          window.dispatchEvent(new Event(CHANGED));
        }}
      >
        {LANGUAGES.map(([code, label]) => (
          <option value={code} key={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
