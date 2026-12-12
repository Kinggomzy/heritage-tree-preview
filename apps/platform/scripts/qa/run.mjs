/**
 * Black-box QA suite for the local demo stack (module, integration, regression
 * and security checks). Requires `pnpm demo:seed` data.
 *
 *   node scripts/qa/run.mjs            # against http://localhost:3000
 *
 * Creates temporary records in the demo tree and removes them again.
 */
import { readFile, writeFile } from 'node:fs/promises';

const BASE = process.env.QA_BASE_URL ?? 'http://localhost:3000';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE))
  throw new Error('The QA suite only runs against a local development host.');

const journal = JSON.parse(
  await readFile(new URL('../../.cache/demo/credentials.json', import.meta.url), 'utf8'),
);
const results = [];
const serverErrors = [];
const timings = new Map();

async function call(jar, method, path, { body, form, headers = {}, origin = BASE } = {}) {
  const request = { method, headers: { ...headers }, redirect: 'manual' };
  if (origin) request.headers.origin = origin;
  if (jar?.size) request.headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  if (form) request.body = form;
  else if (body !== undefined) {
    request.headers['content-type'] = 'application/json';
    request.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const started = performance.now();
  const response = await fetch(BASE + path, request);
  const bytes = Buffer.from(await response.arrayBuffer());
  const ms = Math.round(performance.now() - started);
  for (const line of response.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const at = pair.indexOf('=');
    const value = pair.slice(at + 1);
    if (value) jar?.set(pair.slice(0, at), value);
    else jar?.delete(pair.slice(0, at));
  }
  const text = bytes.toString('utf8');
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  if (response.status >= 500)
    serverErrors.push(`${method} ${path} -> ${response.status} ${text.slice(0, 160)}`);
  timings.set(`${method} ${path.replace(/[0-9a-f]{20,}/g, ':h')}`, ms);
  return { status: response.status, json, text, bytes, headers: response.headers, ms };
}

function check(id, name, pass, detail = '') {
  results.push({ id, name, pass: Boolean(pass), detail: pass ? '' : String(detail).slice(0, 240) });
}
const is = (response, ...codes) => codes.includes(response.status);
const show = (response) => `${response.status} ${response.text.slice(0, 160)}`;

async function signIn(key, password = journal.password) {
  const jar = new Map();
  const response = await call(jar, 'POST', '/api/auth/sign-in/email', {
    body: { email: `${key}@demo.genealogy.invalid`, password },
  });
  return { jar, response };
}

// ---------- identity and session ----------
const sessions = {};
for (const key of ['owner', 'administrator', 'editor', 'contributor', 'viewer', 'empty']) {
  const { jar, response } = await signIn(key);
  check('T01-02', `sign in as ${key}`, is(response, 200) && jar.size, show(response));
  sessions[key] = jar;
}
const { owner, administrator, editor, contributor, viewer, empty } = sessions;
{
  const wrong = await signIn('owner', 'not-the-password');
  check('T04-03', 'wrong password rejected', is(wrong.response, 401), show(wrong.response));
  const unverified = await signIn('unverified');
  check(
    'T04-04',
    'unverified account cannot sign in',
    is(unverified.response, 401, 403),
    show(unverified.response),
  );
  const raw = await fetch(`${BASE}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE },
    body: JSON.stringify({ email: 'viewer@demo.genealogy.invalid', password: journal.password }),
  });
  const cookie = raw.headers.getSetCookie().join(';');
  check(
    'T04-01',
    'session cookie is HttpOnly and SameSite',
    /HttpOnly/i.test(cookie) && /SameSite=(Lax|Strict)/i.test(cookie),
    cookie.replace(/=[^;]+/, '=…'),
  );
  const temp = await signIn('viewer');
  const stolen = new Map(temp.jar);
  await call(temp.jar, 'POST', '/api/auth/sign-out', { body: {} });
  const after = await call(stolen, 'GET', '/api/trees');
  check('T04-02', 'signed-out session cookie is revoked', is(after, 401), show(after));
  const known = await call(new Map(), 'POST', '/api/auth/request-password-reset', {
    body: { email: 'viewer@demo.genealogy.invalid', redirectTo: '/reset-password' },
  });
  const unknown = await call(new Map(), 'POST', '/api/auth/request-password-reset', {
    body: { email: 'nobody@demo.genealogy.invalid', redirectTo: '/reset-password' },
  });
  check(
    'T04-03',
    'password reset does not reveal accounts',
    known.status === unknown.status && known.text === unknown.text,
    `${show(known)} | ${show(unknown)}`,
  );
  const badReset = await call(new Map(), 'POST', '/api/auth/reset-password', {
    body: { token: 'bogus', newPassword: 'Another-pass-12345' },
  });
  check('T04-03', 'bogus reset token rejected', is(badReset, 400, 401, 403), show(badReset));
}

// ---------- trees visible per account ----------
const mine = await call(owner, 'GET', '/api/trees');
check('T01-05', 'owner lists trees', is(mine, 200), show(mine));
const T = '/api/trees/1';

// ---------- anonymous and cross-tree access ----------
const readRoutes = [
  '',
  '/people',
  '/families',
  '/relationships',
  '/search?q=a',
  '/media',
  '/members',
  '/history',
  '/duplicates',
  '/backups',
  '/gedcom',
  '/records/event',
  '/records/place',
  '/records/source',
  '/records/citation',
  '/relationship-types',
  `/people/${journal.report?.focusPerson ?? 'b06e0124edccb4fe325fb9ff64ff6c72'}`,
];
for (const route of readRoutes) {
  const anon = await call(new Map(), 'GET', T + route);
  check(
    'T04-05',
    `anonymous blocked: GET ${route || '/'}`,
    is(anon, 401, 403, 404, 405),
    show(anon),
  );
  const outsider = await call(empty, 'GET', T + route);
  check(
    'T04-05',
    `other tenant blocked: GET ${route || '/'}`,
    is(outsider, 401, 403, 404, 405),
    show(outsider),
  );
}
const personBody = {
  gender: 2,
  primary_name: { first_name: 'Qa', surname_list: [{ surname: 'Tester' }] },
};
const mutations = [
  ['POST', '/people', personBody],
  ['POST', '/families', {}],
  ['POST', '/members', { email: 'x@demo.genealogy.invalid', role: 'viewer' }],
  ['POST', '/backups', {}],
  ['POST', '/gedcom/export', {}],
  ['PATCH', '', { action: 'rename', name: 'Hijacked' }],
  ['DELETE', '', { action: 'delete', confirmName: 'x' }],
  ['DELETE', '/media', { handle: 'x' }],
  ['POST', '/records/source', { title: 'x' }],
];
for (const [method, route, body] of mutations) {
  for (const [label, jar] of [
    ['anonymous', new Map()],
    ['other tenant', empty],
    ['viewer', viewer],
  ]) {
    const response = await call(jar, method, T + route, { body });
    check(
      'T04-06',
      `${label} cannot ${method} ${route || '/'}`,
      is(response, 401, 403, 404, 405),
      show(response),
    );
  }
}
for (const [label, jar] of [
  ['contributor', contributor],
  ['editor', editor],
]) {
  for (const [method, route, body] of mutations.filter(([, r]) =>
    ['/members', '/backups', '/gedcom/export', ''].includes(r),
  )) {
    const response = await call(jar, method, T + route, { body });
    check(
      'T04-06',
      `${label} cannot ${method} ${route || '/'}`,
      is(response, 401, 403, 404, 405),
      show(response),
    );
  }
}
{
  const suspended = await signIn('suspended');
  const response = await call(suspended.jar, 'GET', '/api/trees/4/people');
  check(
    'T04-06',
    'suspended account/workspace blocked',
    is(response, 401, 403, 404, 409),
    show(response),
  );
}

// ---------- cross-site request forgery ----------
{
  const evil = await call(owner, 'POST', `${T}/records/source`, {
    body: { title: 'csrf probe' },
    origin: 'https://genealogy.evil.example',
  });
  check('T04-10', 'foreign Origin cannot mutate tree data', is(evil, 403), show(evil));
  if (evil.status === 201)
    await call(owner, 'DELETE', `${T}/records/source/${evil.json?.record?.handle}`);
  const invite = await call(owner, 'POST', '/api/subscription', {
    body: {},
    origin: 'https://evil.example',
  });
  check(
    'T04-10',
    'foreign Origin cannot post subscription requests',
    is(invite, 403),
    show(invite),
  );
}

// ---------- genealogy journeys ----------
const made = { people: [], families: [] };
const create = async (jar, path, body) => call(jar, 'POST', T + path, { body });
for (const name of ['Parent', 'Partner', 'Child']) {
  const response = await create(editor, '/people', {
    gender: name === 'Partner' ? 1 : 0,
    primary_name: { first_name: `Qa${name}`, surname_list: [{ surname: 'Regression' }] },
  });
  check('T01-06', `editor creates ${name}`, is(response, 201), show(response));
  if (response.json?.person?.handle) made.people.push(response.json.person.handle);
}
const [parent, partner, child] = made.people;
if (child) {
  const family = await create(editor, '/families', {
    father_handle: parent,
    mother_handle: partner,
    child_ref_list: [{ ref: child }],
  });
  check('T02-05', 'create family with child', is(family, 201), show(family));
  if (family.json?.family?.handle) made.families.push(family.json.family.handle);
  const same = await create(editor, '/families', { father_handle: parent, mother_handle: parent });
  check('T01-06', 'same person twice as parent rejected', is(same, 422), show(same));
  const profile = await call(editor, 'GET', `${T}/people/${child}`);
  check('T01-06', 'read person profile', is(profile, 200), show(profile));
  const relation = await call(editor, 'POST', `${T}/relationships`, {
    body: { first: parent, second: child },
  });
  check('T01-06', 'calculate relationship', is(relation, 200), show(relation));
  const found = await call(editor, 'GET', `${T}/search?q=QaChild`);
  check(
    'T01-10',
    'search finds new person',
    is(found, 200) && /QaChild|Regression/.test(found.text),
    show(found),
  );
  const chart = await create(owner, '/fan-chart', { person: child, generations: 4 });
  check('T01-07', 'fan chart job starts', is(chart, 200, 201, 202), show(chart));
}
let sourceHandle;
for (const [type, body] of [
  ['event', { type: 'Birth', description: 'QA event' }],
  ['place', { name: { value: 'QA Town' } }],
  ['source', { title: 'QA Source' }],
  ['citation', { page: 'QA page' }],
]) {
  if (type === 'citation') body.source_handle = sourceHandle;
  const response = await create(owner, `/records/${type}`, body);
  check('T01-08', `create ${type}`, is(response, 201), show(response));
  const handle = response.json?.record?.handle;
  if (type === 'source') sourceHandle = handle;
  if (handle) {
    const read = await call(owner, 'GET', `${T}/records/${type}/${handle}`);
    check('T01-08', `read ${type}`, is(read, 200), show(read));
  }
}
for (const q of [
  "' OR 1=1--",
  '%00',
  '../../etc/passwd',
  '<img src=x onerror=1>',
  'अनन्या',
  'a'.repeat(600),
]) {
  const response = await call(owner, 'GET', `${T}/search?q=${encodeURIComponent(q)}`);
  check(
    'T04-12',
    `hostile search input handled (${q.slice(0, 20)})`,
    response.status < 500,
    show(response),
  );
}
for (const bad of ['..%2F..%2Fetc%2Fpasswd', 'nonexistent-handle', '%2e%2e']) {
  const response = await call(owner, 'GET', `${T}/media/${bad}/file`);
  check(
    'T04-16',
    `traversal handle refused (${bad})`,
    response.status >= 400 && response.status < 500,
    show(response),
  );
}
for (const [method, path] of [
  ['POST', `${T}/people`],
  ['POST', `${T}/families`],
  ['POST', `${T}/members`],
  ['POST', '/api/trees'],
  ['POST', '/api/subscription'],
  ['POST', `${T}/gedcom/export`],
  ['PATCH', T],
]) {
  const response = await call(owner, method, path, { body: '{not json' });
  check(
    'T01-18',
    `malformed JSON on ${method} ${path} is a client error`,
    response.status < 500 && response.status !== 201,
    show(response),
  );
}

// ---------- media ----------
{
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpcxgAAAABJRU5ErkJggg==',
    'base64',
  );
  const upload = async (jar, data, name, type) => {
    const form = new FormData();
    form.set('file', new Blob([data], { type }), name);
    return call(jar, 'POST', `${T}/media`, { form });
  };
  const ok = await upload(
    editor,
    Buffer.concat([png, Buffer.from(String(Date.now()))]),
    'qa.png',
    'image/png',
  );
  check('T01-09', 'editor uploads an image', is(ok, 201), show(ok));
  const handle = ok.json?.media?.handle;
  if (handle) {
    const file = await call(editor, 'GET', `${T}/media/${handle}/file`);
    check(
      'T02-06',
      'download is an attachment with nosniff',
      is(file, 200) &&
        /attachment/.test(file.headers.get('content-disposition') ?? '') &&
        file.headers.get('x-content-type-options') === 'nosniff',
      show(file),
    );
    const thumb = await call(editor, 'GET', `${T}/media/${handle}/thumbnail`);
    check('T01-09', 'thumbnail renders', is(thumb, 200), show(thumb));
    const outsider = await call(empty, 'GET', `${T}/media/${handle}/file`);
    check(
      'T04-17',
      'other tenant cannot download media',
      is(outsider, 401, 403, 404),
      show(outsider),
    );
    const removed = await call(owner, 'DELETE', `${T}/media`, { body: { handle } });
    check('T01-09', 'owner deletes media', is(removed, 200, 204), show(removed));
  }
  for (const [name, type, data] of [
    ['x.svg', 'image/svg+xml', '<svg onload="alert(1)"/>'],
    ['x.html', 'text/html', '<script>1</script>'],
    ['fake.png', 'image/png', '<html><script>1</script></html>'],
  ]) {
    const response = await upload(editor, data, name, type);
    check('T04-15', `rejects ${name}`, is(response, 413, 415, 422), show(response));
    if (response.json?.media?.handle)
      await call(owner, 'DELETE', `${T}/media`, { body: { handle: response.json.media.handle } });
  }
  const foreign = await call(editor, 'POST', `${T}/media`, {
    form: new FormData(),
    origin: 'https://evil.example',
  });
  check('T04-10', 'foreign Origin cannot upload media', is(foreign, 403), show(foreign));
  const large = await upload(
    editor,
    Buffer.concat([png, Buffer.alloc(9 * 1024 * 1024), Buffer.from(String(Date.now()))]),
    'large.png',
    'image/png',
  );
  check('T02-06', 'a 9 MB upload survives intact', is(large, 201), show(large));
  if (large.json?.media?.handle)
    await call(owner, 'DELETE', `${T}/media`, { body: { handle: large.json.media.handle } });
  const big = await upload(editor, Buffer.alloc(11 * 1024 * 1024), 'big.png', 'image/png');
  check('T04-15', 'rejects oversize upload', is(big, 413, 415, 422), show(big));
}

// ---------- privacy ----------
{
  const asOwner = await call(owner, 'GET', `${T}/people`);
  const asViewer = await call(viewer, 'GET', `${T}/people`);
  const privates = (asOwner.json?.people ?? asOwner.json?.records ?? []).filter((p) => p.private);
  const leaked = privates.filter((p) => asViewer.text.includes(p.handle));
  check(
    'T04-08',
    `viewer sees no private people (${privates.length} private in sample)`,
    is(asViewer, 200) && !leaked.length,
    leaked.map((p) => p.handle).join(','),
  );
  for (const person of privates.slice(0, 3)) {
    const direct = await call(viewer, 'GET', `${T}/people/${person.handle}`);
    check('T04-08', 'viewer cannot open a private profile', is(direct, 403, 404), show(direct));
  }
  const exported = await create(viewer, '/gedcom/export', { privateRecords: true });
  check('T04-09', 'viewer cannot export', is(exported, 403), show(exported));
}

// ---------- GEDCOM, backups, invitations ----------
{
  const exported = await create(owner, '/gedcom/export', { living: 'IncludeAll' });
  check('T01-13', 'owner starts GEDCOM export', is(exported, 200, 201, 202), show(exported));
  const gedcom =
    '0 HEAD\n1 GEDC\n2 VERS 5.5.1\n2 FORM LINEAGE-LINKED\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Qa /Import/\n1 SEX F\n0 TRLR\n';
  const form = new FormData();
  form.set('file', new Blob([gedcom]), 'qa.ged');
  form.set('dryRun', 'true');
  const imported = await call(owner, 'POST', `${T}/gedcom/import`, { form });
  check('T02-05', 'GEDCOM import preview', is(imported, 200, 201, 202), show(imported));
  const wrong = new FormData();
  wrong.set('file', new Blob(['not gedcom']), 'qa.exe');
  const refused = await call(owner, 'POST', `${T}/gedcom/import`, { form: wrong });
  check('T01-13', 'non-GEDCOM file refused', is(refused, 415, 422), show(refused));
  const backup = await create(owner, '/backups', { includeUsers: false });
  check('T01-14', 'owner starts a backup', is(backup, 200, 201, 202, 409, 429), show(backup));
}
{
  const email = `qa-invite-${Date.now()}@demo.genealogy.invalid`;
  const invite = await create(owner, '/members', { email, role: 'viewer' });
  check('T02-03', 'owner invites a collaborator', is(invite, 200, 201, 409), show(invite));
  const list = await call(owner, 'GET', `${T}/members`);
  const pending = list.json?.invitations?.find((item) => item.email === email);
  if (invite.status < 300) check('T02-03', 'invitation is listed', pending, show(list));
  if (pending) {
    const stranger = await call(empty, 'POST', `/api/invitations/${pending.id}`, {
      body: { action: 'accept' },
    });
    check(
      'T04-04',
      'another account cannot accept the invitation',
      is(stranger, 403, 404),
      show(stranger),
    );
    const cancel = await call(owner, 'DELETE', `${T}/members`, {
      body: { invitationId: pending.id },
    });
    check('T03-07', 'owner cancels the invitation', is(cancel, 200, 204), show(cancel));
  }
  const escalate = await create(administrator, '/members', {
    email,
    role: 'owner',
    privateAccessAcknowledged: true,
  });
  check('T04-06', 'administrator cannot invite an owner', is(escalate, 403, 422), show(escalate));
}

// ---------- duplicate merge, undo, backup restore preview, CMS publishing ----------
async function waitJob(path, job, jar) {
  let current = job;
  for (let i = 0; i < 60 && current?.state === 'processing'; i++) {
    await new Promise((done) => setTimeout(done, 2000));
    const response = await call(jar, 'GET', `${path}?ticket=${encodeURIComponent(current.ticket)}`);
    if (response.status !== 200) return { state: 'error', detail: show(response) };
    current = response.json?.job;
  }
  return current;
}
{
  const twin = {
    gender: 1,
    primary_name: { first_name: 'QaTwin', surname_list: [{ surname: 'Merge' }] },
  };
  const first = (await create(owner, '/people', twin)).json?.person?.handle;
  const second = (await create(owner, '/people', twin)).json?.person?.handle;
  const scan = await call(owner, 'GET', `${T}/duplicates`);
  check('T01-10', 'duplicate scan runs', is(scan, 200), show(scan));
  const review = await create(owner, '/duplicates', {
    action: 'review',
    primaryHandle: first,
    duplicateHandle: second,
  });
  check('T03-10', 'duplicate review', is(review, 200), show(review));
  const ticket = review.json?.review?.ticket;
  if (ticket) {
    const merge = await create(owner, '/duplicates', { action: 'merge', confirmed: true, ticket });
    check('T03-10', 'confirmed merge', is(merge, 200, 202), show(merge));
    await new Promise((done) => setTimeout(done, 4000));
    const gone = await call(owner, 'GET', `${T}/people/${second}`);
    check('T03-10', 'duplicate record removed after merge', is(gone, 404), show(gone));
  }
  if (first) await call(owner, 'DELETE', `${T}/people/${first}`);
  if (second) await call(owner, 'DELETE', `${T}/people/${second}`);
  const history = await call(owner, 'GET', `${T}/history`);
  const items = history.json?.transactions ?? history.json?.history ?? history.json?.items ?? [];
  const latest = items[0]?.id ?? items[0]?.connection_id;
  check('T01-12', 'history lists transactions', latest !== undefined, history.text.slice(0, 200));
  if (latest !== undefined) {
    const preview = await create(owner, `/history/${latest}/undo`, { action: 'preview' });
    check('T03-11', 'undo preview', is(preview, 200, 409, 422), show(preview));
  }
}
{
  const started = await create(owner, '/backups', { includeUsers: false });
  const job = await waitJob(`${T}/backups/job`, started.json?.job, owner);
  const list = await call(owner, 'GET', `${T}/backups`);
  const backups = list.json?.backups ?? [];
  check(
    'T02-09',
    'backup is created and listed',
    job?.state !== 'error' && backups.length,
    `${job?.detail ?? ''} ${list.text.slice(0, 150)}`,
  );
  const backupId = backups[0]?.id ?? backups[0]?.backupId ?? backups[0]?.filename;
  if (backupId) {
    const file = await call(owner, 'GET', `${T}/backups/${encodeURIComponent(backupId)}/download`);
    check('T03-12', 'backup downloads', is(file, 200) && file.bytes.length > 1000, show(file));
    const denied = await call(
      viewer,
      'GET',
      `${T}/backups/${encodeURIComponent(backupId)}/download`,
    );
    check('T04-22', 'viewer cannot download a backup', is(denied, 403, 404), show(denied));
    const preview = await call(owner, 'PATCH', `${T}/backups`, {
      body: { backupId, dryRun: true },
    });
    check('T07-11', 'restore preview (dry run)', is(preview, 200, 202), show(preview));
    const done = await waitJob(`${T}/backups/job`, preview.json?.job, owner);
    check(
      'T07-11',
      'restore preview completes',
      done && done.state !== 'error',
      done?.detail ?? '',
    );
    const unconfirmed = await call(owner, 'PATCH', `${T}/backups`, {
      body: { backupId, dryRun: false },
    });
    check(
      'T01-14',
      'restore without confirmation refused',
      is(unconfirmed, 409, 422),
      show(unconfirmed),
    );
  }
}
{
  const admin = new Map();
  await call(admin, 'POST', '/api/users/login', {
    body: { email: 'admin@demo.genealogy.invalid', password: journal.password },
  });
  const question = `QA question ${Date.now()}`;
  const added = await call(admin, 'POST', '/api/faqs', {
    body: {
      question,
      category: 'general',
      order: 999,
      answer: {
        root: {
          type: 'root',
          version: 1,
          format: '',
          indent: 0,
          direction: null,
          children: [
            {
              type: 'paragraph',
              version: 1,
              format: '',
              indent: 0,
              direction: null,
              children: [
                {
                  type: 'text',
                  version: 1,
                  text: 'QA answer',
                  format: 0,
                  style: '',
                  mode: 'normal',
                  detail: 0,
                },
              ],
            },
          ],
        },
      },
    },
  });
  check('T07-12', 'superadmin adds an FAQ', is(added, 201), show(added));
  const page = await call(new Map(), 'GET', '/faq');
  check('T07-12', 'new FAQ appears on the public page', page.text.includes(question), page.status);
  if (added.json?.doc?.id) await call(admin, 'DELETE', `/api/faqs/${added.json.doc.id}`);
}

{
  const admin = new Map();
  await call(admin, 'POST', '/api/users/login', {
    body: { email: 'admin@demo.genealogy.invalid', password: journal.password },
  });
  const plan = (await call(admin, 'GET', '/api/plans?limit=1&sort=displayOrder&depth=0')).json;
  const current = (await call(admin, 'GET', '/api/plans?limit=50&depth=0')).json;
  const first = plan?.docs?.[0] ?? plan?.plans?.[0] ?? current?.plans?.[0];
  if (first?.id) {
    const marker = `QA plan ${Date.now()}`.slice(0, 40);
    const renamed = await call(admin, 'PATCH', `/api/plans/${first.id}`, {
      body: { name: marker },
    });
    check('T02-07', 'superadmin edits a plan', is(renamed, 200), show(renamed));
    const pricing = await call(new Map(), 'GET', '/pricing');
    check(
      'T07-12',
      'plan edit reaches the pricing page',
      pricing.text.includes(marker),
      pricing.status,
    );
    await call(admin, 'PATCH', `/api/plans/${first.id}`, { body: { name: first.name } });
  } else
    check('T02-07', 'a plan exists to edit', false, show(await call(admin, 'GET', '/api/plans')));
  const contact = await call(admin, 'POST', '/api/leads', {
    body: { title: 'QA lead', email: 'qa-lead@demo.genealogy.invalid', status: 'new' },
  });
  check('T01-15', 'superadmin creates a CRM record', is(contact, 201), show(contact));
  if (contact.json?.doc?.id) {
    const removed = await call(admin, 'DELETE', `/api/leads/${contact.json.doc.id}`);
    check('T01-15', 'superadmin removes the CRM record', is(removed, 200), show(removed));
  }
}

// ---------- cleanup of QA people ----------
for (const family of made.families) {
  const response = await call(owner, 'DELETE', `${T}/families/${family}`);
  check('T03-04', 'delete family', is(response, 200, 204), show(response));
}
for (const person of made.people) {
  const response = await call(owner, 'DELETE', `${T}/people/${person}`);
  check('T03-04', 'delete person', is(response, 200, 204), show(response));
}
{
  const history = await call(owner, 'GET', `${T}/history`);
  check('T01-12', 'revision history available', is(history, 200), show(history));
}

// ---------- public site, CMS and staff access ----------
for (const path of [
  '/',
  '/pricing',
  '/features',
  '/about',
  '/faq',
  '/blog',
  '/contact',
  '/sign-in',
  '/register',
  '/forgot-password',
  '/api/plans',
  '/api/health',
  '/api/ready',
]) {
  const response = await call(new Map(), 'GET', path);
  check('T03-13', `public ${path} loads`, is(response, 200), response.status);
}
for (const path of ['/app', '/app/tree/1/tree', '/app/account', '/app/subscription']) {
  const response = await call(new Map(), 'GET', path);
  // Signed-out shells render client-side loaders; they must carry no account data.
  check(
    'T04-05',
    `signed-out ${path} carries no account data`,
    !/@demo\.genealogy|Rao & Sen|A New Beginning/.test(response.text),
    response.status,
  );
}
for (const collection of [
  'users',
  'enquiries',
  'family-trees',
  'product-access',
  'subscriptions',
  'subscription-requests',
  'feature-flags',
  'email-templates',
  'admin-activities',
  'crm-contacts',
]) {
  const anon = await call(new Map(), 'GET', `/api/${collection}`);
  check('T04-07', `anonymous cannot read CMS ${collection}`, is(anon, 401, 403, 404), show(anon));
  const tenant = await call(owner, 'GET', `/api/${collection}`);
  check(
    'T04-07',
    `tree owner cannot read CMS ${collection}`,
    is(tenant, 401, 403, 404),
    show(tenant),
  );
}
{
  const staff = async (key) => {
    const jar = new Map();
    const response = await call(jar, 'POST', '/api/users/login', {
      body: { email: `${key}@demo.genealogy.invalid`, password: journal.password },
    });
    check('T01-03', `${key} staff sign-in`, is(response, 200), show(response));
    return jar;
  };
  const admin = await staff('admin');
  const operator = await staff('operator');
  const listing = await call(admin, 'GET', '/api/family-trees?limit=1');
  check('T02-08', 'superadmin reads trees', is(listing, 200), show(listing));
  check(
    'T04-20',
    'tree credentials are not returned by the CMS API',
    !/"grampsServiceCredentials":"|"grampsSyncToken":"/.test(listing.text),
    'sealed credentials present in API response',
  );
  const plans = await call(operator, 'POST', '/api/plans', { body: { name: 'QA rogue plan' } });
  check(
    'T04-07',
    'operator cannot create plans',
    plans.status === 405 || is(plans, 401, 403, 404),
    show(plans),
  );
  const pub = await call(new Map(), 'GET', '/api/plans');
  check('T02-07', 'plans reach the public API', is(pub, 200) && pub.text.length > 20, show(pub));
}

// ---------- contact and rate limiting ----------
{
  const codes = [];
  for (let i = 0; i < 7; i++) {
    const response = await call(new Map(), 'POST', '/api/contact', {
      body: { name: '' },
      headers: { 'x-forwarded-for': '203.0.113.77' },
    });
    codes.push(response.status);
  }
  check('T04-14', 'contact endpoint rate limits an address', codes.includes(429), codes.join(' '));
}

check(
  'T01-18',
  'no request returned a server error',
  !serverErrors.length,
  serverErrors.join(' || '),
);

const failed = results.filter((item) => !item.pass);
await writeFile(
  new URL('../../.cache/qa-results.json', import.meta.url),
  JSON.stringify({ results, serverErrors, timings: Object.fromEntries(timings) }, null, 2),
);
console.log(`${results.length - failed.length}/${results.length} passed`);
for (const item of failed) console.log(`FAIL ${item.id} ${item.name} :: ${item.detail}`);
if (serverErrors.length) console.log(serverErrors.join('\n'));
process.exit(failed.length ? 1 : 0);
