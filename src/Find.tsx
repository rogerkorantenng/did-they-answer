import { useEffect, useMemo, useState } from 'preact/hooks';
import { getSeats, num, type Index, type Listed } from './data';
import { go } from './route';

export function Find({ index }: { index: Index }) {
  const [words, setWords] = useState('');
  const [seat, setSeat] = useState('');
  const [seats, setSeats] = useState<Record<string, [number, number][]> | null>(null);
  useEffect(() => { getSeats().then(setSeats, () => setSeats({})); }, []);
  const names = useMemo(() => Object.keys(seats ?? {}), [seats]);
  const found = names.find((n) => n.toLowerCase() === seat.trim().toLowerCase());
  const terms = words.toLowerCase().split(/\s+/).filter(Boolean);
  const byId = useMemo(() => new Map(index.pairs.map((p) => [p.id, p])), [index]);
  const all = index.pairs.filter((p) => terms.every((t) => `${p.request} ${p.department ?? ''} ${p.year}`.toLowerCase().includes(t))).sort((a, b) => b.signatures - a.signatures);

  return (
    <article class="page">
      <h1>Find a petition MPs sent back</h1>
      <div class="fields">
        <label>Your constituency
          <input list="seats" value={seat} onInput={(e) => setSeat(e.currentTarget.value)} placeholder="Start typing its name" autocomplete="off" />
          <datalist id="seats">{names.map((n) => <option key={n} value={n} />)}</datalist>
        </label>
        <label>Words in the petition
          <input type="search" value={words} onInput={(e) => setWords(e.currentTarget.value)} placeholder="school, dogs, rent" />
        </label>
      </div>
      {seats && !names.length && <p class="note">Constituencies did not load. You can still search by word.</p>}
      {seat.trim().length > 3 && names.length > 0 && !found && !names.some((n) => n.toLowerCase().includes(seat.trim().toLowerCase())) && <p class="note" role="status">No constituency has that name. Check the spelling, or search by word.</p>}
      {found && <section aria-live="polite">
        <h2>Most signed in {found}</h2>
        <List rows={seats![found].map(([id, n]) => [byId.get(id)!, `${num(n)} people here signed`])} />
        <p class="small">Boundaries changed in July 2024. Older petitions count the constituency that had this name then.</p>
      </section>}
      <h2>{terms.length ? `${all.length} with those words` : 'All of them, most signed first'}</h2>
      {all.length ? <List rows={all.map((p) => [p, `${num(p.signatures)} signed, ${p.year}`])} /> : <p>Nothing matches. Try one shorter word.</p>}
    </article>
  );
}
const List = ({ rows }: { rows: [Listed, string][] }) => <ul class="found">{rows.map(([p, t]) => <li key={p.id}><a href={`/pair/${p.id}`} onClick={go}>{p.request}</a><span>{t}</span></li>)}</ul>;
