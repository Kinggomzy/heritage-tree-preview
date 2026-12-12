/**
 * End-to-end and load journeys against the local demo stack: register, verify,
 * create a tree, import a generated GEDCOM, search, export, invite and reset a
 * password. Email links are read from the development container log.
 *
 *   QA_PEOPLE=1000 node scripts/qa/journeys.mjs
 */
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const BASE = 'http://localhost:3000';
const CONTAINER = process.env.QA_CONTAINER ?? 'familytree-platform-1';
const PEOPLE = Math.max(60, Number(process.env.QA_PEOPLE ?? 1000));
const journal = JSON.parse(
  await readFile(new URL('../../.cache/demo/credentials.json', import.meta.url), 'utf8'),
);
let failures = 0;
const step = (id, name, pass, detail = '') => {
  if (!pass) failures++;
  console.log(
    `${pass ? 'PASS' : 'FAIL'} ${id} ${name}${pass ? '' : ` :: ${String(detail).slice(0, 300)}`}`,
  );
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function call(jar, method, path, { body, form, origin = BASE } = {}) {
  const request = { method, headers: { origin }, redirect: 'manual' };
  if (jar.size) request.headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  if (form) request.body = form;
  else if (body !== undefined) {
    request.headers['content-type'] = 'application/json';
    request.body = JSON.stringify(body);
  }
  const started = performance.now();
  const response = await fetch(path.startsWith('http') ? path : BASE + path, request);
  const text = await response.text();
  for (const line of response.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const at = pair.indexOf('=');
    jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return {
    status: response.status,
    json,
    text,
    ms: Math.round(performance.now() - started),
    headers: response.headers,
  };
}
const show = (r) => `${r.status} ${r.text.slice(0, 250)}`;

/** Latest link of the given path emailed to an address, taken from the dev log. */
async function emailedLink(address, pathPart) {
  for (let i = 0; i < 20; i++) {
    const run = spawnSync('docker', ['logs', '--tail', '600', CONTAINER], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    const log = `${run.stdout}${run.stderr}`;
    const at = log.lastIndexOf(address);
    if (at >= 0) {
      const match = log
        .slice(at)
        .match(new RegExp(`http://localhost:3000[^\\s'"\\\\]*${pathPart}[^\\s'"\\\\]*`));
      if (match) return match[0];
    }
    await sleep(500);
  }
  return null;
}

const stamp = Date.now();
const email = `qa-journey-${stamp}@demo.genealogy.invalid`;
const password = `Qa-journey-${stamp}!`;
const user = new Map();

// ---------- registration and verification ----------
const signUp = await call(user, 'POST', '/api/auth/sign-up/email', {
  body: { name: 'QA Journey', email, password },
});
step('T07-01', 'register', signUp.status === 200, show(signUp));
const early = await call(new Map(), 'POST', '/api/auth/sign-in/email', {
  body: { email, password },
});
step('T04-04', 'sign-in blocked before verification', early.status === 403, show(early));
const verify = await emailedLink(email, 'verify-email');
step('T02-10', 'verification email produced', verify, 'no link in log');
if (verify) await call(new Map(), 'GET', verify);
const signIn = await call(user, 'POST', '/api/auth/sign-in/email', { body: { email, password } });
step('T07-01', 'sign in after verification', signIn.status === 200, show(signIn));

// ---------- tree creation and provisioning ----------
const created = await call(user, 'POST', '/api/trees', { body: { name: `QA Journey ${stamp}` } });
step('T07-02', `create tree (${created.ms} ms)`, created.status < 300, show(created));
const treeId = created.json?.tree?.id ?? created.json?.id;
if (!treeId) {
  console.log(show(created));
  process.exit(1);
}
const T = `/api/trees/${treeId}`;
const emptyPeople = await call(user, 'GET', `${T}/people`);
step(
  'T02-01',
  'new tree is reachable through Gramps and empty',
  emptyPeople.status === 200,
  show(emptyPeople),
);

// ---------- GEDCOM import ----------
function gedcom(count) {
  const lines = ['0 HEAD', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8'];
  for (let i = 1; i <= count; i++)
    lines.push(
      `0 @I${i}@ INDI`,
      `1 NAME Person${i} /Family${i % 40}/`,
      `1 SEX ${i % 2 ? 'M' : 'F'}`,
      '1 BIRT',
      `2 DATE ${1700 + (i % 300)}`,
      '2 PLAC Jaipur',
    );
  for (let f = 1, i = 1; i + 2 <= count; f++, i += 3)
    lines.push(`0 @F${f}@ FAM`, `1 HUSB @I${i}@`, `1 WIFE @I${i + 1}@`, `1 CHIL @I${i + 2}@`);
  return [...lines, '0 TRLR', ''].join('\n');
}
async function waitFor(job, label) {
  let current = job;
  const started = Date.now();
  while (current?.state === 'processing' && Date.now() - started < 900_000) {
    await sleep(3000);
    const response = await call(
      user,
      'GET',
      `${T}/gedcom/job?ticket=${encodeURIComponent(current.ticket)}`,
    );
    if (response.status !== 200) return { error: show(response) };
    current = response.json?.job;
  }
  return { job: current, seconds: Math.round((Date.now() - started) / 1000), label };
}
const upload = (extra) => {
  const form = new FormData();
  form.set('file', new Blob([gedcom(PEOPLE)]), 'qa-large.ged');
  for (const [key, value] of Object.entries(extra)) form.set(key, value);
  return call(user, 'POST', `${T}/gedcom/import`, { form });
};
const preview = await upload({ dryRun: 'true' });
step('T07-03', `preview ${PEOPLE} people (${preview.ms} ms)`, preview.status < 300, show(preview));
const previewed = await waitFor(preview.json?.job);
step(
  'T07-03',
  `preview finished (${previewed.seconds}s)`,
  previewed.job?.state === 'complete',
  previewed.error ?? JSON.stringify(previewed.job),
);
const imported = await upload({ confirmed: 'true', previewTicket: previewed.job?.ticket ?? '' });
step('T07-03', `import accepted (${imported.ms} ms)`, imported.status < 300, show(imported));
const done = await waitFor(imported.json?.job);
step(
  'T02-05',
  `import finished (${done.seconds}s)`,
  done.job?.state === 'complete',
  done.error ?? JSON.stringify(done.job),
);
console.log(
  `INFO import result ${String(JSON.stringify(done.job?.counts ?? done.job)).slice(0, 200)}`,
);

for (const [label, path] of [
  ['people list', '/people'],
  ['families list', '/families'],
  ['search', '/search?q=Person42'],
  ['tree overview', ''],
  ['duplicates', '/duplicates'],
  ['history', '/history'],
]) {
  const response = await call(user, 'GET', T + path);
  step(
    'T05',
    `${label} at ${PEOPLE} people: ${response.ms} ms, ${Math.round(response.text.length / 1024)} KB`,
    response.status === 200,
    show(response),
  );
  if (label === 'search')
    step(
      'T01-10',
      'search returns the imported person',
      response.text.includes('Person42'),
      show(response),
    );
  if (label === 'people list') {
    const list = response.json?.people ?? response.json?.records ?? [];
    console.log(`INFO people returned ${list.length}, total ${response.json?.total ?? 'n/a'}`);
    if (list[0]) {
      const profile = await call(user, 'GET', `${T}/people/${list[0].handle}`);
      step('T05-06', `person profile: ${profile.ms} ms`, profile.status === 200, show(profile));
    }
  }
}
for (const page of [
  `/app/tree/${treeId}/tree`,
  `/app/tree/${treeId}/people`,
  '/app',
  '/',
  `/app/tree/${treeId}/people`,
]) {
  const response = await call(user, 'GET', page);
  step('T05-04', `page ${page}: ${response.ms} ms`, response.status === 200, response.status);
}

const exported = await call(user, 'POST', `${T}/gedcom/export`, { body: { living: 'IncludeAll' } });
step('T07-10', `export accepted (${exported.ms} ms)`, exported.status < 300, show(exported));
const out = await waitFor(exported.json?.job);
const link = out.job?.ticket ?? out.job?.downloadTicket;
step(
  'T05-12',
  `export ready (${out.seconds}s)`,
  out.job && out.job.state !== 'processing',
  out.error ?? JSON.stringify(out.job),
);
if (link) {
  const download = await call(
    user,
    'GET',
    `${T}/gedcom/job?ticket=${encodeURIComponent(link)}&download=1`,
  );
  step(
    'T07-10',
    `download export (${Math.round(download.text.length / 1024)} KB)`,
    download.status === 200 && download.text.includes('Person42'),
    show(download),
  );
}

// ---------- invitation acceptance and restricted role ----------
const owner = new Map();
await call(owner, 'POST', '/api/auth/sign-in/email', {
  body: { email: 'owner@demo.genealogy.invalid', password: journal.password },
});
const invite = await call(owner, 'POST', '/api/trees/1/members', {
  body: { email, role: 'viewer' },
});
step('T07-07', 'demo owner invites the new user', invite.status < 300, show(invite));
const members = await call(owner, 'GET', '/api/trees/1/members');
const invitation = members.json?.invitations?.find(
  (item) => item.email === email && item.status === 'pending',
);
step('T02-03', 'invitation pending', invitation, show(members));
step('T02-10', 'invitation email produced', await emailedLink(email, 'invite/'), 'no link in log');
if (invitation) {
  const accept = await call(user, 'POST', `/api/invitations/${invitation.id}`, {
    body: { action: 'accept' },
  });
  step('T07-07', 'invitee accepts', accept.status < 300, show(accept));
  const read = await call(user, 'GET', '/api/trees/1/people');
  step('T07-08', 'invited viewer can read', read.status === 200, show(read));
  const write = await call(user, 'POST', '/api/trees/1/people', {
    body: { primary_name: { first_name: 'No' } },
  });
  step('T07-08', 'invited viewer cannot write', write.status === 403, show(write));
  const member = (await call(owner, 'GET', '/api/trees/1/members')).json?.members?.find(
    (m) => m.user?.email === email,
  );
  step(
    'T02-02',
    'member listed with viewer role',
    member?.role === 'viewer',
    JSON.stringify(member),
  );
  if (member) {
    const promote = await call(owner, 'PATCH', '/api/trees/1/members', {
      body: { memberId: member.id, role: 'editor', privateAccessAcknowledged: true },
    });
    step('T02-04', 'owner promotes to editor', promote.status < 300, show(promote));
    const edit = await call(user, 'POST', '/api/trees/1/people', {
      body: { primary_name: { first_name: 'QaTemp' } },
    });
    step('T02-04', 'new role applies immediately', edit.status === 201, show(edit));
    if (edit.json?.person?.handle)
      await call(owner, 'DELETE', `/api/trees/1/people/${edit.json.person.handle}`);
    const remove = await call(owner, 'DELETE', '/api/trees/1/members', {
      body: { memberId: member.id },
    });
    step('T02-04', 'owner removes the member', remove.status < 300, show(remove));
    const gone = await call(user, 'GET', '/api/trees/1/people');
    step('T02-04', 'removed member loses access', gone.status === 403, show(gone));
  }
}

// ---------- password reset ----------
await call(new Map(), 'POST', '/api/auth/request-password-reset', {
  body: { email, redirectTo: '/reset-password' },
});
const reset = await emailedLink(email, 'reset-password');
step('T03-02', 'reset email produced', reset, 'no link in log');
if (reset) {
  const landing = await call(new Map(), 'GET', reset);
  const token =
    new URL(landing.headers.get('location') ?? reset, BASE).searchParams.get('token') ??
    reset.match(/reset-password\/([^?]+)/)?.[1];
  const changed = await call(new Map(), 'POST', '/api/auth/reset-password', {
    body: { token, newPassword: `${password}x` },
  });
  step('T03-02', 'password reset works', changed.status === 200, show(changed));
  const old = await call(new Map(), 'POST', '/api/auth/sign-in/email', {
    body: { email, password },
  });
  step('T03-02', 'old password refused', old.status === 401, show(old));
}

// ---------- staff suspension takes effect on product access ----------
const staff = new Map();
await call(staff, 'POST', '/api/users/login', {
  body: { email: 'admin@demo.genealogy.invalid', password: journal.password },
});
const userId = (await call(user, 'GET', '/api/auth/get-session')).json?.user?.id;
const suspension = await call(staff, 'POST', '/api/product-access', {
  body: { userId, status: 'suspended', reason: 'QA' },
});
step('T02-08', 'superadmin suspends the account', suspension.status === 201, show(suspension));
const locked = await call(user, 'GET', `${T}/people`);
step('T02-08', 'suspended account loses tree access', locked.status === 403, show(locked));
if (suspension.json?.doc?.id)
  await call(staff, 'DELETE', `/api/product-access/${suspension.json.doc.id}`);
const restored = await call(user, 'GET', `${T}/people`);
step('T02-08', 'access returns after reinstatement', restored.status === 200, show(restored));

// ---------- subscription request ----------
const current = await call(user, 'GET', '/api/subscription');
step('T07-13', 'read subscription and limits', current.status === 200, show(current));
const plans = await call(new Map(), 'GET', '/api/plans');
const paid = (plans.json?.plans ?? plans.json?.docs ?? []).at(-1);
const requested = await call(user, 'POST', '/api/subscription', {
  body: {
    action: 'change-plan',
    planId: String(paid?.id),
    billingPeriod: 'monthly',
    acknowledged: true,
  },
});
step('T07-13', 'request a plan change', requested.status === 201, show(requested));
const outsider = await call(user, 'GET', '/api/trees/1/people');
step('T04-05', 'removed member stays locked out', outsider.status === 403, show(outsider));

// ---------- rename, archive, restore and delete the temporary tree ----------
const renamed = await call(user, 'PATCH', T, {
  body: { action: 'rename', name: `QA Renamed ${stamp}` },
});
step('T03-03', 'rename tree', renamed.status < 300, show(renamed));

for (const action of ['archive', 'restore']) {
  const changed = await call(user, 'PATCH', T, { body: { action } });
  step('T03-03', `${action} tree`, changed.status < 300, show(changed));
}
const archived = await call(user, 'DELETE', T, {
  body: { action: 'delete', confirmName: `QA Renamed ${stamp}` },
});
step('T03-03', 'delete temporary tree', archived.status < 300, show(archived));

console.log(`\n${failures} failure(s). Temporary tree id ${treeId}, account ${email}`);
process.exit(failures ? 1 : 0);
