// Fills a few demo people with fictional family details so profiles have something to show.
// Usage: node scripts/qa/sample-profiles.mjs
import { readFileSync } from 'node:fs';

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
const headers = { cookie, origin: BASE, 'content-type': 'application/json' };
const { people } = await fetch(`${BASE}/api/trees/1/people?view=compact`, { headers }).then((r) =>
  r.json(),
);

const hindu = (gotra, veda, shakha, town) => ({
  religion: 'Hinduism',
  denomination: 'Smarta',
  varna: 'Brahmin',
  community: 'Brahmin',
  subCommunity: 'Saraswat',
  gotra,
  veda,
  shakha,
  hometown: town,
  motherTongue: 'Konkani',
  occupation: 'Teacher',
});
const samples = [
  hindu('Vatsa', 'Rigveda', 'Shakala', 'Mangaluru'),
  hindu('Bharadvaja', 'Samaveda', 'Kauthuma', 'Udupi'),
  {
    religion: 'Islam',
    denomination: 'Sunni',
    school: 'Hanafi',
    tariqa: 'Chishtiyya',
    hometown: 'Lucknow',
    occupation: 'Doctor',
  },
  {
    religion: 'Christianity',
    denomination: 'Catholic',
    school: 'Syro-Malabar',
    parish: 'St Mary',
    hometown: 'Kochi',
  },
  {
    religion: 'Sikhism',
    denomination: 'Khalsa',
    amrit: 'Amritdhari',
    gotra: 'Sandhu',
    hometown: 'Amritsar',
  },
  {
    religion: 'Jainism',
    denomination: 'Shvetambara',
    school: 'Murtipujak (Deravasi)',
    jainCommunity: 'Oswal',
    hometown: 'Jaipur',
  },
];
const start = people.find((person) => person.primary_name?.first_name === 'Asha') ?? people[0];
const chosen = [start, ...people.filter((person) => person !== start && !person.private)].slice(
  0,
  samples.length,
);
let saved = 0;
for (const [index, person] of chosen.entries()) {
  const entries = Object.entries(samples[index]).map(([key, value]) => ({ key, value }));
  const reply = await fetch(`${BASE}/api/trees/1/people/${person.handle}/profile`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ entries }),
  });
  if (reply.ok) saved++;
}
console.log(`${saved} profiles filled; start at /app/tree/1/people/${start.handle}`);
