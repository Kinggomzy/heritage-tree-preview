'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { countdown, spokenDate } from '@/components/ShradhPanel';
import { KINDS, type Kind } from '@/lib/hindu/shradh';

type Data = {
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

export function ShradhCalendar({ treeId }: { treeId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const api = `/api/trees/${encodeURIComponent(treeId)}/shradh`;

  useEffect(() => {
    const controller = new AbortController();
    void fetch(api, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? 'Unable to open the calendar.');
        if (!controller.signal.aborted) setData(body);
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [api]);

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Shradh calendar</span>
      </nav>
      <h1 className="workspace__title">
        Days to <em>remember.</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!data ? (
        <p role="status">{error ? '' : 'Reading the calendar…'}</p>
      ) : (
        <>
          <p className="workspace__lede">
            Today is {data.today.label}, Vikram Samvat {data.today.samvat}. Each person has a yearly
            tithi and a day in Pitru Paksha.
          </p>
          {!data.people.length && (
            <p className="profile-card">
              No one is listed yet. Record the full date of death and, for Hindu family members, the
              religion on their profile.
            </p>
          )}
          <ul className="shradh-dates">
            {data.people.map((person) => (
              <li className="profile-card shradh-date" key={person.handle}>
                <b>{countdown(person.upcoming[0]!.daysAway)}</b>
                <strong>
                  <Link href={`${base}/people/${encodeURIComponent(person.handle)}#shradh`}>
                    {person.name}
                  </Link>
                </strong>
                {person.upcoming.map((item) => (
                  <span key={item.kind}>
                    {KINDS[item.kind]}: {spokenDate(item.date)} ({item.label})
                  </span>
                ))}
                {person.favourites.length > 0 && <small>{person.favourites.join(' · ')}</small>}
              </li>
            ))}
          </ul>
          <section className="profile-card">
            <h2>My reminders</h2>
            <form
              className="profile-fields"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                setSaved('');
                const response = await fetch(api, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    reminders: form.get('reminders') === 'on',
                    whatsapp: form.get('whatsapp'),
                  }),
                }).catch(() => null);
                const body = await response?.json().catch(() => null);
                setSaved(response?.ok ? 'Saved.' : (body?.error ?? 'That could not be saved.'));
              }}
            >
              <label className="merge-check">
                <input type="checkbox" name="reminders" defaultChecked={data.mine.reminders} />{' '}
                Remind me before both Shradh dates of my close family
              </label>
              <label className="auth-field">
                My WhatsApp number (optional)
                <input
                  name="whatsapp"
                  inputMode="tel"
                  placeholder="+91…"
                  defaultValue={data.mine.whatsapp}
                />
                <small>
                  Adding it means you agree to WhatsApp reminders.
                  {!data.whatsappReady && ' WhatsApp sending is not set up on this site yet.'}
                </small>
              </label>
              <button type="submit" className="archive-action">
                Save
              </button>
            </form>
            {saved && <p role="status">{saved}</p>}
          </section>
        </>
      )}
    </main>
  );
}
