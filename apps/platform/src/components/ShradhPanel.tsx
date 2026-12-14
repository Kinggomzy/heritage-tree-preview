'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { KINDS, MONTHS, RITES, countdown, spokenDate, tithiChoices } from '@/lib/hindu/shradh';
import type { ShradhData } from '@/lib/profile/data';
import type { TimelineItem } from '@/lib/profile/timeline';

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'That did not work. Please try again.');
}

/** One rite record, with the family members who took part linked to their profiles. */
export function RiteDetails({ item }: { item: TimelineItem }) {
  const record = item.record;
  if (!record) return null;
  const facts = [
    ['Rites', record.rites.join(', ')],
    ['Food and drink offered', record.food],
    ['Performed by', record.performedBy],
    ['Pandit or officiant', record.officiant],
    ['Notes', record.notes],
  ].filter(([, value]) => value);
  return (
    <dl className="rite">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ShradhPanel({
  data,
  records,
  api,
  personLink,
  onChange,
}: {
  data: ShradhData;
  records: TimelineItem[];
  /** The person's Shradh address. */
  api: string;
  personLink: (handle: string) => string;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  // Only what has been picked but not saved; otherwise the fields follow the saved tithi.
  const [picked, setPicked] = useState<{ month?: number; tithi?: number }>({});
  const month = picked.month ?? data.tithi.month;
  const tithi = picked.tithi ?? data.tithi.tithi;
  // After a save, hold further changes until the new data arrives, so no old list is sent back.
  const [sentFrom, setSentFrom] = useState<ShradhData | null>(null);
  const locked = busy || sentFrom === data;
  const contacts = data.contacts ?? [];

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
      setSentFrom(data);
      setPicked({});
      onChange();
      return true;
    } catch (reason) {
      setError((reason as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shradh">
      <ul className="shradh-dates">
        {data.upcoming.map((item) => (
          <li className="profile-card shradh-date" key={item.kind}>
            <small>{KINDS[item.kind]}</small>
            <strong>{spokenDate(item.date)}</strong>
            <span>{item.label}</span>
            <b>{countdown(item.daysAway)}</b>
          </li>
        ))}
      </ul>
      {data.favourites.length > 0 && (
        <section className="profile-card">
          <h2>Offer what they loved</h2>
          <ul className="shradh-food">
            {data.favourites.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}
      {error && <p role="alert">{error}</p>}

      <section className="profile-card">
        <div className="profile-card__head">
          <h2>Rites performed</h2>
          {data.canRecord && !adding && (
            <button type="button" className="archive-action" onClick={() => setAdding(true)}>
              Record rites
            </button>
          )}
        </div>
        {adding && (
          <form
            className="profile-fields"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void run(() =>
                send(api, 'POST', {
                  ...Object.fromEntries(form),
                  rites: form.getAll('rites'),
                  people: form.getAll('people'),
                }),
              ).then((saved) => saved && setAdding(false));
            }}
          >
            <label className="auth-field">
              Observed
              <select name="kind" defaultValue="tithi">
                {Object.entries(KINDS).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="auth-field">
              Date
              <input type="date" name="date" required />
            </label>
            <label className="auth-field">
              Place
              <input name="place" maxLength={200} />
            </label>
            <label className="auth-field">
              Performed by (names)
              <input name="performedBy" maxLength={200} />
            </label>
            <label className="auth-field">
              Pandit or officiant
              <input name="officiant" maxLength={200} />
            </label>
            <label className="auth-field">
              Food and drink offered
              <input name="food" maxLength={500} />
            </label>
            <fieldset className="shradh-checks">
              <legend>Rites</legend>
              {RITES.map((rite) => (
                <label key={rite}>
                  <input type="checkbox" name="rites" value={rite} /> {rite}
                </label>
              ))}
            </fieldset>
            {data.family.length > 0 && (
              <fieldset className="shradh-checks">
                <legend>Family who took part</legend>
                {data.family.map((person) => (
                  <label key={person.handle}>
                    <input type="checkbox" name="people" value={person.handle} /> {person.name}
                    <small>{person.relation}</small>
                  </label>
                ))}
              </fieldset>
            )}
            <label className="auth-field shradh-wide">
              Notes
              <textarea name="notes" rows={3} maxLength={2000} />
            </label>
            <div className="archive-inline-actions shradh-wide">
              <button type="submit" className="archive-action" disabled={locked}>
                Save record
              </button>
              <button
                type="button"
                className="archive-action archive-action--outline"
                onClick={() => setAdding(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {!records.length && <p>No rites recorded yet.</p>}
        <ol className="shradh-history">
          {[...records].reverse().map((item) => (
            <li key={item.handle}>
              <strong>
                {item.date} · {item.type}
              </strong>
              {item.place && <span>{item.place}</span>}
              <RiteDetails item={item} />
              {item.people?.length ? (
                <p className="timeline-people">
                  {item.people.map((person) => (
                    <Link href={personLink(person.handle)} key={person.handle}>
                      {person.name}
                    </Link>
                  ))}
                </p>
              ) : null}
              {data.canRecord && (
                <button
                  type="button"
                  className="profile-more"
                  disabled={locked}
                  onClick={() => {
                    if (window.confirm('Remove this record?'))
                      void run(() => send(`${api}?record=${item.record!.id}`, 'DELETE'));
                  }}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ol>
      </section>

      {data.canManage && (
        <section className="profile-card">
          <h2>Date and reminders</h2>
          <p className="profile-hint">
            Calculated from the death date {spokenDate(data.death)} (Vikram Samvat {data.samvat}).
            If your family or priest keeps another tithi, set it here. Reminders go to the closest
            living family who have accounts, and to the contacts below.
          </p>
          <div className="profile-fields">
            <label className="auth-field">
              Month (amanta)
              <select
                value={month}
                onChange={(event) => setPicked({ ...picked, month: Number(event.target.value) })}
              >
                {MONTHS.map((name, index) => (
                  <option value={index} key={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="auth-field">
              Tithi
              <select
                value={tithi}
                onChange={(event) => setPicked({ ...picked, tithi: Number(event.target.value) })}
              >
                {tithiChoices.map((choice) => (
                  <option value={choice.value} key={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="archive-inline-actions">
            <button
              type="button"
              className="archive-action"
              disabled={locked}
              onClick={() => void run(() => send(api, 'PUT', { month, tithi }))}
            >
              Use this tithi
            </button>
            {data.chosen && (
              <button
                type="button"
                className="archive-action archive-action--outline"
                disabled={locked}
                onClick={() => void run(() => send(api, 'PUT', { month: null, tithi: null }))}
              >
                Back to calculated
              </button>
            )}
            <button
              type="button"
              className="archive-action archive-action--outline"
              disabled={locked}
              onClick={() => void run(() => send(api, 'PUT', { remindersOff: !data.remindersOff }))}
            >
              {data.remindersOff ? 'Turn reminders on' : 'Turn reminders off'}
            </button>
          </div>
          <h3>Family without an account</h3>
          <ul className="shradh-contacts">
            {contacts.map((contact, index) => (
              <li key={`${contact.name}-${index}`}>
                <span>
                  {[contact.name, contact.email, contact.whatsapp].filter(Boolean).join(' · ')}
                </span>
                <button
                  type="button"
                  className="profile-more"
                  disabled={locked}
                  onClick={() =>
                    void run(() =>
                      send(api, 'PUT', { contacts: contacts.filter((item) => item !== contact) }),
                    )
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <form
            className="profile-fields"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const contact = Object.fromEntries(new FormData(form));
              void run(() => send(api, 'PUT', { contacts: [...contacts, contact] })).then(
                (saved) => saved && form.reset(),
              );
            }}
          >
            <label className="auth-field">
              Name
              <input name="name" required maxLength={80} />
            </label>
            <label className="auth-field">
              Email
              <input name="email" type="email" />
            </label>
            <label className="auth-field">
              WhatsApp, with country code
              <input name="whatsapp" inputMode="tel" placeholder="+91…" />
            </label>
            <label className="shradh-wide">
              <input type="checkbox" required /> This person has agreed to receive reminders.
            </label>
            <button
              type="submit"
              className="archive-action archive-action--outline"
              disabled={locked}
            >
              <Icon name="mail" size={16} /> Add contact
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
