/** Original flat illustrations standing in for family photographs. */
import { PHOTO_KINDS, random, treeOf, type Member } from './generate';

const SKIN = ['#f1c7a3', '#d9a277', '#b47b53', '#8d5a3b', '#e8b48f'];
const CLOTH = ['#1f6f5c', '#8a3f5c', '#2f5d8c', '#a5632a', '#5a4a86', '#7a7d2a', '#9c3d34'];
const WALL = ['#2b4a52', '#4a3b4f', '#56432f', '#2f4d39', '#3d4763'];
const cache = new Map<string, string>();

function figure(member: Member, x: number, scale: number) {
  const next = random(`${member.handle}:face`);
  const of = (list: string[]) => list[Math.floor(next() * list.length)]!;
  const skin = of(SKIN);
  const cloth = of(CLOTH);
  const age = (member.died ?? 2026) - member.born;
  const hair = age > 60 ? '#cfcac2' : of(['#1c1512', '#3a241a', '#14100f']);
  const long = member.gender === 0;
  const glasses =
    age > 45 && next() < 0.6
      ? '<g fill="none" stroke="#2a2a2a" stroke-width="3"><circle cx="-17" cy="-8" r="12"/><circle cx="17" cy="-8" r="12"/><path d="M-5-8H5"/></g>'
      : '';
  return `<g transform="translate(${x} ${200 - 40 * scale}) scale(${scale})">
<path d="M-78 130c0-62 34-86 78-86s78 24 78 86z" fill="${cloth}"/>
<rect x="-14" y="22" width="28" height="30" fill="${skin}"/>
${long ? `<path d="M-56 40c-6-60 6-106 56-106s62 46 56 106z" fill="${hair}"/>` : ''}
<circle cy="-8" r="42" fill="${skin}"/>
<path d="M-44-10c-4-38 18-52 44-52s48 14 44 52c-10-20-16-28-44-28s-34 8-44 28z" fill="${hair}"/>
<g fill="#2a1d18"><circle cx="-16" cy="-8" r="4"/><circle cx="16" cy="-8" r="4"/></g>
<path d="M-13 14q13 10 26 0" fill="none" stroke="#7a3b30" stroke-width="4" stroke-linecap="round"/>
${glasses}</g>`;
}

export function picture(handle: string): string {
  const saved = cache.get(handle);
  if (saved) return saved;
  const [owner, kind = '0'] = handle.split('-');
  const member = treeOf(owner!)?.byHandle.get(owner!);
  if (!member) return '';
  const tree = treeOf(owner!)!;
  const next = random(handle);
  const wall = WALL[Math.floor(next() * WALL.length)]!;
  const label = PHOTO_KINDS[Number(kind)];
  const beside = (offset: number) =>
    tree.byHandle.get(
      `${tree.id}p${(Number(owner!.split('p')[1]) + offset) % tree.people.length}`,
    )!;
  const scenery =
    label === 'Festival day'
      ? Array.from(
          { length: 9 },
          (_, i) => `<circle cx="${20 + i * 45}" cy="${30 + (i % 2) * 22}" r="9" fill="#f2b84b"/>`,
        ).join('')
      : label === 'At home'
        ? '<g fill="#ffffff22"><rect x="30" y="40" width="90" height="110" rx="6"/><rect x="290" y="70" width="70" height="80" rx="6"/></g>'
        : '<circle cx="320" cy="80" r="70" fill="#ffffff14"/>';
  const people =
    label === 'With the family'
      ? figure(beside(1), 90, 0.8) + figure(beside(2), 310, 0.8) + figure(member, 200, 1)
      : figure(member, 200, label === 'Portrait' ? 1.5 : 1.15);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${wall}"/>${scenery}<g transform="translate(0 100)">${people}</g></svg>`;
  const address = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  cache.set(handle, address);
  return address;
}
