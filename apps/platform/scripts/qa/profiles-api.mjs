// Privacy and like checks against a running local stack with demo data.
// Usage: node scripts/qa/profiles-api.mjs
import { readFileSync } from 'node:fs';

const BASE = 'http://localhost:3000';
const { password } = JSON.parse(
  readFileSync(new URL('../../.cache/demo/credentials.json', import.meta.url), 'utf8'),
);
let failed = 0;
let passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++;
  else {
    failed++;
    console.log('FAIL', name, detail);
  }
};

async function login(name) {
  const response = await fetch(`${BASE}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE },
    body: JSON.stringify({ email: `${name}@demo.genealogy.invalid`, password }),
  });
  const cookie = response.headers
    .getSetCookie()
    .map((item) => item.split(';')[0])
    .join('; ');
  const call = async (method, path, body, origin = BASE) => {
    const reply = await fetch(`${BASE}/api/trees/1/${path}`, {
      method,
      headers: { cookie, origin, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: reply.status, data: await reply.json().catch(() => ({})) };
  };
  const session = await fetch(`${BASE}/api/auth/get-session`, { headers: { cookie } }).then((r) =>
    r.json(),
  );
  return { call, userId: session.user.id };
}

const owner = await login('owner');
const editor = await login('editor');
const viewer = await login('viewer');

const people = (await owner.call('GET', 'people?view=compact')).data.people.filter(
  (person) => !person.private,
);
let chosen;
for (const person of people) {
  const reply = await owner.call('GET', `people/${person.handle}/profile`);
  if (reply.data.viewer && !reply.data.viewer.claimed && reply.data.photos?.length) {
    chosen = person.handle;
    break;
  }
}
chosen ??= people[0].handle;
const path = `people/${chosen}/profile`;
const before = (await owner.call('GET', path)).data;
const keys = async (who) =>
  (await who.call('GET', path)).data.entries
    ?.map((entry) => entry.label ?? entry.key)
    .sort()
    .join(',');

const entries = [
  { key: 'religion', value: 'Hinduism' },
  { key: 'gotra', value: 'Vatsa' },
  { key: 'hometown', value: 'Pune' },
  { key: 'phone', value: '000' },
  { key: 'custom', label: 'Family seal', value: 'Lotus', level: 'me' },
];
check(
  'owner saves an unclaimed profile',
  (await owner.call('PUT', path, { entries })).status === 200,
);
check('viewer cannot edit', (await viewer.call('PUT', path, { entries: [] })).status === 403);
check(
  'foreign origin refused',
  (await owner.call('PUT', path, { entries: [] }, 'https://example.com')).status === 403,
);
check(
  'bad field refused',
  (await owner.call('PUT', path, { entries: [{ key: 'x', value: 'y' }] })).status === 422,
);
check('viewer sees only shared sections', (await keys(viewer)) === 'hometown', await keys(viewer));
check(
  'editor sees an unclaimed profile',
  (await editor.call('GET', path)).data.entries.length === 5,
);
const hidden = (await viewer.call('GET', 'directory')).data.people.find(
  (item) => item.handle === chosen,
);
check(
  'directory hides restricted values',
  hidden && hidden.entries.every((entry) => entry.key === 'hometown'),
  JSON.stringify(hidden),
);

check(
  'viewer cannot link members',
  (await viewer.call('PATCH', path, { userId: viewer.userId })).status === 403,
);
check(
  'owner links the viewer',
  (await owner.call('PATCH', path, { userId: viewer.userId })).status === 200,
);
check('linked member sees everything', (await viewer.call('GET', path)).data.entries.length === 5);
check(
  'owner can no longer see restricted entries',
  !(await keys(owner)).match(/Family seal|phone|gotra/),
  await keys(owner),
);
check('owner can no longer edit', (await owner.call('PUT', path, { entries: [] })).status === 403);
const mine = { entries, privacy: { lineage: 'tree', events: 'me', photos: 'tree' } };
check('member changes own privacy', (await viewer.call('PUT', path, mine)).status === 200);
const seen = (await owner.call('GET', path)).data;
check(
  'shared section appears',
  seen.entries.some((entry) => entry.key === 'gotra'),
);
check('hidden events are withheld', seen.events === null);
check('owner gets no privacy settings', seen.privacy === undefined);

const photo = seen.photos?.[0];
if (photo) {
  const like = () => viewer.call('POST', `media/${photo.handle}/like`);
  const first = (await like()).data;
  const second = (await like()).data;
  check(
    'like toggles on and off',
    first.liked !== second.liked && Math.abs(first.likes - second.likes) === 1,
    JSON.stringify([first, second]),
  );
} else console.log('note: no photo available for the like check');
check(
  'unknown photo cannot be liked',
  (await viewer.call('POST', 'media/nothing/like')).status === 404,
);

check(
  'unlink removes restricted entries',
  (await owner.call('PATCH', path, { userId: null })).status === 200,
);
check(
  'nothing private survives unlinking',
  !(await keys(owner)).match(/Family seal|phone/),
  await keys(owner),
);
// The "close family" level opens for a linked relative and for nobody else.
const relative = (await owner.call('GET', path)).data.relatives?.[0];
if (relative) {
  const theirs = `people/${relative.handle}/profile`;
  await owner.call('PUT', path, { entries });
  await owner.call('PATCH', theirs, { userId: viewer.userId });
  check(
    'a close relative sees family-level details',
    (await keys(viewer)).includes('gotra'),
    await keys(viewer),
  );
  check(
    'a close relative still cannot see contact details',
    !(await keys(viewer)).match(/phone|Family seal/),
  );
  await owner.call('PATCH', theirs, { userId: null });
}
await owner.call('PUT', path, { entries: before.entries ?? [], privacy: before.privacy ?? {} });
console.log(`${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
