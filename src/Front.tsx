import { splitLetter } from './worked';
import { examples } from './Envelopes';
import { go } from './route';
import { openExample } from './YourLetter';
import './front.css';

const worked = examples.find((e) => e.id === 'L08')!, ask = worked.reading.asks[0], letter = splitLetter(worked);

/** The first screen: one real letter already read, and one way to do the same with yours. */
export function Front() {
  return (
    <div class="opening">
      <div class="front-lead">
        <h1>A long letter came back. Did they answer?</h1>
        <p>Paste what you asked and what they wrote. Claude marks the closest sentences, you decide, and you leave with a reply to send.</p>
        <a class="btn" href="/your-letter" onClick={go}>Check my letter</a>
        <a class="quiet front-play" href="/play" onClick={go}>Or play the petition game</a>
      </div>
      <section class="front-worked" aria-labelledby="front-asked">
        <div class="paper front-asked">
          <h2 id="front-asked">A real question to {worked.body}</h2>
          <p>{letter.question}</p>
        </div>
        <div class="paper front-letter">
          <h2>What they wrote back</h2>
          {letter.paragraphs.map((p) => <p key={p[0].n}>{p.map((s) => [ask.sentences.includes(s.n) ? <mark key={s.n}>{s.t}</mark> : s.t, ' '])}</p>)}
        </div>
        <div class="front-gap">
          <p><b>Was there any follow-up?</b> The letter does not say. The marked sentence is the closest one Claude found.</p>
          <button type="button" class="link" onClick={() => openExample(worked)}>See the reply to this letter</button>
        </div>
      </section>
    </div>
  );
}
