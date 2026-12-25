import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import patterns from '../data/patterns.json';
import { canFold, find, getPair, letterOn, num, other, stretches, type Index, type Letter, type Pair, type Sentence, type Side } from './data';
import { go } from './route';
import { bringDown, hover, loadFilm, Stamp } from './stamp';
import { About, Alone, calm, Note, SentBack, useNarrow, Waiting } from './ui';

type Tally = { seen: number; you: number; ai: number; shorter: number };
// Kept only while the page is open.
let tally: Tally = { seen: 0, you: 0, ai: 0, shorter: 0 };
const guesses = new Map<number, Side>();
let place = 0;

const day = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const SIDES: Side[] = ['A', 'B'];
const LESSON_AT = 2; // after the third petition, and again at the end

export function Play({ index, only }: { index: Index; only?: number }) {
  const [at, setAt] = useState(place);
  const id = only ?? index.round[at];
  const [pair, setPair] = useState<Pair | null>(null);
  const [failed, setFailed] = useState(false);
  const [guess, setGuess] = useState<Side | null>(null);
  const [first, setFirst] = useState<Side | null>(null); // the visitor's choice before hearing the AI's
  const verdict = useRef<HTMLDivElement>(null);
  const doubt = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const scene = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false); // the stamp is played once, when the visitor settles
  const [front, setFront] = useState<Side>('A'); // the letter on top of the pile on a phone
  const [aside, setAside] = useState(true); // false from the press until the stamp has landed and lifted
  const [leaving, setLeaving] = useState(false);
  const [learning, setLearning] = useState(false); // the counts, after the third petition and at the end
  const narrow = useNarrow();

  const fetchPair = () => {
    setFailed(false); setPair(null);
    let live = true;
    getPair(id).then((p) => { if (live) { setPair(p); setGuess(only === undefined ? guesses.get(id) ?? null : null); setFirst(null); setLive(false); setLearning(false); setFront('A'); } }, () => live && setFailed(true));
    return () => { live = false; };
  };
  useEffect(fetchPair, [id]);
  useEffect(loadFilm, []);
  // after Next, focus goes to the new petition as soon as it is there, however slow the connection
  useEffect(() => { if (pair?.id === id && moved.current) { moved.current = false; top.current?.focus({ preventScroll: true }); } }, [pair, id]);
  useEffect(() => { if (pair && only) document.title = `${pair.request} | Did they answer?`; }, [pair, only]);

  const told = guess && aside;
  // One line for the title and one type size for both letters: the largest that fits.
  const [fonts, setFonts] = useState(0);
  useEffect(() => { document.fonts.ready.then(() => setFonts(1)); const f = () => setFonts((n) => n + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useLayoutEffect(() => { fit(top.current, scene.current, narrow); }, [pair, !!told, narrow, fonts, learning]);
  useLayoutEffect(() => { if (live && guess && scene.current) bringDown(scene.current); }, [live, guess]);

  if (failed) return <Alone><p>This petition did not load.</p><button class="btn" onClick={fetchPair}>Try again</button></Alone>;
  if (!pair || pair.id !== id) return <Waiting />;

  const show = (box: { current: HTMLElement | null }) => requestAnimationFrame(() => {
    box.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  });
  // The AI speaks up only when it disagrees. Then the visitor may switch.
  const choose = (s: Side) => {
    if (first || guess) return;
    if (pair.reading && pair.reading.pick !== s) { if (scene.current && !narrow) hover(scene.current, null); setFirst(s); show(doubt); } else settle(s);
  };
  const settle = (s: Side) => {
    const listed = index.pairs.find((p) => p.id === id)!;
    if (only === undefined) guesses.set(id, s); // a petition opened from a link stays out of the round and its score
    if (only === undefined) tally = { seen: tally.seen + 1, you: tally.you + +(s === pair.sentBack), ai: tally.ai + +listed.right, shorter: tally.shorter + listed.shorter };
    if (!calm()) { setAside(false); setTimeout(() => { setAside(true); show(verdict); }, 1200); }
    setFront(pair.sentBack); setLive(true); setGuess(s); show(verdict);
    if (only === undefined && index.round[at + 1]) getPair(index.round[at + 1]).catch(() => {}); // ready before it is asked for
  };
  const next = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => { setLeaving(false); moved.current = true; place = at + 1; setAt(place); scrollTo(0, 0); }, calm() ? 0 : 330);
  };

  const again = () => {
    index.round.forEach((i) => guesses.delete(i));
    tally = { seen: 0, you: 0, ai: 0, shorter: 0 };
    setLearning(false); moved.current = true; place = 0; setGuess(null); setFirst(null); setAt(0); scrollTo(0, 0);
  };

  const last = only !== undefined || at >= index.round.length - 1;
  const lesson = guess && only === undefined && (at === LESSON_AT || last);
  const button = (s: Side) => <button key={s} class="choice" disabled={!!first || !!guess} onClick={() => choose(s)}>{s} was sent back</button>;
  if (lesson && learning) return (
    <article class="play"><Lesson>
      {last ? <><button class="btn-quiet" onClick={again}>Play the round again</button><a class="quiet" href="/find" onClick={go}>Find another petition</a><a class="quiet" href="/record" onClick={go}>See the AI’s full record</a></> : <button class="btn-quiet" onClick={next}>Next petition</button>}
    </Lesson></article>
  );
  return (
    <article class="play">
      <section class={`prompt${told ? ' told' : ''}`}>
        <p class="count">{num(pair.signatures)} people asked:</p>
        <h1 ref={top} tabIndex={-1}>{pair.request}</h1>
        {!told && <p class="which" id="q">Two replies. MPs sent one back. Which?</p>}
      </section>

      {narrow && !guess && <div class="tabs" role="group" aria-label="Which letter is on top">{SIDES.map((s) => <button key={s} aria-pressed={front === s} onClick={() => setFront(s)}>Letter {s}</button>)}</div>}

      <div ref={scene} class={`desk${told ? ' told' : guess ? ' stamped' : first ? ' doubted' : ''}${live ? ' live' : ''}${leaving ? ' leaving' : ''}`}>
        {SIDES.map((s) => <Sheet key={`${id}${s}`} pair={pair} side={s} told={!!told} stamped={!!guess && s === pair.sentBack} live={live} front={front === s}
          press={guess || first ? undefined : narrow ? () => setFront(s) : () => choose(s)}
          aim={(on) => scene.current && !narrow && !guess && !first && hover(scene.current, on ? s : null)}
          foot={!told && !narrow ? button(s) : null} />)}
        <Stamp />
      </div>

      {told && <Verdict facts={<p>{only === undefined && tally.seen > 0 && `Always choosing the shorter letter would have got ${tally.shorter} of your ${tally.seen} right. `}Over all {index.test.all.pairs} petitions, the AI matched the MPs in {index.test.all.ai} and always choosing the shorter letter in about {Math.round(index.test.all.shorter)}.{id === index.shownMiss && only === undefined && ' We added this one to the round because the AI got it wrong.'}</p>} pair={pair} guess={guess} first={first} box={verdict} live={live}>
        <div class="after">
          {lesson ? <button class="btn" onClick={() => { setLeaving(true); setTimeout(() => { setLeaving(false); setLearning(true); scrollTo(0, 0); }, calm() ? 0 : 330); }}>See what they left out</button> : last
            ? (only === undefined ? <button class="btn" onClick={again}>Play the round again</button> : <a class="btn" href="/find" onClick={go}>Find another petition</a>)
            : <button class="btn" onClick={next}>Next petition</button>}
          {only === undefined && tally.seen > 0 && <p>So far: you {tally.you} of {tally.seen}, the AI {tally.ai} of {tally.seen}</p>}
        </div>
      </Verdict>}
      {!guess && first && <Doubt pair={pair} first={first} settle={settle} box={doubt} />}

      {narrow && !guess && !first && <div class="bar" role="group" aria-labelledby="q">{SIDES.map(button)}</div>}

      <div class="corner">
        {pair.background && <Note label="Why they asked" title="Why they asked"><p>{pair.background}</p></Note>}
        <About />
      </div>
    </article>
  );
}

function Doubt({ pair, first, settle, box }: { pair: Pair; first: Side; settle: (s: Side) => void; box: { current: HTMLDivElement | null } }) {
  const r = pair.reading!, best = r.best.length ? find(letterOn(pair, first), r.best[0]) : undefined;
  return (
    <section class="doubt" ref={box} tabIndex={-1} role="dialog" aria-labelledby="doubt">
      <h2 id="doubt">Claude disagrees with you</h2>
      <p>You say letter {first}. Claude Haiku says letter {r.pick}, and it is {r.sure} out of 100 sure. {best ? <>It thinks this sentence in letter {first} is an answer:</> : `It found no single sentence in letter ${first} to show for it.`}</p>
      {best && <blockquote>{best.t}</blockquote>}
      <p>Claude is not always right. What do you say now?</p>
      <p class="pick"><button class="btn" onClick={() => settle(first)}>Stay with {first}</button> <button class="btn" onClick={() => settle(r.pick)}>Switch to {r.pick}</button></p>
    </section>
  );
}

function Lesson({ children }: { children: ComponentChildren }) {
  const p = patterns, rows: [string, { first: number; second: number }][] = [
    ['wording such as “will not” or “no plans”', p.refusal], ['“recognises”, “understands” or similar', p.understands],
    ['“committed to” or “commitment”', p.committed], ['a sum in millions or billions', p.money],
  ];
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  return (
    <section class="lesson" ref={box} tabIndex={-1} aria-labelledby="lesson">
      <div class="lead">
        <h2 id="lesson">What the letters MPs sent back left out</h2>
        <p class="big"><b>{p.refusal.first}</b><span>letters MPs sent back say “will not”, “no plans” or similar</span></p>
        <p class="big gold"><b>{p.refusal.second}</b><span>second replies do</span></p>
        <p>So when a letter reaches you, look for the sentence that says what will or will not happen. If it is not there, ask again.</p>
        <div class="pick"><a class="btn" href="/your-letter" onClick={go}>Bring your own letter</a>{children}</div>
      </div>
      <div class="paper lesson-sheet">
        <table>
          <caption>We counted some common wording in all {p.pairs} petitions.</caption>
          <thead><tr><th scope="col">Letters that contain</th><th scope="col">Sent back</th><th scope="col">Second reply</th></tr></thead>
          <tbody>{rows.map(([t, n]) => <tr key={t}><th scope="row">{t}</th>{[n.first, n.second].map((v, i) => <td key={i} data-l={i ? 'Second reply' : 'Sent back'}><b>{v}</b><i style={`--v: ${v / p.pairs}`} /></td>)}</tr>)}</tbody>
        </table>
        <p>Sympathy, promises and spending are about as common in both letters. “Will not” and “no plans” are not.</p>
      </div>
    </section>
  );
}

function Verdict({ pair, guess, first, box, live, facts, children }: { facts: ComponentChildren; pair: Pair; guess: Side; first: Side | null; box: { current: HTMLDivElement | null }; live: boolean; children: ComponentChildren }) {
  const r = pair.reading;
  const back = pair.sentBack, second = other(back);
  const right = guess === back, aiRight = r?.pick === back;
  const best = r?.best.length ? find(letterOn(pair, other(r.pick)), r.best[0]) : undefined;
  const key = pair.key && find(pair.second, pair.key.n);
  return (
    <section class={`verdict${live ? ' live' : ''}`} ref={box} tabIndex={-1} aria-live="polite">
      <h2>{right && 'Yes. '}<span>MPs sent back</span> <span class="gold">letter {back}{right && '.'}</span>{!right && <small>, not letter {guess}.</small>}</h2>
      {first && <p class="turn">{first === guess ? (right ? 'You were right to stay. Claude was wrong.' : 'You stayed, and Claude was right.') : (right ? 'You were right to switch.' : 'You were right the first time. Claude was wrong.')}</p>}
      {!first && r && !aiRight && <p class="turn">You and Claude both picked letter {r.pick}. Claude was wrong too.</p>}
      <Strip pair={pair} />
      {children}
      <Note label="How do we know?" title="How do we know?">
        <p>The petition page says: <q>The Petitions Committee requested a response which more directly addressed the request of the petition.</q> The first reply is dated {day(pair.firstReply)}; letter {second} followed on {day(pair.secondReply)}. <a href={pair.url}>See the petition page</a></p>
        {key && <p>Letter {back} does not have the marked words. {pair.key!.by === 'ai' ? 'Claude Haiku chose this sentence as the best answer.' : 'Our code found this sentence by its deciding words, because the AI picked the wrong letter.'} Does it answer the request? You can disagree.</p>}
        {r && <p>Claude Haiku read the same two letters in the same order, knowing one had been sent back but not which. It picked letter {r.pick}, {r.sure} out of 100 sure. {aiRight ? 'That matches the MPs.' : 'That does not match the MPs.'}{' '}
          {!best ? `It found no sentence in letter ${other(r.pick)} that gives an answer the other lacks.` : !aiRight && <>It chose this from letter {back} as the best answer: <q>{best.t}</q></>}</p>}
        {facts}
        {[back, second].map((s) => [s, s === back ? pair.firstSummary : pair.secondSummary] as const).filter(([, t]) => t).map(([s, t]) => <details key={s} class="summary"><summary>Open the summary line we took off letter {s}</summary><p>{t}</p><p class="small">The petition page prints this above the letter. Neither you nor the AI saw it, and it can hold the answer.</p></details>)}
      </Note>
    </section>
  );
}

/** The settling sentence, torn out and laid across the two letters. */
function Strip({ pair }: { pair: Pair }) {
  const key = pair.key && find(pair.second, pair.key.n), second = other(pair.sentBack);
  if (!key && !pair.secondSummary) return <p class="slip none">We have no single new sentence from letter {second} to show you.</p>;
  const said = key ? key.t : pair.secondSummary!;
  return (
    <figure class={`slip${said.length > 170 ? ' long' : ''}`}>
      <blockquote>{key ? stretches(key).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t)) : said}</blockquote>
      <figcaption>{key ? `Letter ${second}, the second reply. Letter ${pair.sentBack} does not have the marked words.` : 'The petition page prints this above the letter. Neither you nor the AI saw it before choosing. No single new sentence stood out in this letter, so we show the summary instead.'}</figcaption>
    </figure>
  );
}


function fit(title: HTMLElement | null, desk: HTMLElement | null, narrow: boolean) {
  if (title) { // measured again after each step, because the letterforms change a little with their size
    let k = 1; title.style.setProperty('--fit', '1');
    for (let i = 0; i < 4 && title.scrollWidth > title.clientWidth; i++) { k *= .996 * title.clientWidth / title.scrollWidth; title.style.setProperty('--fit', String(k)); }
  }
  if (!desk || desk.classList.contains('told')) return;
  desk.classList.add('measuring');
  const boxes = [...desk.querySelectorAll<HTMLElement>('.text')];
  const unit = desk.querySelector<HTMLElement>('.stamp')?.offsetWidth || 300, least = narrow ? 16 : Math.max(16, 14.5 * 300 / unit); // never under 14.5px
  for (const size of [...(narrow ? [19, 18, 17] : [21.5, 20.5, 19.5, 18.5, 17.5, 16.5]).filter((s) => s > least), least]) {
    desk.style.setProperty('--type', String(size));
    if (boxes.every((b) => b.scrollHeight <= b.clientHeight + 1)) break;
  }
  desk.dispatchEvent(new Event('fitted'));
  desk.classList.remove('measuring');
}

/** Sentences to show first. The rest are the same in both letters and stay folded away. */
function shown(pair: Pair, letter: Letter, point?: number): Set<number> | null {
  const all = letter.flat();
  if (canFold(pair)) return new Set(all.filter((s) => !s.same || s.n === point).map((s) => s.n));
  const keep = new Set(all.filter((s) => !s.same || s.n === point).map((s) => s.n));
  let n = all.filter((s) => keep.has(s.n)).reduce((n, s) => n + s.t.length, 0);
  for (const s of all) { if (keep.has(s.n)) continue; if (n + s.t.length > 545) break; keep.add(s.n); n += s.t.length; }
  return keep.size < all.length ? keep : null;
}

function Sheet({ pair, side, told, stamped, live, front, press, aim, foot }: { pair: Pair; side: Side; told: boolean; stamped: boolean; live: boolean; front: boolean; press?: () => void; aim: (on: boolean) => void; foot: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const text = useRef<HTMLDivElement>(null);
  const letter = letterOn(pair, side), sentBack = side === pair.sentBack;
  const back = told && sentBack;
  const point = told && pair.reading && side === other(pair.reading.pick) ? pair.reading.best[0] : undefined;
  const key = told && !sentBack ? pair.key?.n : undefined;
  const keep = shown(pair, letter, point);
  const own = open ? null : keep;
  // A letter too long for its sheet stops at the end of a sentence.
  const [cut, setCut] = useState(Infinity);
  useLayoutEffect(() => {
    const box = text.current!, desk = box.closest('.desk')!;
    const measure = () => {
      if (box.scrollHeight <= box.clientHeight + 1) return Infinity;
      const floor = box.getBoundingClientRect().top + (box.clientHeight - 62) * (box.getBoundingClientRect().height / box.offsetHeight);
      const all = [...box.querySelectorAll<HTMLElement>('[data-n]')], over = all.findIndex((s) => s.getBoundingClientRect().bottom > floor);
      return Number(all[Math.max(over < 0 ? all.length - 1 : over, 1)]?.dataset.n ?? Infinity); // the first sentence always shows, however long
    };
    const f = () => setCut(measure());
    desk.addEventListener('fitted', f); return () => desk.removeEventListener('fitted', f);
  }, []);
  const stop = told || open ? Infinity : cut;
  const rest = letter.flat().filter((s) => (keep && !keep.has(s.n)) || s.n >= cut && !told);
  // Bring the settling sentence into the sheet's own window before the pen reaches it, with a whole line at the top.
  const aimAt = () => {
    const box = text.current, m = box?.querySelector<HTMLElement>('.key');
    if (!box || !m) return;
    const want = m.offsetTop + m.offsetHeight < box.clientHeight - 24 ? 0 : m.offsetTop - (box.clientHeight > 400 ? box.clientHeight * .3 : 4);
    box.scrollTo({ top: want > 0 ? wholeLine(box, Math.min(want, box.scrollHeight - box.clientHeight)) : 0, behavior: live && !calm() ? 'smooth' : 'auto' });
  };
  useLayoutEffect(aimAt, [told]);
  // Once the ruling is in there is room for the whole of a short letter that answered.
  useEffect(() => {
    if (!told || sentBack || letter.flat().reduce((n, s) => n + s.t.length, 0) > 1250 || matchMedia('(max-width: 1151px)').matches) return;
    const t = setTimeout(() => { setOpen(true); requestAnimationFrame(() => requestAnimationFrame(aimAt)); }, live && !calm() ? 300 : 0);
    return () => clearTimeout(t);
  }, [told]);
  const tap = (e: MouseEvent) => { if (!(e.target as Element).closest('button, a, summary') && !String(getSelection())) press?.(); };
  return (
    <section class={`sheet letter paper side-${side}${told ? (back ? ' back' : ' kept') : ''}${stamped ? ' struck' : ''}${front ? ' front' : ''}`} aria-label={`Letter ${side}`} onClick={tap} onPointerEnter={(e) => e.pointerType === 'mouse' && aim(true)} onPointerLeave={() => aim(false)}>
      <header>
        <h2>Letter {side}</h2>
        {told && <p>{back ? 'The first reply' : 'The second reply'}</p>}
        {point !== undefined && <small class="by">underlined by Claude Haiku</small>}
      </header>
      <div class="text" ref={text} tabIndex={0} role="group" aria-label={`Text of letter ${side}`}>
        <Paras letter={letter} own={own} stop={stop} base={keep} mark={key} point={point} />
        {rest.length > 0 && <p class="fold"><button class="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? rest.every((s) => s.same) ? 'Fold away what is the same' : 'Show less' : `${rest.length} more ${rest.length === 1 ? 'sentence' : 'sentences'}${rest.every((s) => s.same) ? ', the same in both' : ''}`}</button></p>}
      </div>
      {(back || stamped) && <SentBack />}
      {foot && <footer>{foot}</footer>}
    </section>
  );
}

/** The nearest scroll position at or above `want` that starts on a whole line. */
function wholeLine(box: HTMLElement, want: number) {
  let top = 0;
  for (const p of box.querySelectorAll<HTMLElement>('p')) {
    if (p.offsetTop > want) break;
    const line = parseFloat(getComputedStyle(p).lineHeight), lines = Math.round(p.offsetHeight / line);
    top = p.offsetTop + Math.min(lines - 1, Math.floor((want - p.offsetTop) / line)) * line;
  }
  return top;
}

function Paras({ letter, own, stop, base, mark, point }: { stop: number; letter: Letter; own: Set<number> | null; base: Set<number> | null; mark?: number; point?: number }) {
  const hidden = (x: Sentence) => !!own && !own.has(x.n);
  const last = Math.max(...letter.flat().filter((s) => !hidden(s)).map((s) => s.n));
  return <>{letter.filter((p) => p.some((s) => !hidden(s))).map((p) => <p key={p[0].n}>{p.map((s, i) => {
    if (hidden(s)) return s.n > last || (i && hidden(p[i - 1])) ? null : <span key={s.n} class="gap" aria-hidden="true">[…] </span>;
    const text = s.n === mark ? <span class="key">{stretches(s).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t))}</span> : s.t;
    return s.n === point ? <span key={s.n} data-n={s.n} class={s.n >= stop ? 'beyond' : undefined}><span class="point">{text}</span> </span> : <span key={s.n} data-n={s.n} class={s.n >= stop ? 'beyond' : base && !base.has(s.n) ? 'same unfolded' : undefined}>{text} </span>;
  })}</p>)}</>;
}
