export type Side = 'A' | 'B';
export type Sentence = { n: number; t: string; same: boolean; new: [number, number][] };
export type Letter = Sentence[][];
export type Reading = { pick: Side; sure: number; answers: Record<Side, number[]>; best: number[] };
export type Pair = {
  id: number; url: string; request: string; background: string; signatures: number;
  firstReply: string; secondReply: string; department: string | null;
  first: Letter; second: Letter; firstSummary: string | null; secondSummary: string | null; firstWords: number; secondWords: number; sentBack: Side; reading: Reading | null; key: { n: number; by: 'ai' | 'code' } | null;
};
export type Listed = { id: number; request: string; year: string; signatures: number; department: string | null; right: boolean; sure: number | null; shorter: number };
export type Tally = { pairs: number; ai: number; aiInterval: [number, number]; shorter: number; shorterInterval: [number, number] };
export type Test = Record<'all' | 'lengthBalanced' | 'secondNotLonger' | 'beforeElection' | 'afterElection' | 'y2026' | 'openingRound', Tally> & { titleRule: number; bySureness: { low: number; high: number; pairs: number; ai: number }[]; aiOnlyRight: number; shorterOnlyRight: number; pValue: number };
export type Index = { round: number[]; shownMiss: number | null; balanced: number[]; pairs: Listed[]; test: Test };

const kept = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  let p = kept.get(path);
  if (!p) {
    p = fetch(path).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    p.catch(() => kept.delete(path));
    kept.set(path, p);
  }
  return p as Promise<T>;
}
export const getIndex = () => load<Index>('/data/index.json');
export const getPair = (id: number) => load<Pair>(`/data/pairs/${id}.json`);
export const getSeats = () => load<Record<string, [number, number][]>>('/data/seats.json');

export const other = (s: Side): Side => (s === 'A' ? 'B' : 'A');
export const letterOn = (p: Pair, s: Side): Letter => (s === p.sentBack ? p.first : p.second);
export const num = (n: number) => n.toLocaleString('en-GB');

/** Split a sentence into plain and new stretches. Joined back together they are the sentence. */
export function stretches(s: Sentence): { t: string; fresh: boolean }[] {
  const out: { t: string; fresh: boolean }[] = [];
  let at = 0;
  for (const [a, b] of s.new) {
    if (a > at) out.push({ t: s.t.slice(at, a), fresh: false });
    out.push({ t: s.t.slice(a, b), fresh: true });
    at = b;
  }
  if (at < s.t.length) out.push({ t: s.t.slice(at), fresh: false });
  return out;
}

export const words = (l: Letter, own = false) => l.flat().reduce((n, s) => n + (own && s.same ? 0 : s.t.split(/\s+/).length), 0);

/** Show only the differing sentences when each letter has enough of its own to read and the other has something in common to hide. */
export const canFold = (p: Pair) => [p.first, p.second].every((l) => words(l, true) >= 25) && words(p.first) - words(p.first, true) >= 25;

export const find = (l: Letter, n: number) => l.flat().find((s) => s.n === n);
