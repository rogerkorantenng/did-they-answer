import { num, type Index, type Listed, type Tally } from './data';
import { go } from './route';
import { Note } from './ui';
import './pages.css';

const pct = (n: number) => Math.round(n * 100);
const range = (i: [number, number]) => `${pct(i[0])} to ${pct(i[1])}%`;

function Row({ name, t }: { name: string; t: Tally }) {
  return <tr><th scope="row">{name}</th><td data-l="Pairs">{t.pairs}</td><td data-l="AI right"><b>{t.ai}</b> <span>({pct(t.ai / t.pairs)}%, range {range(t.aiInterval)})</span></td><td data-l="Shorter letter right"><b>{num(t.shorter)}</b> <span>({pct(t.shorter / t.pairs)}%, range {range(t.shorterInterval)})</span></td></tr>;
}

export function groups(pairs: Listed[]) {
  const by = (right: boolean, shorter: number[]) => pairs.filter((p) => p.right === right && shorter.includes(p.shorter)).length;
  return [
    { name: 'Both right', n: by(true, [1]), ai: true, rule: true },
    { name: 'Only the AI right', n: by(true, [0, 0.5]), ai: true, rule: false },
    { name: 'Only the shorter-letter rule right', n: by(false, [1]), ai: false, rule: true },
    { name: 'Both wrong', n: by(false, [0, 0.5]), ai: false, rule: false },
  ];
}

/** Marks in one line of the count. */
const ROW = 20;

export function Record({ index }: { index: Index }) {
  const t = index.test, wrong = index.pairs.filter((p) => !p.right);
  const equal = index.pairs.filter((p) => p.shorter === 0.5).length;
  const all = groups(index.pairs);
  let line = 0; // the marks are laid down line by line, over all four groups
  return (
    <article class="page record">
      <h1>The AI picked the letter MPs sent back in <span class="score"><b>{t.all.ai}</b> <span>of {t.all.pairs}</span></span> petitions</h1>
      <p class="who">Claude Haiku 5.5 read both letters for each petition in a random order, once, and had to choose.</p>

      <section class="paper count-sheet" aria-label="The count">
        <p class="legend">Each mark is one petition. <span><i class="mark" /> AI right</span> <span><i class="mark miss" /> AI wrong</span></p>
        <div class="tally" role="img" aria-label={all.map((g) => `${g.name}: ${g.n}`).join('. ')}>
          {all.map((g) => {
            const from = line;
            line += Math.ceil(g.n / ROW);
            return <div key={g.name}>
              <p>{g.name}<span class="unseen">, </span><b>{g.n}</b></p>
              <div class="marks">{Array.from({ length: g.n }, (_, i) => <i key={i} class={g.ai ? 'mark' : 'mark miss'} style={{ animationDelay: `${250 + (from + Math.floor(i / ROW)) * 85}ms` }} />)}</div>
            </div>;
          })}
        </div>
        <p class="rule">Second replies are often longer, so we also scored a rule that needs no AI: always choosing the shorter letter. That gets about {Math.round(t.all.shorter)}.</p>
      </section>

      <div class="more">
        <Note label="Where Claude and the MPs disagreed" title="Where Claude and the MPs disagreed">
          <p>These {wrong.length} are good ones to try yourself.</p>
          <ul class="misses rows">{wrong.map((p) => <li key={p.id}><a href={`/pair/${p.id}`} onClick={go}>{p.request}<i /></a><span class="unseen">, </span><span>{p.sure} out of 100 sure</span></li>)}</ul>
        </Note>
        <Note label="How the test was run" title="How the test was run">
          <p>We wrote the test down before it compared a single pair, and the pass rule before any answer was scored. The right answer is always the MPs’ own decision.</p>
      <div class="wide"><table>
        <thead><tr><th scope="col">Which petitions</th><th scope="col">Pairs</th><th scope="col">AI right</th><th scope="col">Shorter letter right</th></tr></thead>
        <tbody>
          <Row name="All we could use" t={t.all} />
          <Row name="Matched so length is no clue" t={t.lengthBalanced} />
          <Row name="Second letter is not longer" t={t.secondNotLonger} />
          <Row name="First answered before the July 2024 election" t={t.beforeElection} />
          <Row name="First answered after it" t={t.afterElection} />
        </tbody>
      </table></div>
          <p class="small">The range is a 95% interval. Leaving out letters of the same length, just one of the two was right in {t.aiOnlyRight + t.shorterOnlyRight} petitions, and it was the AI in {t.aiOnlyRight} of them. Another simple rule, choosing the letter that uses fewer words from the petition’s title, gets {t.titleRule}.</p>
          <p>It also says how sure it is, and that is worth something: {t.bySureness.map((b, i) => `${i ? (i === 2 ? ' and ' : ', ') : ''}${b.ai} of ${b.pairs} right when it said ${b.low} to ${b.high} out of 100`).join('')}.</p>
          <p class="small">Each mark is one petition. In {equal} the letters are the same length: the drawing counts the rule as wrong there, the table gives it half.</p>
          <h3>What it reads, and what it gives back</h3>
          <p>Claude gets the petition and both letters, with every sentence numbered, and is told that one of the two was sent back. It returns a letter, a number for how sure it is, and the sentences it relied on. Our code looks up the words, so every quote on this site is in the Government’s own words. Only web addresses are taken out.</p>
          <p>We checked the sentence it pointed to in 30 petitions. All 30 were new in the second letter. A second Claude model read them: 23 answered the request in full, 6 in part and 1 did not.</p>
          <h3>Where the letters come from</h3>
          <p>Petitions with 10,000 signatures get a written reply from the Government. The Petitions Committee, a group of MPs from different parties, can ask for a better one. We compared 153 petitions, first answered between March 2020 and November 2026, where the page keeps both letters.</p>
          <p>Both letters lose the same things: the one-line summary, the notice about the second reply, the department’s sign-off and web addresses. The summary line sometimes answers the request by itself, so you can open it once you have chosen. The opening round starts with a short, clear example we picked by hand. The rest follow a rule: under 1,100 words together, similar in length, mostly different wording, as many where the second letter is longer as where it is not, and letter A sent back as often as letter B over the round. The AI got all of those right, so we added its shortest mistake of the same kind, in second place, for visitors to see.</p>
        </Note>
      </div>
    </article>
  );
}
