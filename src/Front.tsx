import { useEffect, useState } from 'preact/hooks';
import { getPair, letterOn, type Index, type Pair, type Side } from './data';
import { Envelopes } from './Envelopes';
import { go } from './route';
import { openExample } from './YourLetter';
import './front.css';

/** The first screen: your own letter and the game, side by side and the same size. */
export function Front({ index }: { index: Index | null }) {
  const [pair, setPair] = useState<Pair | null>(null);
  const first = index?.round[0];
  useEffect(() => { if (first) getPair(first).then(setPair, () => {}); }, [first]);
  const sheet = (s: Side) => (
    <span class={`paper front-sheet front-${s}`}>
      <b>Letter {s}</b>
      {pair && letterOn(pair, s).slice(0, 3).map((p) => <span key={p[0].n}>{p.map((x) => x.t).join(' ')}</span>)}
    </span>
  );
  return (
    <div class="opening">
      <h1>A long letter came back. Did they answer?</h1>
      <section class="front-way" aria-labelledby="front-mine">
        <h2 id="front-mine">Check my letter</h2>
        <p>Paste your question and their reply. See the sentences closest to an answer, decide, and leave with a reply to send.</p>
        <a class="btn" href="/your-letter" onClick={go}>Check my letter</a>
        <p class="front-try" id="front-try">Or open a real one:</p>
        <div class="front-envs" role="group" aria-labelledby="front-try"><Envelopes open={openExample} /></div>
      </section>
      <section class="front-way" aria-labelledby="front-game">
        <h2 id="front-game">Play the petition game</h2>
        <p>The Government replied twice to the same petition, because MPs sent one letter back. Can you tell which one?</p>
        <a class="btn" href="/play" onClick={go}>Play</a>
        <a class="front-table" href="/play" onClick={go} tabIndex={-1} aria-hidden="true">{sheet('A')}{sheet('B')}<img src="/desk/scene/stamp-rest.webp" alt="" /></a>
      </section>
    </div>
  );
}
