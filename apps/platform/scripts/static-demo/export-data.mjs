// Saves the fictional demo family from a running local stack for the static demo.
// Usage: node scripts/static-demo/export-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = 'http://localhost:3000';
const { password } = JSON.parse(
  readFileSync(new URL('../../.cache/demo/credentials.json', import.meta.url), 'utf8'),
);
const signIn = await fetch(`${BASE}/api/auth/sign-in/email`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: BASE },
  body: JSON.stringify({ email: 'owner@demo.genealogy.invalid', password }),
});
const cookie = signIn.headers
  .getSetCookie()
  .map((item) => item.split(';')[0])
  .join('; ');
const get = (path) =>
  fetch(`${BASE}/api/trees/1/${path}`, { headers: { cookie } }).then((response) => response.json());
const [{ people }, { families }] = await Promise.all([get('people?view=compact'), get('families')]);
const data = {
  people: people.map(({ handle, gender, primary_name }) => ({
    handle,
    gender,
    primary_name: {
      first_name: primary_name?.first_name,
      surname_list: (primary_name?.surname_list ?? []).map(({ surname }) => ({ surname })),
    },
  })),
  families: families.map(({ father_handle, mother_handle, child_ref_list }) => ({
    father_handle,
    mother_handle,
    child_ref_list: (child_ref_list ?? []).map(({ ref }) => ({ ref })),
  })),
};
writeFileSync(new URL('./data.json', import.meta.url), `${JSON.stringify(data)}\n`);
console.log(`${data.people.length} people, ${data.families.length} families`);
