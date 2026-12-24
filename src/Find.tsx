import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getSeats, num, type Index, type Listed } from './data';
import { go } from './route';
import './pages.css';

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Constituencies whose name has a word starting with what was typed. An exact name wins alone. */
export function matching(names: string[], typed: string) {
  const t = plain(typed);
  if (t.length < 2) return [];
  const exact = names.filter((n) => plain(n) === t || plain(n.replace(/ \(until.*$/, '')) === t);
  return exact.length ? exact : names.filter((n) => ` ${plain(n)}`.includes(` ${t}`));
}

export function Find({ index }: { index: Index }) {
  const [words, setWords] = useState('');
  const [seat, setSeat] = useState('');
  const [seats, setSeats] = useState<Record<string, [number, number][]> | null>(null);
  useEffect(() => { getSeats().then(setSeats, () => setSeats({})); }, []);
  const names = useMemo(() => Object.keys(seats ?? {}), [seats]);
  const near = useMemo(() => matching(names, seat), [names, seat]);
  const found = near.length === 1 ? near[0] : undefined;
  const terms = words.toLowerCase().split(/\s+/).filter(Boolean);
  const byId = useMemo(() => new Map(index.pairs.map((p) => [p.id, p])), [index]);
  const all = index.pairs.filter((p) => terms.every((t) => `${p.request} ${p.department ?? ''} ${p.year}`.toLowerCase().includes(t))).sort((a, b) => b.signatures - a.signatures);

  const lost = seats && !names.length, unknown = plain(seat).length > 2 && names.length > 0 && !near.length;
  const paper = useRef<HTMLDivElement>(null);
  useEffect(() => { paper.current?.scrollTo(0, 0); }, [seat, words]);

  return (
    <article class="page finder">
      <div class="ask">
        <h1>Find a petition MPs sent back</h1>
        <div class="fields">
          <label>Your constituency
            <input class={unknown ? 'odd' : ''} list="seats" value={seat} onInput={(e) => setSeat(e.currentTarget.value)} placeholder="Start typing its name" autocomplete="off" />
            <datalist id="seats">{names.map((n) => <option key={n} value={n} />)}</datalist>
          </label>
          {lost && <p class="word" role="status">Constituencies did not load. You can still search by word.</p>}
          {unknown && <p class="word" role="status">No constituency name has a word starting like that. Check the spelling, or search by word.</p>}
          <label>Words in the petition
            <input type="search" value={words} onInput={(e) => setWords(e.currentTarget.value)} placeholder="school, dogs, rent" />
          </label>
        </div>
      </div>
      <img class="prop" src="/desk/scene/stamp-rest.webp" alt="" />
      <div class="ledger"><div class="paper"><div class="leaf" tabIndex={-1} ref={paper}>
        {near.length > 1 && <section class="near" role="group" aria-label="Matching constituencies">
          <h2>Matching constituencies</h2>
          <div>{near.slice(0, 12).map((n) => <button key={n} onClick={() => { setSeat(n); paper.current?.focus(); }}>{n}</button>)}</div>
          {near.length > 12 && <p>and {near.length - 12} more. Keep typing.</p>}
        </section>}
        {found && <section aria-live="polite">
          <h2>Most signed in {found}</h2>
          <List rows={seats![found].map(([id, n]) => [byId.get(id)!, `${num(n)} people here signed`])} />
          <p class="small">Boundaries changed in July 2024. Older petitions count the constituency that had this name then.</p>
        </section>}
        <section>
          <h2>{terms.length ? `${all.length} with those words` : 'All of them, most signed first'}</h2>
          {all.length ? <List rows={all.map((p) => [p, `${num(p.signatures)} signed, ${p.year}`])} />
            : <div class="nothing" role="status"><p>Nothing matches. Try one shorter word.</p><button class="btn-quiet" onClick={() => { setWords(''); paper.current?.focus(); }}>Clear the words</button></div>}
        </section>
      </div></div></div>
    </article>
  );
}
const List = ({ rows }: { rows: [Listed, string][] }) => <ul class="found rows">{rows.map(([p, t]) => <li key={p.id}><a href={`/pair/${p.id}`} onClick={go}>{p.request}<i /></a><span>{t}</span></li>)}</ul>;
