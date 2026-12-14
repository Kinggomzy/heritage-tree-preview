'use client';

import { useState } from 'react';
import {
  FIELD,
  FIELDS,
  SECTIONS,
  applyChoice,
  choicesFor,
  isOffered,
  type Field,
  type SectionKey,
  type Values,
} from '@/lib/profile/catalogue';
import { sectionLevel, type Entry, type Level, type Privacy } from '@/lib/profile/visibility';

export const LEVEL_LABEL: Record<Level, string> = {
  tree: 'Everyone in this tree',
  family: 'Close family',
  me: 'Only me',
};
const CUSTOM = '__custom';
const LONG = ['remembranceWishes', 'bio', 'migration', 'customs', 'address', 'achievements'];

type CustomRow = { id: number; label: string; value: string; level: Level | '' };

function LevelSelect({
  id,
  label,
  value,
  fallback,
  claimed,
  onChange,
}: {
  id: string;
  label: string;
  value: Level | '';
  fallback?: string;
  claimed: boolean;
  onChange: (value: Level | '') => void;
}) {
  return (
    <select
      id={id}
      className="profile-level"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as Level | '')}
    >
      {fallback && <option value="">{fallback}</option>}
      {(Object.keys(LEVEL_LABEL) as Level[]).map((level) => (
        <option value={level} key={level}>
          {level === 'me' && !claimed ? 'Editors only' : LEVEL_LABEL[level]}
        </option>
      ))}
    </select>
  );
}

function FieldInput({
  field,
  values,
  onChange,
}: {
  field: Field;
  values: Values;
  onChange: (value: string) => void;
}) {
  const id = `profile-${field.key}`;
  const value = values[field.key] ?? '';
  const choices = choicesFor(field, values);
  const [typing, setTyping] = useState(false);
  const custom = typing || (value !== '' && !choices.includes(value));
  if (!choices.length)
    return LONG.includes(field.key) ? (
      <textarea
        id={id}
        rows={3}
        maxLength={1000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    ) : (
      <input
        id={id}
        maxLength={1000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  return (
    <>
      <select
        id={id}
        value={custom ? CUSTOM : value}
        onChange={(event) => {
          const next = event.target.value;
          setTyping(next === CUSTOM);
          onChange(next === CUSTOM ? '' : next);
        }}
      >
        <option value="">Not recorded</option>
        {choices.map((choice) => (
          <option key={choice}>{choice}</option>
        ))}
        <option value={CUSTOM}>Something else…</option>
      </select>
      {custom && (
        <input
          aria-label={`${field.label}, in your own words`}
          maxLength={1000}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </>
  );
}

export function ProfileEditor({
  entries,
  privacy,
  claimed,
  marriages,
  onSave,
  onCancel,
}: {
  marriages: Array<{ partner: { handle: string; name: string } }>;
  entries: Entry[];
  privacy: Privacy;
  claimed: boolean;
  onSave: (entries: Entry[], privacy: Privacy) => Promise<void>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(
      entries
        .filter((entry) => entry.key !== 'custom')
        .map((entry) => [
          FIELD.get(entry.key)?.perMarriage ? `${entry.key}:${entry.label}` : entry.key,
          entry.value,
        ]),
    ),
  );
  const [levels, setLevels] = useState<Record<string, Level | ''>>(() =>
    Object.fromEntries(entries.map((entry) => [entry.key, entry.level ?? ''])),
  );
  const [shared, setShared] = useState<Privacy>(privacy);
  const [rows, setRows] = useState<CustomRow[]>(() =>
    entries
      .filter((entry) => entry.key === 'custom')
      .map((entry, id) => ({
        id,
        label: entry.label ?? '',
        value: entry.value,
        level: entry.level ?? '',
      })),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (rows.some((row) => row.value.trim() && !row.label.trim()))
      return setError('Name each of your own categories.');
    setSaving(true);
    setError('');
    const standard: Entry[] = FIELDS.filter(
      (field) => !field.perMarriage && values[field.key]?.trim(),
    ).map((field) => ({
      key: field.key,
      value: values[field.key]!,
      ...(levels[field.key] ? { level: levels[field.key] as Level } : {}),
    }));
    // Values for marriages no longer listed are kept as they were.
    for (const [name, value] of Object.entries(values)) {
      const [key, partner] = name.split(':');
      if (partner && value?.trim()) standard.push({ key: key!, label: partner, value });
    }
    const own: Entry[] = rows
      .filter((row) => row.value.trim())
      .map((row) => ({
        key: 'custom',
        label: row.label,
        value: row.value,
        ...(row.level ? { level: row.level } : {}),
      }));
    try {
      await onSave([...standard, ...own], shared);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The profile could not be saved.');
      setSaving(false);
    }
  }

  const visibility = (section: SectionKey, title: string) => (
    <label className="profile-section-level">
      Who can see this
      <LevelSelect
        id={`level-${section}`}
        label={`Who can see ${title}`}
        value={sectionLevel(shared, section)}
        claimed={claimed}
        onChange={(level) => setShared({ ...shared, [section]: level })}
      />
    </label>
  );

  return (
    <form className="profile-editor" onSubmit={save}>
      <p className="profile-hint">
        Fill in only what you want to record. Religion, caste and contact details are sensitive:
        choose who sees each section. Choices narrow as you go, and you can always type your own.
      </p>
      {SECTIONS.map((section) => {
        const fields = FIELDS.filter(
          (field) =>
            field.section === section.key &&
            !field.perMarriage &&
            (isOffered(field, values) || values[field.key]),
        );
        if (!fields.length) return null;
        return (
          <fieldset className="profile-card" key={section.key}>
            <legend>{section.label}</legend>
            {visibility(section.key, section.label)}
            <div className="profile-fields">
              {fields.map((field) => (
                <div className="auth-field" key={field.key}>
                  <label htmlFor={`profile-${field.key}`}>{field.label}</label>
                  <FieldInput
                    field={field}
                    values={values}
                    onChange={(value) => setValues((now) => applyChoice(now, field.key, value))}
                  />
                  {values[field.key] && (
                    <LevelSelect
                      id={`level-${field.key}`}
                      label={`Who can see ${field.label}`}
                      value={levels[field.key] ?? ''}
                      fallback="Same as section"
                      claimed={claimed}
                      onChange={(level) => setLevels({ ...levels, [field.key]: level })}
                    />
                  )}
                </div>
              ))}
            </div>
          </fieldset>
        );
      })}
      {marriages.length > 0 && (
        <fieldset className="profile-card">
          <legend>Marriages</legend>
          <p className="profile-hint">The most recent marriage is listed first.</p>
          {marriages.map(({ partner }) => (
            <div className="profile-fields" key={partner.handle}>
              {(['marriageDate', 'marriageGotra'] as const).map((key) => {
                const name = `${key}:${partner.handle}`;
                return (
                  <label className="auth-field" key={key}>
                    {FIELD.get(key)!.label} to {partner.name}
                    <input
                      maxLength={100}
                      list={key === 'marriageGotra' ? 'gotra-choices' : undefined}
                      value={values[name] ?? ''}
                      onChange={(event) => setValues({ ...values, [name]: event.target.value })}
                    />
                  </label>
                );
              })}
            </div>
          ))}
          <datalist id="gotra-choices">
            {FIELD.get('marriageGotra')!.options!.map((choice) => (
              <option value={choice} key={choice} />
            ))}
          </datalist>
        </fieldset>
      )}
      <fieldset className="profile-card">
        <legend>Your own categories</legend>
        {visibility('custom', 'your own categories')}
        {rows.map((row, index) => {
          const change = (patch: Partial<CustomRow>) =>
            setRows(rows.map((item) => (item.id === row.id ? { ...item, ...patch } : item)));
          return (
            <div className="profile-custom" key={row.id}>
              <input
                aria-label={`Category ${index + 1} name`}
                placeholder="Category, for example Family seal"
                maxLength={60}
                value={row.label}
                onChange={(event) => change({ label: event.target.value })}
              />
              <input
                aria-label={`Category ${index + 1} value`}
                placeholder="Value"
                maxLength={1000}
                value={row.value}
                onChange={(event) => change({ value: event.target.value })}
              />
              <LevelSelect
                id={`level-custom-${row.id}`}
                label={`Who can see category ${index + 1}`}
                value={row.level}
                fallback="Same as section"
                claimed={claimed}
                onChange={(level) => change({ level })}
              />
              <button type="button" onClick={() => setRows(rows.filter((item) => item !== row))}>
                Remove
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className="archive-action archive-action--outline"
          onClick={() =>
            setRows([
              ...rows,
              {
                id: Math.max(-1, ...rows.map((row) => row.id)) + 1,
                label: '',
                value: '',
                level: '',
              },
            ])
          }
        >
          Add a category
        </button>
      </fieldset>
      <fieldset className="profile-card">
        <legend>Events, family and photos</legend>
        {(['events', 'family', 'photos'] as const).map((section) => (
          <div key={section}>
            <span>{SECTIONS.find((item) => item.key === section)!.label}</span>
            {visibility(section, section)}
          </div>
        ))}
        <p className="profile-hint">
          These settings cover this profile page. To hide an event, person or photo from the rest of
          the tree, mark that record private.
        </p>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="archive-inline-actions profile-editor__actions">
        <button type="submit" className="archive-action" disabled={saving}>
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        <button type="button" className="archive-action archive-action--outline" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
