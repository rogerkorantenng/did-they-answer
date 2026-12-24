import { useEffect, useRef, useState } from 'preact/hooks';
import { blocks, canFold, find, getPair, letterOn, num, other, stretches, type Index, type Letter, type Pair, type Side } from './data';
import { go } from './route';

type Tally = { seen: number; you: number; ai: number; shorter: number };
// Kept only while the page is open.
let tally: Tally = { seen: 0, you: 0, ai: 0, shorter: 0 };
const guesses = new Map<number, Side>();
let place = 0;

const day = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const SIDES: Side[] = ['A', 'B'];

export function Play({ index, only }: { index: Index; only?: number }) {
  const [at, setAt] = useState(place);
  const id = only ?? index.round[at];
  const [pair, setPair] = useState<Pair | null>(null);
  const [failed, setFailed] = useState(false);
  const [guess, setGuess] = useState<Side | null>(null);
  const [side, setSide] = useState<Side>('A');
  const verdict = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLHeadingElement>(null);

  const fetchPair = () => {
    setFailed(false); setPair(null);
    let live = true;
    getPair(id).then((p) => { if (live) { setPair(p); setGuess(guesses.get(id) ?? null); setSide('A'); } }, () => live && setFailed(true));
    return () => { live = false; };
  };
  useEffect(fetchPair, [id]);
  useEffect(() => { if (pair && only) document.title = `${pair.request} | Did they answer?`; }, [pair, only]);

  if (failed) return <p class="note">This petition did not load. <button class="link" onClick={fetchPair}>Try again</button></p>;
  if (!pair || pair.id !== id) return <p class="note" role="status">Opening the letters…</p>;

  const choose = (s: Side) => {
    const listed = index.pairs.find((p) => p.id === id)!;
    guesses.set(id, s);
    tally = { seen: tally.seen + 1, you: tally.you + +(s === pair.sentBack), ai: tally.ai + +listed.right, shorter: tally.shorter + listed.shorter };
    setGuess(s); setSide(other(pair.sentBack));
    requestAnimationFrame(() => {
      verdict.current?.focus({ preventScroll: true });
      verdict.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  };
  const next = () => {
    place = at + 1; setAt(place); scrollTo(0, 0);
    setTimeout(() => top.current?.focus({ preventScroll: true }), 60);
  };

  const again = () => {
    index.round.forEach((i) => guesses.delete(i));
    tally = { seen: 0, you: 0, ai: 0, shorter: 0 };
    place = 0; setGuess(null); setAt(0); scrollTo(0, 0);
    setTimeout(() => top.current?.focus({ preventScroll: true }), 60);
  };

  const last = only !== undefined || at >= index.round.length - 1;
  return (
    <article class="play">
      <section class="envelope">
        <div class="window">
          <p>{num(pair.signatures)} people asked the UK Government to</p>
          <h1 ref={top} tabIndex={-1}>{pair.request}</h1>
          {pair.background && <details><summary>Why they asked</summary><p>{pair.background}</p></details>}
        </div>
      </section>

      {guess ? <Verdict pair={pair} guess={guess} box={verdict} />
        : <p class="ask">The Government wrote back twice, because MPs sent the first letter back and asked for one that dealt <q>more directly</q> with the request. <strong>Which letter did they send back?</strong></p>}

      <div class="tabs" role="group" aria-label="Show a letter">
        {SIDES.map((s) => <button key={s} aria-pressed={side === s} onClick={() => setSide(s)}>Letter {s}{guess && s === pair.sentBack && <span>, sent back</span>}</button>)}
      </div>
      <div class={`desk${guess ? ' told' : ''}`}>
        {SIDES.map((s) => <Sheet key={`${id}${s}`} pair={pair} side={s} told={!!guess} shown={side === s} />)}
      </div>

      {!guess
        ? <div class="bar"><span id="q">Which one was sent back?</span><div role="group" aria-labelledby="q">{SIDES.map((s) => <button key={s} class="btn" onClick={() => choose(s)}>{s} was sent back</button>)}</div></div>
        : <div class="after">
            {tally.seen > 0 && <p>So far: you {tally.you} of {tally.seen}, the AI {tally.ai} of {tally.seen}. Always choosing the shorter letter would have got {tally.shorter}.</p>}
            <p>Over all {index.test.all.pairs} petitions, the AI matched the MPs in {index.test.all.ai} and always choosing the shorter letter in about {Math.round(index.test.all.shorter)}.{id === index.shownMiss && only === undefined && ' The rule for this round brought up no AI mistakes, so we added this one for you to see.'}</p>
            {last
              ? <p>{only === undefined && 'That is the whole opening round. '}<a class="btn" href="/find" onClick={go}>Find another petition</a> <a class="btn-quiet" href="/record" onClick={go}>See the AI’s full record</a>{only === undefined && <> <button class="btn-quiet" onClick={again}>Play the round again</button></>}</p>
              : <button class="btn" onClick={next}>Next petition</button>}
          </div>}
    </article>
  );
}

function Verdict({ pair, guess, box }: { pair: Pair; guess: Side; box: { current: HTMLDivElement | null } }) {
  const r = pair.reading;
  const back = pair.sentBack, second = other(back);
  const right = guess === back, aiRight = r?.pick === back;
  const best = r?.best.length ? find(letterOn(pair, other(r.pick)), r.best[0]) : undefined;
  const key = pair.key && find(pair.second, pair.key.n);
  return (
    <section class="verdict" ref={box} tabIndex={-1} aria-live="polite">
      <span class="returned" aria-hidden="true"><span>Letter {back}</span><span>sent back</span></span>
      <h2>{right ? `Yes. MPs sent back letter ${back}.` : `MPs sent back letter ${back}, not letter ${guess}.`}</h2>
      {!key && (pair.secondSummary
        ? <figure class="slip"><p>The summary line above letter {second}, the second reply, says:</p><blockquote>{pair.secondSummary}</blockquote><figcaption>The petition page prints this above the letter. We took it off, so neither you nor the AI saw it. We show it because we have no single new sentence from the letter to show you.</figcaption></figure>
        : <p class="slip">We have no single new sentence from letter {second} to show you.</p>)}
      {key && <figure class="slip">
        <p>Letter {second}, the second reply, says:</p>
        <blockquote>{stretches(key).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t))}</blockquote>
        <figcaption>Letter {back} does not have the marked words. {pair.key!.by === 'ai' ? 'Claude Haiku chose this sentence as the best answer.' : 'Our code found this sentence by its deciding words, because the AI picked the wrong letter.'} Does it answer the request? You can disagree.</figcaption>
      </figure>}
      <div class="said">
        <p>The petition page says: <q>The Petitions Committee requested a response which more directly addressed the request of the petition.</q> The first reply is dated {day(pair.firstReply)}; letter {second} followed on {day(pair.secondReply)}. <a href={pair.url}>See the petition page</a></p>
        {r && <p>Claude Haiku read the same two letters in the same order, knowing one had been sent back but not which. It picked letter {r.pick}, {r.sure} out of 100 sure. {aiRight ? 'That matches the MPs.' : 'That does not match the MPs.'}{' '}
          {!best ? `It found no sentence in letter ${other(r.pick)} that gives an answer the other lacks.` : !aiRight && <>It chose this from letter {back} as the best answer: <q>{best.t}</q></>}</p>}
        <p>{pair.second.flat().some((s) => s.new.length) ? <>In letter {second} below, all the <mark>marked words</mark> are new or reworded.</> : `We found no new wording in letter ${second}, beyond small changes.`}</p>
      </div>
    </section>
  );
}

function Sheet({ pair, side, told, shown }: { pair: Pair; side: Side; told: boolean; shown: boolean }) {
  const [open, setOpen] = useState(false);
  const letter = letterOn(pair, side);
  const back = told && side === pair.sentBack;
  const point = told && pair.reading && side === other(pair.reading.pick) ? pair.reading.best[0] : undefined;
  const parts = blocks(letter);
  const fold = canFold(pair);
  const summary = side === pair.sentBack ? pair.firstSummary : pair.secondSummary;
  const folded = fold && parts.some((b) => b.shared && b.words >= 25);
  return (
    <section class={`sheet letter${shown ? '' : ' off'}${back ? ' back' : ''}`} aria-label={`Letter ${side}`}>
      <header>
        <h2>Letter {side}</h2>
        {told && <p>{back ? 'The first reply' : 'The second reply'}</p>}
        {back && <span class="returned"><span>Sent back</span><span>by MPs</span></span>}
      </header>
      {folded && <button class="link unfold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fold away what both letters say' : 'Show the whole letter'}</button>}
      {parts.map((b, i) => fold && b.shared && b.words >= 25 && !open
        ? <p key={i} class="fold">Both letters say the same here, for {b.words} words.</p>
        : <Paras key={i} letter={b.paras} marks={told && !back} point={point} />)}
      {pair.department && <p class="from">{pair.department}</p>}
      {told && summary && <details class="summary"><summary>Open the summary line we took off this letter</summary><p>{summary}</p><p class="small">The petition page prints this above the letter. Neither you nor the AI saw it, and it can hold the answer.</p></details>}
    </section>
  );
}

function Paras({ letter, marks, point }: { letter: Letter; marks: boolean; point?: number }) {
  return <>{letter.map((p) => <p key={p[0].n}>{p.map((s) => {
    const text = marks ? stretches(s).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t)) : s.t;
    return s.n === point ? <span key={s.n}><span class="point">{text}</span><small class="by"> Claude Haiku pointed here. </small></span> : <span key={s.n}>{text} </span>;
  })}</p>)}</>;
}
