/** Places a person's ancestors above, and siblings, partners and descendants beside and below. */
import type { KinGraph } from './kinship';

export const CARD_WIDTH = 160;
export const CARD_HEIGHT = 236;
const GAP = 28;
const COUPLE_GAP = 20;
const ROW = CARD_HEIGHT + 72;
const MAX_CARDS = 300;

export type TreeCard = { key: string; handle: string; x: number; y: number };
export type TreeLink = { key: string; d: string; partner?: boolean };
export type TreeLayout = {
  cards: TreeCard[];
  links: TreeLink[];
  width: number;
  height: number;
  focus: { x: number; y: number };
  truncated: boolean;
};

type Branch = {
  width: number;
  /** Draws the branch starting at `left` and returns the centre of its person. */
  place: (left: number) => number;
};

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const middle = (y1 + y2) / 2;
  return `M${x1} ${y1}C${x1} ${middle} ${x2} ${middle} ${x2} ${y2}`;
};

export function layoutTree(
  graph: KinGraph,
  focus: string,
  depth: { up: number; down: number },
): TreeLayout {
  const cards: TreeCard[] = [];
  const links: TreeLink[] = [];
  let count = 0;
  let truncated = false;
  const card = (handle: string, x: number, level: number) =>
    cards.push({ key: `${handle}:${cards.length}`, handle, x: x - CARD_WIDTH / 2, y: level * ROW });
  const link = (d: string, partner?: boolean) =>
    links.push({ key: `l${links.length}`, d, partner });

  function descend(handle: string, level: number, path: Set<string>): Branch {
    count++;
    const seen = new Set(path).add(handle);
    const partners = (graph.partners.get(handle) ?? []).filter((item) => !seen.has(item));
    count += partners.length;
    const kids = level < depth.down ? (graph.children.get(handle) ?? []) : [];
    // Group children by their other parent so each couple has its own branch point.
    const grouped = new Map<number, Branch[]>();
    for (const kid of kids) {
      if (seen.has(kid)) continue;
      if (count >= MAX_CARDS) {
        truncated = true;
        break;
      }
      const other = (graph.parents.get(kid) ?? []).find((parent) => parent.handle !== handle);
      const index = other ? partners.indexOf(other.handle) + 1 : 0;
      grouped.set(index, [...(grouped.get(index) ?? []), descend(kid, level + 1, seen)]);
    }
    const groups = [...grouped.entries()].sort(([a], [b]) => a - b);
    const branches = groups.flatMap(([, list]) => list);
    const unit = CARD_WIDTH + partners.length * (CARD_WIDTH + COUPLE_GAP);
    const below =
      branches.reduce((sum, branch) => sum + branch.width, 0) +
      GAP * Math.max(0, branches.length - 1);
    const width = Math.max(unit, below);
    return {
      width,
      place(left) {
        const unitLeft = left + (width - unit) / 2;
        const centre = unitLeft + CARD_WIDTH / 2;
        const top = level * ROW;
        const middle = top + CARD_HEIGHT / 2;
        card(handle, centre, level);
        partners.forEach((partner, index) => {
          const x = centre + (index + 1) * (CARD_WIDTH + COUPLE_GAP);
          card(partner, x, level);
          link(`M${x - CARD_WIDTH / 2 - COUPLE_GAP} ${middle}H${x - CARD_WIDTH / 2}`, true);
        });
        let cursor = left + (width - below) / 2;
        for (const [index, list] of groups) {
          const from = index
            ? unitLeft + index * (CARD_WIDTH + COUPLE_GAP) - COUPLE_GAP / 2
            : centre;
          for (const branch of list) {
            const child = branch.place(cursor);
            // A couple's branch drops straight between the two cards before it spreads out.
            if (index) link(`M${from} ${middle}L${from} ${top + CARD_HEIGHT}`);
            link(curve(from, top + CARD_HEIGHT, child, top + ROW));
            cursor += branch.width + GAP;
          }
        }
        return centre;
      },
    };
  }

  type Child = { handle: string; x: number };
  type Ancestry = {
    width: number;
    /** Draws this person's ancestors centred on `centre`, joining down to the children. */
    place: (centre: number, children: Child[]) => void;
  };

  function ascend(handle: string, level: number, path: Set<string>): Ancestry {
    const seen = new Set(path).add(handle);
    const parents =
      level > -depth.up
        ? [...(graph.parents.get(handle) ?? [])]
            .sort((a) => (a.role === 'father' ? -1 : 1))
            .filter((parent) => !seen.has(parent.handle))
        : [];
    const branches: Array<{ handle: string; branch: Ancestry }> = [];
    for (const parent of parents) {
      if (count >= MAX_CARDS) {
        truncated = true;
        break;
      }
      count++;
      branches.push({ handle: parent.handle, branch: ascend(parent.handle, level - 1, seen) });
    }
    const above =
      branches.reduce((sum, item) => sum + item.branch.width, 0) +
      GAP * Math.max(0, branches.length - 1);
    return {
      width: Math.max(CARD_WIDTH, above),
      place(centre, children) {
        let cursor = centre - above / 2;
        const at = new Map<string, number>();
        for (const item of branches) {
          const x = cursor + item.branch.width / 2;
          at.set(item.handle, x);
          card(item.handle, x, level - 1);
          item.branch.place(x, [{ handle: item.handle, x }]);
          cursor += item.branch.width + GAP;
        }
        // Parents meet in a fork above their children, so half-siblings join only their own.
        const forks = new Map<string, { x: number; drawn: boolean }>();
        const top = level * ROW;
        const fork = top - (ROW - CARD_HEIGHT) / 2;
        for (const child of children) {
          const own = (graph.parents.get(child.handle) ?? [])
            .map((parent) => parent.handle)
            .filter((parent) => at.has(parent));
          if (!own.length) continue;
          const key = own.sort().join('|');
          let joint = forks.get(key);
          if (!joint) {
            joint = { x: own.reduce((sum, id) => sum + at.get(id)!, 0) / own.length, drawn: false };
            forks.set(key, joint);
            for (const id of own)
              link(curve(at.get(id)!, (level - 1) * ROW + CARD_HEIGHT, joint.x, fork));
          }
          link(curve(joint.x, fork, child.x, top));
        }
      },
    };
  }

  if (graph.people.has(focus)) {
    const ownParents = (graph.parents.get(focus) ?? []).map((parent) => parent.handle);
    const siblings = depth.up
      ? [...new Set(ownParents.flatMap((parent) => graph.children.get(parent) ?? []))].filter(
          (handle) => handle !== focus,
        )
      : [];
    const row: Child[] = [];
    let cursor = 0;
    for (const sibling of siblings) {
      count++;
      card(sibling, cursor + CARD_WIDTH / 2, 0);
      row.push({ handle: sibling, x: cursor + CARD_WIDTH / 2 });
      cursor += CARD_WIDTH + GAP;
    }
    const centre = descend(focus, 0, new Set()).place(cursor);
    row.push({ handle: focus, x: centre });
    const xs = row.map((item) => item.x);
    ascend(focus, 0, new Set()).place((Math.min(...xs) + Math.max(...xs)) / 2, row);
  }

  const minX = Math.min(0, ...cards.map((item) => item.x));
  const minY = Math.min(0, ...cards.map((item) => item.y));
  const width = Math.max(0, ...cards.map((item) => item.x + CARD_WIDTH)) - minX;
  const height = Math.max(0, ...cards.map((item) => item.y + CARD_HEIGHT)) - minY;
  const shift = (d: string) =>
    d
      .replace(/([MCL ])(-?[\d.]+) (-?[\d.]+)/g, (_, command, x, y) => {
        return `${command}${Number(x) - minX} ${Number(y) - minY}`;
      })
      .replace(/H(-?[\d.]+)/g, (_, x) => `H${Number(x) - minX}`);
  for (const item of cards) {
    item.x -= minX;
    item.y -= minY;
  }
  for (const item of links) item.d = shift(item.d);
  const start = cards.find((item) => item.handle === focus);
  return {
    cards,
    links,
    width,
    height,
    focus: {
      x: (start?.x ?? 0) + CARD_WIDTH / 2,
      y: (start?.y ?? 0) + CARD_HEIGHT / 2,
    },
    truncated,
  };
}
