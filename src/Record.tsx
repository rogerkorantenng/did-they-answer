import single from '../data/single-scores.json';
import { num, type Index, type Listed, type Tally } from './data';
import { go } from './route';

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

export function Record({ index }: { index: Index }) {
  const t = index.test, wrong = index.pairs.filter((p) => !p.right);
  const equal = index.pairs.filter((p) => p.shorter === 0.5).length;
  return (
    <article class="page">
      <h1>The AI picked the letter MPs sent back in {t.all.ai} of {t.all.pairs} petitions</h1>
      <p>Claude Haiku 5.5 read both letters for each petition in a random order, once, and had to choose. We wrote the test down before any letter was read, and the pass rule before any answer was scored. The right answer is always the MPs’ own decision.</p>
      <p>Length gives some of it away: second replies are often longer. So we also scored a rule that needs no AI, always choosing the shorter letter.</p>

      <div class="sheet tally" role="img" aria-label={groups(index.pairs).map((g) => `${g.name}: ${g.n}`).join('. ')}>
        {groups(index.pairs).map((g) => (
          <div key={g.name}>
            <p>{g.name}, {g.n}</p>
            <div class={`marks${g.ai ? '' : ' miss'}`}>{Array.from({ length: g.n }, (_, i) => <i key={i} />)}</div>
          </div>
        ))}
      </div>
      <p class="small">Each mark is one petition. In {equal} the letters are the same length: the drawing counts the rule as wrong there, the table gives it half.</p>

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

      <h2>The {wrong.length} it got wrong</h2>
      <ul class="misses">{wrong.map((p) => <li key={p.id}><a href={`/pair/${p.id}`} onClick={go}>{p.request}</a>, {p.sure} out of 100 sure</li>)}</ul>

      <h2>What this does not show</h2>
      <ul>
        <li>The AI knew that one of the two letters had been sent back. That is easier than judging a letter alone. In an earlier test it scored each letter by itself, not knowing there was another: the second letter scored higher in {single.secondHigher} of the {single.pairs}, the same in {single.same} and lower in {single.secondLower}.</li>
        <li>Claude Haiku may have met some of these pages in training. All {t.y2026.pairs} pairs from 2026, the least likely to be in it, were right, but that is a small number.</li>
        <li>In 30 petitions it got right, we checked the sentence it pointed to. All 30 were new in the second letter. 23 answered the request, 6 did so in part and 1 did not. Another Claude model did that reading, not a person.</li>
        <li>MPs may have had reasons beyond the text. A reply they did not send back is not proof that it answered.</li>
      </ul>

      <h2>Where the letters come from</h2>
      <p>Petitions with 10,000 signatures get a written reply from the Government. The Petitions Committee, a group of MPs from different parties, can ask for a better one. We found 161 petitions since 2020 where the page shows a second reply after the first. We left out 8: in 6 both letters have the same main text, and in 2 the page gives a different reason or none.</p>
      <p>Both letters lose the same things: the one-line summary, the notice about the second reply, the department’s sign-off and web addresses. The summary line sometimes answers the request by itself, so you can open it once you have chosen. The opening round starts with a short, clear example we picked by hand. The rest follow a rule: under 1,100 words together, similar in length, mostly different wording, and as many where the second letter is longer as where it is not. The AI got all of those right, so we added its shortest mistake of the same kind, in second place, for visitors to see.</p>
      <p>The code marks which words are new. The AI only returns letter names, a number and sentence numbers; the page looks up the words, so it cannot misquote.</p>
    </article>
  );
}
