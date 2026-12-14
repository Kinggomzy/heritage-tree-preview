'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Pagination, paginate } from '@/components/Pagination';
import { ProfileEditor } from '@/components/ProfileEditor';
import { AUDIENCES, PhotoViewer, takenOn, type PhotoTaken } from '@/components/PhotoViewer';
import { RiteDetails, ShradhPanel, type ShradhData } from '@/components/ShradhPanel';
import { LanguagePicker, useKinLanguage } from '@/components/KinLanguage';
import { Icon } from '@/components/icons';
import type { Relative } from '@/lib/kinship';
import { FIELD, SECTIONS } from '@/lib/profile/catalogue';
import type { Marriage, TimelineItem } from '@/lib/profile/timeline';
import { entrySection, type Entry, type Privacy } from '@/lib/profile/visibility';

type Photo = PhotoTaken & {
  handle: string;
  title: string;
  ofPerson: boolean;
  byPerson: boolean;
  likes: number;
  liked: boolean;
};
type Data = {
  person: { name: string; gender: string; private: boolean };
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

const TABS = ['About', 'Timeline', 'Shradh', 'Family', 'Photos'] as const;
/** Links in reminders open the profile on a chosen section. */
const tabFromAddress = () =>
  TABS.find((name) => `#${name.toLowerCase()}` === globalThis.location?.hash) ?? 'About';
const HIDDEN = 'This part of the profile is not shared with you.';
/** Facts shown in the short introduction beside the details. */
const INTRO = [
  ['occupation', 'card'],
  ['education', 'doc'],
  ['hometown', 'home'],
  ['currentCity', 'pin'],
  ['religion', 'spark'],
  ['gotraMarried', 'spark'],
  ['community', 'users'],
  ['motherTongue', 'quote'],
  ['fatherTongue', 'quote'],
] as const;
/** A steady jewel tone per person for the cover. */
const hueOf = (handle: string) =>
  180 + ([...handle].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 150);

async function send(url: string, init: RequestInit) {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'That did not work. Please try again.');
  return data;
}
const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export function PersonProfile({ treeId, handle }: { treeId: string; handle: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>(tabFromAddress);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null);
  const kin = useKinLanguage();
  const [audience, setAudience] = useState('tree');
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const api = `/api/trees/${encodeURIComponent(treeId)}`;
  const own = `${api}/people/${encodeURIComponent(handle)}/profile`;
  const media = (item: string, part: string) => `${api}/media/${encodeURIComponent(item)}/${part}`;

  useEffect(() => {
    const controller = new AbortController();
    void send(own, { signal: controller.signal })
      .then((result: Data) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [own, version]);

  const act = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await work();
      setVersion((value) => value + 1);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  if (!data)
    return (
      <main className="workspace archive-workspace">
        <p role={error ? 'alert' : 'status'}>{error || 'Opening profile…'}</p>
        {error && <Link href={`${base}/people`}>Back to people</Link>}
      </main>
    );

  const { person, viewer } = data;
  const value = (key: string) => data.entries.find((entry) => entry.key === key)?.value;
  const cover = data.photos?.find((photo) => photo.ofPerson);
  const born = data.events?.find((event) => event.type === 'Birth')?.date;
  const died = data.events?.find((event) => event.type === 'Death')?.date;
  const facts = [
    { icon: 'clock', text: born || died ? `${born || '?'} – ${died || ''}`.trim() : '' },
    { icon: 'home', text: value('hometown') },
    { icon: 'card', text: value('occupation') },
  ] as const;
  const intro = INTRO.flatMap(([key, icon]) => {
    const text = value(key);
    return text ? [{ key, icon, text }] : [];
  });
  const close = data.relatives ?? [];
  const pictures = data.photos ?? [];
  const personLink = (item: string) => `${base}/people/${encodeURIComponent(item)}`;
  const open = (name: (typeof TABS)[number]) => {
    setTab(name);
    setEditing(false);
  };
  const photos = paginate(data.photos ?? [], page, 24);

  async function addPhoto(file: File) {
    await act(async () => {
      const form = new FormData();
      form.set('file', file);
      const result = await send(`${api}/media`, { method: 'POST', body: form });
      const created = Array.isArray(result.media) ? result.media[0] : result.media;
      if (!created?.handle) throw new Error('The photo was uploaded but could not be attached.');
      // Privacy is set before the photo appears on any profile.
      if (audience !== 'tree')
        await send(media(created.handle, 'details'), json('PUT', { audience }));
      await send(
        media(created.handle, 'attachments'),
        json('POST', { type: 'person', recordHandle: handle }),
      );
    });
  }

  return (
    <main
      className="workspace archive-workspace profile"
      style={{ '--hue': hueOf(handle) } as React.CSSProperties}
    >
      <nav aria-label="Breadcrumb" className="archive-breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <Link href={`${base}/people`}>People</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Profile</span>
      </nav>

      <header className="profile-head">
        <div className="profile-cover" aria-hidden="true" />
        <div className="profile-identity">
          <div className="profile-portrait" aria-hidden="true">
            <span>
              {cover ? (
                <Image src={media(cover.handle, 'thumbnail')} alt="" fill unoptimized />
              ) : (
                person.name.charAt(0).toUpperCase()
              )}
            </span>
          </div>
          <div className="profile-name">
            <h1>{person.name}</h1>
            {value('religiousName') && <p>{value('religiousName')}</p>}
            <ul className="profile-facts">
              {facts.map(
                (fact) =>
                  fact.text && (
                    <li key={fact.icon}>
                      <Icon name={fact.icon} size={16} />
                      {fact.text}
                    </li>
                  ),
              )}
            </ul>
            {viewer.isSelf && <span className="profile-badge">This is you</span>}
            {close.length > 0 && (
              <button type="button" className="profile-circle" onClick={() => open('Family')}>
                <span aria-hidden="true">
                  {close.slice(0, 6).map((relative) => (
                    <span className="monogram" key={relative.handle}>
                      {relative.name.charAt(0)}
                    </span>
                  ))}
                </span>
                {close.length} close relatives
              </button>
            )}
          </div>
          <div className="profile-actions">
            {viewer.canEdit && !editing && (
              <button
                type="button"
                className="archive-action"
                onClick={() => {
                  setTab('About');
                  setEditing(true);
                }}
              >
                Edit profile
              </button>
            )}
            <Link
              className="archive-action archive-action--outline"
              href={`${base}/chart?person=${encodeURIComponent(handle)}`}
            >
              Family tree
            </Link>
            <Link
              className="archive-action archive-action--outline"
              href={`${base}/relatives?person=${encodeURIComponent(handle)}`}
            >
              Relatives
            </Link>
            <Link
              className="archive-action archive-action--outline"
              href={`${base}/people/${encodeURIComponent(handle)}/edit`}
            >
              Records
            </Link>
          </div>
        </div>
      </header>

      <div className="profile-bar" role="group" aria-label="Profile sections">
        {TABS.filter((name) => name !== 'Shradh' || data.shradh).map((name) => (
          <button key={name} type="button" aria-pressed={tab === name} onClick={() => open(name)}>
            {name}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}

      {tab === 'About' && editing && (
        <ProfileEditor
          entries={data.entries}
          privacy={data.privacy ?? {}}
          claimed={viewer.claimed}
          marriages={data.marriages ?? []}
          onCancel={() => setEditing(false)}
          onSave={async (entries, privacy) => {
            await send(own, json('PUT', { entries, privacy }));
            setEditing(false);
            setVersion((current) => current + 1);
          }}
        />
      )}
      {tab === 'About' && !editing && (
        <div className="profile-columns">
          <aside aria-label="At a glance">
            {(intro.length > 0 || value('bio')) && (
              <section className="profile-card">
                <h2>Introduction</h2>
                {value('bio') && <p className="profile-bio">{value('bio')}</p>}
                <ul className="profile-intro">
                  {intro.map((item) => (
                    <li key={item.key}>
                      <Icon name={item.icon} size={18} />
                      <span>
                        <small>{FIELD.get(item.key)!.label}</small>
                        {item.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {pictures.length > 0 && (
              <section className="profile-card">
                <div className="profile-card__head">
                  <h2>Photos</h2>
                  <button type="button" className="profile-more" onClick={() => open('Photos')}>
                    See all photos
                  </button>
                </div>
                <ul className="profile-mosaic">
                  {pictures.slice(0, 9).map((photo, index) => (
                    <li key={photo.handle}>
                      <button
                        type="button"
                        className="profile-shot"
                        aria-label={`View ${photo.title || 'photo'}`}
                        onClick={() => setViewing(index)}
                      >
                        <Image
                          src={media(photo.handle, 'thumbnail')}
                          alt=""
                          width={120}
                          height={120}
                          unoptimized
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {close.length > 0 && (
              <section className="profile-card">
                <div className="profile-card__head">
                  <h2>Family</h2>
                  <button type="button" className="profile-more" onClick={() => open('Family')}>
                    See all family
                  </button>
                </div>
                <ul className="profile-mosaic">
                  {close.slice(0, 9).map((relative) => (
                    <li key={relative.handle}>
                      <Link href={personLink(relative.handle)}>
                        <span className="monogram" aria-hidden="true">
                          {relative.name.charAt(0)}
                        </span>
                        {relative.name}
                        <small>{kin.of(relative)}</small>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
          <div>
            {!data.entries.length && (
              <p className="profile-card">
                Nothing to show yet.
                {viewer.canEdit && ' Use Edit profile to add family details.'}
              </p>
            )}
            {data.marriages && data.marriages.length > 0 && (
              <section className="profile-card">
                <h2>{data.marriages.length > 1 ? 'Marriages' : 'Marriage'}</h2>
                <ol className="profile-marriages">
                  {data.marriages.map((marriage, index) => (
                    <li key={marriage.partner.handle}>
                      <Link href={personLink(marriage.partner.handle)}>
                        {marriage.partner.name}
                      </Link>
                      {data.marriages!.length > 1 && index === 0 && (
                        <span className="profile-badge">Most recent</span>
                      )}
                      <span>{[marriage.date, marriage.place].filter(Boolean).join(', ')}</span>
                      {marriage.gotra && <span>Gotra after this marriage: {marriage.gotra}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {SECTIONS.map((section) => {
              const entries = data.entries.filter(
                (entry) =>
                  entrySection(entry) === section.key &&
                  entry.key !== 'bio' &&
                  !FIELD.get(entry.key)?.perMarriage,
              );
              if (!entries.length) return null;
              return (
                <section className="profile-card" key={section.key}>
                  <h2>{section.label}</h2>
                  <dl>
                    {entries.map((entry, index) => (
                      <div key={`${entry.key}-${index}`}>
                        <dt>{FIELD.get(entry.key)?.label ?? entry.label}</dt>
                        <dd>{entry.value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'Timeline' &&
        (!data.events ? (
          <p className="profile-card">{HIDDEN}</p>
        ) : !data.events.length ? (
          <p className="profile-card">No life events are recorded.</p>
        ) : (
          <ol className="profile-timeline">
            {data.events.map((event) => (
              <li className="profile-card" key={event.handle}>
                <strong>{event.type}</strong>
                <span>{[event.date, event.place].filter(Boolean).join(', ')}</span>
                {event.people?.length ? (
                  <p className="timeline-people">
                    {event.people.map((member) => (
                      <Link href={personLink(member.handle)} key={member.handle}>
                        {member.name}
                        {member.relation && <small>{kin.of(member)}</small>}
                      </Link>
                    ))}
                  </p>
                ) : null}
                {event.description && <p>{event.description}</p>}
                <RiteDetails item={event} />
              </li>
            ))}
          </ol>
        ))}

      {tab === 'Shradh' && data.shradh && (
        <ShradhPanel
          data={data.shradh}
          records={(data.events ?? []).filter((item) => item.record)}
          api={`${api}/people/${encodeURIComponent(handle)}/shradh`}
          personLink={personLink}
          onChange={() => setVersion((current) => current + 1)}
        />
      )}

      {tab === 'Family' &&
        (!data.relatives ? (
          <p className="profile-card">{HIDDEN}</p>
        ) : !data.relatives.length ? (
          <p className="profile-card">No family connections are recorded.</p>
        ) : (
          <>
            <LanguagePicker />
            <ul className="kin-grid">
              {data.relatives.map((relative) => (
                <li key={relative.handle} className={`kin-card kin-card--${relative.gender}`}>
                  <strong>{kin.of(relative)}</strong>
                  <Link href={`${base}/people/${encodeURIComponent(relative.handle)}`}>
                    {relative.name}
                  </Link>
                  <small>{relative.path}</small>
                </li>
              ))}
            </ul>
          </>
        ))}

      {tab === 'Photos' &&
        (!data.photos ? (
          <p className="profile-card">{HIDDEN}</p>
        ) : (
          <>
            {viewer.canAddPhoto && (
              <label className="kin-language">
                Who can see new photos
                <select value={audience} onChange={(event) => setAudience(event.target.value)}>
                  {AUDIENCES.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {viewer.canAddPhoto && (
              <label className="archive-action profile-upload">
                <Icon name="upload" size={18} /> Add a photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void addPhoto(file);
                    event.target.value = '';
                  }}
                />
              </label>
            )}
            {(
              [
                ['Photos of this person', (photo: Photo) => photo.ofPerson],
                ['Added by this person', (photo: Photo) => photo.byPerson && !photo.ofPerson],
              ] as const
            ).map(([title, belongs]) => {
              const list = photos.items.filter(belongs);
              if (!list.length) return null;
              return (
                <section key={title}>
                  <h2>{title}</h2>
                  <ul className="profile-photos">
                    {list.map((photo) => (
                      <li className="profile-card" key={photo.handle}>
                        <button
                          type="button"
                          className="profile-shot"
                          aria-label={`View ${photo.title || 'photo'}`}
                          onClick={() => setViewing(pictures.indexOf(photo))}
                        >
                          <Image
                            src={media(photo.handle, 'thumbnail')}
                            alt={photo.title || `Photo of ${person.name}`}
                            width={240}
                            height={240}
                            unoptimized
                          />
                        </button>
                        {photo.title && <span>{photo.title}</span>}
                        {takenOn(photo) && <small>Taken {takenOn(photo)}</small>}
                        <button
                          type="button"
                          className="profile-like"
                          aria-pressed={photo.liked}
                          aria-label={`Like this photo, ${photo.likes} so far`}
                          disabled={busy}
                          onClick={() =>
                            void act(() => send(media(photo.handle, 'like'), { method: 'POST' }))
                          }
                        >
                          <span aria-hidden="true">{photo.liked ? '♥' : '♡'}</span>
                          {photo.likes}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {!data.photos.length && <p className="profile-card">No photos yet.</p>}
            <Pagination
              page={photos.page}
              pageCount={photos.pageCount}
              onPage={setPage}
              label="Photo pages"
            />
          </>
        ))}
      {data.link && (
        <div className="profile-link auth-field">
          <label htmlFor="profile-member">Member account for this person</label>
          <select
            id="profile-member"
            disabled={busy}
            value={data.link.userId ?? ''}
            onChange={(event) => {
              const userId = event.target.value || null;
              if (
                !userId &&
                !window.confirm(
                  'Unlink this member? Details they restricted are removed from the profile.',
                )
              )
                return;
              void act(() => send(own, json('PATCH', { userId })));
            }}
          >
            <option value="">Not linked</option>
            {data.link.members.map((member) => (
              <option
                value={member.userId}
                key={member.userId}
                disabled={Boolean(data.link!.userId) && member.userId !== data.link!.userId}
              >
                {member.name}
              </option>
            ))}
          </select>
          <small>A linked member controls what this profile shows. You cannot override it.</small>
        </div>
      )}

      {viewing !== null && pictures[viewing] && (
        <PhotoViewer
          photos={pictures}
          index={viewing}
          name={person.name}
          source={(item) => media(item, 'file')}
          busy={busy}
          onIndex={setViewing}
          onLike={(item) => void act(() => send(media(item, 'like'), { method: 'POST' }))}
          onDetails={(item, details) =>
            void act(() => send(media(item, 'details'), json('PUT', details)))
          }
          onClose={() => setViewing(null)}
        />
      )}
    </main>
  );
}
