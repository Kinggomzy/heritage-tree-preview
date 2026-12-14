'use client';

import { useSyncExternalStore } from 'react';
import { LANGUAGES, kinTerm, type Language } from '@/lib/kin-terms';

const KEY = 'kin-language';
const CHANGED = 'kin-language-change';

const current = (): Language => {
  const saved = window.localStorage.getItem(KEY);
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

/** The language relations are named in, shared by every view and remembered on this device. */
export function useKinLanguage() {
  const language = useSyncExternalStore(subscribe, current, () => 'en' as Language);
  const of = (relative: Kin) =>
    kinTerm(language, relative.steps) ?? relative.title ?? relative.relation ?? '';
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
          window.localStorage.setItem(KEY, event.target.value);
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
