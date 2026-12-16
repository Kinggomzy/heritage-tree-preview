// Public listing checks against a running local stack with demo data.
// Usage: node scripts/qa/public-api.mjs   (restores everything it changes)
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
  return async (method, body) => {
    const reply = await fetch(`${BASE}/api/trees/1/public`, {
      method,
      headers: { cookie, origin: BASE, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: reply.status, data: await reply.json().catch(() => ({})) };
  };
}
const page = async (slug) => {
  const reply = await fetch(`${BASE}/trees/${slug}`);
  return {
    status: reply.status,
    html: await reply.text(),
    robots: reply.headers.get('x-robots-tag'),
  };
};

const owner = await login('owner');
const editor = await login('editor');
const viewer = await login('viewer');

const start = (await owner('GET')).data;
check('owner can read the listing settings', start.canList === true && Array.isArray(start.people));
check('editor can see people but not list', (await editor('GET')).data.canList === false);
check('viewer sees no people', (await viewer('GET')).data.people?.length === 0);
check('editor cannot list the tree', (await editor('PATCH', { listed: true })).status === 403);
check(
  'viewer cannot choose levels',
  (await viewer('PUT', { handle: 'x', level: 'public' })).status === 403,
);
check(
  'a bad tagline is refused',
  (await owner('PATCH', { tagline: 'x'.repeat(141) })).status === 422,
);

const parts = (p) => p.name.split(' ');
// The public page carries each shown person as first_name plus surname in its page data.
const needle = (p) =>
  `first_name\\":\\"${parts(p)[0]}\\",\\"surname_list\\":[{\\"surname\\":\\"${parts(p).slice(1).join(' ')}`;
const unique = (p) => start.people.filter((q) => q.name === p.name).length === 1;
const living = start.people.find((p) => p.died === null && !p.markedPrivate && unique(p));
const dead = start.people.find(
  (p) => p.died !== null && !p.markedPrivate && p.chosen === null && unique(p),
);
check('the demo has living and deceased people with unique names', Boolean(living && dead));
const named = (html, p) => html.includes(needle(p));

await owner('PATCH', { listed: true, tagline: 'QA line' });
let shown = await page('demo-heritage');
check('a listed tree opens', shown.status === 200, shown.status);
check(
  'public pages are not indexed',
  /noindex/.test(shown.html) || /noindex/.test(shown.robots ?? ''),
);
check('a deceased person shows by name by default', named(shown.html, dead));
check('a living person shows only as a private member by default', !named(shown.html, living));
check('private members are present', shown.html.includes('Private member'));
const personPage = async (p) =>
  (await fetch(`${BASE}/trees/demo-heritage/people/${p.handle}`)).status;
check('a person shown by name has a page', (await personPage(dead)) === 200);
check('a private member has no page', (await personPage(living)) === 404);
await owner('PUT', { handle: dead.handle, level: 'hidden' });
check('a hidden person has no page', (await personPage(dead)) === 404);
const after = (await owner('GET')).data.people.find((p) => p.handle === dead.handle);
check('hiding is saved', after.chosen === 'hidden' && after.shown === 'hidden');
await owner('PUT', { handle: living.handle, level: 'public' });
check(
  'a living person can be made public by choice',
  (await owner('GET')).data.people.find((p) => p.handle === living.handle).shown === 'public',
);
check(
  'an unknown person is refused',
  (await owner('PUT', { handle: 'nobody', level: 'public' })).status === 404,
);
check(
  'a bad level is refused',
  (await owner('PUT', { handle: dead.handle, level: 'everyone' })).status === 422,
);

shown = await page('demo-heritage');
check('the hidden person is not in the public page', !named(shown.html, dead));
check('the chosen living person now is', named(shown.html, living));

const wasFeatured = start.featured === true;
const asked = (await owner('PATCH', { requestFeature: true })).data;
// A featured tree has nothing left to ask for, so the request is dropped.
check(
  'an owner can ask to be featured',
  asked.featured === wasFeatured && asked.featureRequested === !wasFeatured,
);
check('an editor cannot ask', (await editor('PATCH', { requestFeature: true })).status === 403);
check(
  'a bad request value is refused',
  (await owner('PATCH', { requestFeature: 'yes' })).status === 422,
);
check('the request is shown back', (await owner('GET')).data.featureRequested === !wasFeatured);
check(
  'withdrawing works',
  (await owner('PATCH', { requestFeature: false })).data.featureRequested === false,
);
await owner('PATCH', { requestFeature: true });
await owner('PATCH', { listed: false });
const cleared = (await owner('GET')).data;
check(
  'unlisting clears the request and featuring',
  cleared.featureRequested === false && cleared.featured === false,
);
await owner('PATCH', { listed: true });
await owner('PUT', { handle: dead.handle, level: null });
await owner('PUT', { handle: living.handle, level: null });
await owner('PATCH', { listed: false });
check('an unlisted tree is gone', (await page('demo-heritage')).status === 404);
check('an unknown tree is gone', (await page('no-such-tree')).status === 404);
const restored = (await owner('GET')).data;
check(
  'settings are restored',
  restored.listed === false && restored.people.every((p) => p.chosen === null),
);
console.log(`${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
