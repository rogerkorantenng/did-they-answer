import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import patterns from '../data/patterns.json';
import { canFold, find, getPair, letterOn, num, other, stretches, type Index, type Letter, type Pair, type Sentence, type Side } from './data';
import { go } from './route';
import { bringDown } from './stamp';
import { calm, Note, SentBack, useNarrow } from './ui';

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
  const scene = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false); // the stamp is played once, when the visitor settles
  const [up, setUp] = useState<Side | null>(null); // the letter picked up on a wide screen
  const [front, setFront] = useState<Side>('A'); // the letter on top of the pile on a phone
  const narrow = useNarrow();

  const fetchPair = () => {
    setFailed(false); setPair(null);
    let live = true;
    getPair(id).then((p) => { if (live) { setPair(p); setGuess(guesses.get(id) ?? null); setFirst(null); setLive(false); setUp(null); setFront('A'); } }, () => live && setFailed(true));
    return () => { live = false; };
  };
  useEffect(fetchPair, [id]);
  useEffect(() => { if (pair && only) document.title = `${pair.request} | Did they answer?`; }, [pair, only]);

  useLayoutEffect(() => { if (live && guess && scene.current) bringDown(scene.current); }, [live, guess]);

  if (failed) return <div class="wait"><div class="paper blank"><p>This petition did not load.</p><button class="btn" onClick={fetchPair}>Try again</button></div></div>;
  if (!pair || pair.id !== id) return <Waiting />;

  const show = (box: { current: HTMLElement | null }) => requestAnimationFrame(() => {
    box.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  });
  // The AI speaks up only when it disagrees. Then the visitor may switch.
  const choose = (s: Side) => {
    if (pair.reading && pair.reading.pick !== s) { setFirst(s); show(doubt); } else settle(s);
  };
  const settle = (s: Side) => {
    const listed = index.pairs.find((p) => p.id === id)!;
    guesses.set(id, s);
    tally = { seen: tally.seen + 1, you: tally.you + +(s === pair.sentBack), ai: tally.ai + +listed.right, shorter: tally.shorter + listed.shorter };
    setUp(null); setLive(true); setGuess(s); show(verdict);
  };
  const next = () => {
    place = at + 1; setAt(place); scrollTo(0, 0);
    setTimeout(() => top.current?.focus({ preventScroll: true }), 60);
  };

  const again = () => {
    index.round.forEach((i) => guesses.delete(i));
    tally = { seen: 0, you: 0, ai: 0, shorter: 0 };
    place = 0; setGuess(null); setFirst(null); setAt(0); scrollTo(0, 0);
    setTimeout(() => top.current?.focus({ preventScroll: true }), 60);
  };

  const last = only !== undefined || at >= index.round.length - 1;
  const lesson = guess && only === undefined && (at === LESSON_AT || last);
  const buttons = (s: Side) => <button key={s} class="btn" onClick={() => choose(s)}>{s} was sent back</button>;
  return (
    <article class="play">
      <section class={`prompt${guess || first ? ' said-so' : ''}`}>
        {guess ? <Verdict pair={pair} guess={guess} first={first} box={verdict} live={live}>
            <div class="after">
              {last
                ? (only === undefined ? <button class="btn" onClick={again}>Play the round again</button> : <a class="btn" href="/find" onClick={go}>Find another petition</a>)
                : <button class="btn" onClick={next}>Next petition</button>}
              {tally.seen > 0 && <p>So far: you {tally.you} of {tally.seen}, the AI {tally.ai} of {tally.seen}</p>}
            </div>
          </Verdict>
          : first ? <Doubt pair={pair} first={first} settle={settle} box={doubt} />
          : <>
              <p class="count">{num(pair.signatures)} people asked:</p>
              <h1 ref={top} tabIndex={-1}>{pair.request}</h1>
              <p class="which" id="q">Two replies. MPs sent one back. Which?</p>
            </>}
      </section>

      {narrow && !guess && <div class="tabs" role="group" aria-label="Which letter is on top">{SIDES.map((s) => <button key={s} aria-pressed={front === s} onClick={() => setFront(s)}>Letter {s}</button>)}</div>}

      <div ref={scene} class={`desk${guess ? ' told' : ''}${live ? ' live' : ''}`}>
        {SIDES.map((s) => <Sheet key={`${id}${s}`} pair={pair} side={s} told={!!guess} live={live} up={up === s} front={front === s}
          press={() => (narrow ? setFront(s) : setUp(up === s ? null : s))}
          foot={!guess && !first && !narrow ? buttons(s) : null} />)}
        {guess && <Strip pair={pair} />}
        <img class="marker" src="/desk/marker.webp" alt="" />
        <div class="stamp" aria-hidden="true"><i /><img class="lying" src="/desk/lying.webp" alt="" /><img class="standing" src="/desk/stamp.webp" alt="" /></div>
      </div>

      {narrow && !guess && !first && <div class="bar" role="group" aria-labelledby="q">{SIDES.map(buttons)}</div>}

      <div class="corner">
        {pair.background && <Note label="Why they asked" title="Why they asked"><p>{pair.background}</p></Note>}
        <Note label="About the letters" title="About the letters">
          <p>The Government wrote back twice, because MPs sent the first letter back and asked for one that dealt <q>more directly</q> with the request.</p>
          <p>Petitions and replies: <a href="https://petition.parliament.uk">petition.parliament.uk</a>. Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>. In the game, the letters are shown without web addresses, sign-offs and summary lines.</p>
          <p>This site is not run by Parliament or the Government. It asks whether a reply deals with the request, never whether the request is a good idea.</p>
        </Note>
      </div>
      {lesson && <Lesson />}
    </article>
  );
}

function Doubt({ pair, first, settle, box }: { pair: Pair; first: Side; settle: (s: Side) => void; box: { current: HTMLDivElement | null } }) {
  const r = pair.reading!, best = r.best.length ? find(letterOn(pair, first), r.best[0]) : undefined;
  return (
    <section class="doubt" ref={box} tabIndex={-1}>
      <h2>Claude disagrees with you</h2>
      <p>You say MPs sent back letter {first}. Claude Haiku says letter {r.pick}, and it is {r.sure} out of 100 sure. {best ? <>It thinks this sentence in letter {first} is an answer:</> : `It found no single sentence in letter ${first} to show for it.`}</p>
      {best && <blockquote>{best.t}</blockquote>}
      <p>Claude is not always right. What do you say now?</p>
      <p class="pick"><button class="btn" onClick={() => settle(first)}>Stay with {first}</button> <button class="btn" onClick={() => settle(r.pick)}>Switch to {r.pick}</button></p>
    </section>
  );
}

function Lesson() {
  const p = patterns, rows: [string, { first: number; second: number }][] = [
    ['“recognises”, “understands” or similar', p.understands], ['“committed to” or “commitment”', p.committed],
    ['a sum in millions or billions', p.money], ['a plain refusal, such as “will not” or “no plans”', p.refusal],
  ];
  return (
    <section class="lesson">
      <h2>What the letters MPs sent back left out</h2>
      <p>We counted some common wording in all {p.pairs} petitions. Sympathy, promises and spending are about as common in both letters. The plain no is not.</p>
      <table>
        <thead><tr><th scope="col">Letters that contain</th><th scope="col">Sent back</th><th scope="col">Second reply</th></tr></thead>
        <tbody>{rows.map(([t, n]) => <tr key={t}><th scope="row">{t}</th><td data-l="Sent back">{n.first}</td><td data-l="Second reply">{n.second}</td></tr>)}</tbody>
      </table>
      <p>So when a letter reaches you, look for the sentence that says what will or will not happen. If it is not there, ask again.</p>
      <p><a class="btn" href="/your-letter" onClick={go}>Bring your own letter</a></p>
    </section>
  );
}

function Verdict({ pair, guess, first, box, live, children }: { pair: Pair; guess: Side; first: Side | null; box: { current: HTMLDivElement | null }; live: boolean; children: ComponentChildren }) {
  const r = pair.reading;
  const back = pair.sentBack, second = other(back);
  const right = guess === back, aiRight = r?.pick === back;
  const best = r?.best.length ? find(letterOn(pair, other(r.pick)), r.best[0]) : undefined;
  const key = pair.key && find(pair.second, pair.key.n);
  return (
    <section class={`verdict${live ? ' live' : ''}`} ref={box} tabIndex={-1} aria-live="polite">
      <div class="ruling">
        <h2>{right ? `Yes. MPs sent back letter ${back}.` : `MPs sent back letter ${back}, not letter ${guess}.`}</h2>
        <p class="line">{key ? `Letter ${second} has the words it was missing.` : pair.secondSummary ? 'The answer is in a line above the second reply.' : `We have no single new sentence from letter ${second} to show you.`}{' '}
          <Note label="How do we know?" title="How do we know?">
            <p>The petition page says: <q>The Petitions Committee requested a response which more directly addressed the request of the petition.</q> The first reply is dated {day(pair.firstReply)}; letter {second} followed on {day(pair.secondReply)}. <a href={pair.url}>See the petition page</a></p>
            {key && <p>Letter {back} does not have the marked words. {pair.key!.by === 'ai' ? 'Claude Haiku chose this sentence as the best answer.' : 'Our code found this sentence by its deciding words, because the AI picked the wrong letter.'} Does it answer the request? You can disagree.</p>}
            {r && <p>Claude Haiku read the same two letters in the same order, knowing one had been sent back but not which. It picked letter {r.pick}, {r.sure} out of 100 sure. {aiRight ? 'That matches the MPs.' : 'That does not match the MPs.'}{' '}
              {!best ? `It found no sentence in letter ${other(r.pick)} that gives an answer the other lacks.` : !aiRight && <>It chose this from letter {back} as the best answer: <q>{best.t}</q></>}</p>}
          </Note></p>
        {first && <p class="turn">{first === guess ? (right ? 'You were right to stay. Claude was wrong.' : 'You stayed, and Claude was right.') : (right ? 'You were right to switch.' : 'You were right the first time. Claude was wrong.')}</p>}
      </div>
      {children}
    </section>
  );
}

/** The settling sentence, torn out and laid across the two letters. */
function Strip({ pair }: { pair: Pair }) {
  const key = pair.key && find(pair.second, pair.key.n), second = other(pair.sentBack);
  if (!key && !pair.secondSummary) return null;
  const said = key ? key.t : pair.secondSummary!;
  return (
    <figure class={`slip${said.length > 170 ? ' long' : ''}`}>
      <blockquote>{key ? stretches(key).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t)) : said}</blockquote>
      <figcaption>{key ? `From letter ${second}. The marked words are not in letter ${pair.sentBack}.` : 'The petition page prints this above the letter. Neither you nor the AI saw it before choosing. No single new sentence stood out in this letter, so we show the summary instead.'}</figcaption>
    </figure>
  );
}

const Waiting = () => <div class="wait" role="status"><div class="paper blank" /><div class="paper blank" /><p>Opening the letters…</p></div>;

/** Sentences to show first. The rest are the same in both letters and stay folded away. */
function shown(pair: Pair, letter: Letter, point?: number): Set<number> | null {
  const all = letter.flat();
  if (canFold(pair)) return new Set(all.filter((s) => !s.same || s.n === point).map((s) => s.n));
  const keep = new Set(all.filter((s) => !s.same || s.n === point).map((s) => s.n));
  let n = all.filter((s) => keep.has(s.n)).reduce((n, s) => n + s.t.length, 0);
  for (const s of all) { if (keep.has(s.n)) continue; if (n + s.t.length > 400) break; keep.add(s.n); n += s.t.length; }
  return keep.size < all.length ? keep : null;
}

function Sheet({ pair, side, told, live, up, front, press, foot }: { pair: Pair; side: Side; told: boolean; live: boolean; up: boolean; front: boolean; press: () => void; foot: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const text = useRef<HTMLDivElement>(null);
  const letter = letterOn(pair, side), sentBack = side === pair.sentBack;
  const back = told && sentBack;
  const point = told && pair.reading && side === other(pair.reading.pick) ? pair.reading.best[0] : undefined;
  const key = told && !sentBack ? pair.key?.n : undefined;
  const keep = shown(pair, letter, point);
  const own = open ? null : keep;
  const rest = keep ? letter.flat().filter((s) => !keep.has(s.n)) : [];
  const size = letter.flat().filter((s) => !own || own.has(s.n)).reduce((n, s) => n + s.t.length, 0);
  // Bring the settling sentence into the sheet's own window before the pen reaches it.
  useLayoutEffect(() => {
    const box = text.current, m = box?.querySelector<HTMLElement>('.key');
    if (box && m) box.scrollTo({ top: Math.max(0, m.offsetTop - box.clientHeight * .3), behavior: live && !calm() ? 'smooth' : 'auto' });
  }, [told]);
  const tap = (e: MouseEvent) => { if (!(e.target as Element).closest('button, a, summary') && !String(getSelection())) press(); };
  return (
    <section class={`sheet letter paper side-${side}${told ? (back ? ' back' : ' kept') : ''}${up ? ' up' : ''}${front ? ' front' : ''}`} aria-label={`Letter ${side}`} onClick={tap}>
      <header>
        <h2>Letter {side}</h2>
        {told && <p>{back ? 'The first reply' : 'The second reply'}</p>}
      </header>
      <div class={`text ${size < 520 ? 'large' : size < 900 ? 'middle' : 'small-type'}`} ref={text} tabIndex={0} role="group" aria-label={`Text of letter ${side}`}>
        <Paras letter={letter} own={own} mark={key} point={point} />
        {rest.length > 0 && <p class="fold"><button class="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fold away what is the same' : `${rest.length} more ${rest.length === 1 ? 'sentence' : 'sentences'}, the same in both`}</button></p>}
      </div>
      {back && <SentBack />}
      {foot && <footer>{foot}</footer>}
    </section>
  );
}

function Paras({ letter, own, mark, point }: { letter: Letter; own: Set<number> | null; mark?: number; point?: number }) {
  const hidden = (x: Sentence) => !!own && !own.has(x.n);
  const last = Math.max(...letter.flat().filter((s) => !hidden(s)).map((s) => s.n));
  return <>{letter.filter((p) => p.some((s) => !hidden(s))).map((p) => <p key={p[0].n}>{p.map((s, i) => {
    if (hidden(s)) return s.n > last || (i && hidden(p[i - 1])) ? null : <span key={s.n} class="gap" aria-hidden="true">[…] </span>;
    const text = s.n === mark ? <span class="key">{stretches(s).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t))}</span> : s.t;
    return s.n === point ? <span key={s.n}><span class="point">{text}</span><small class="by"> Claude Haiku pointed here. </small></span> : <span key={s.n}>{text} </span>;
  })}</p>)}</>;
}
