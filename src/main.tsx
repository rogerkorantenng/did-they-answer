import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './fonts.css';
import '@fontsource-variable/sofia-sans/wght.css';
import '@fontsource-variable/sofia-sans-extra-condensed/wght.css';
import '@fontsource/gelasio/400.css';
import '@fontsource/gelasio/600.css';
import './styles.css';
import './desk.css';
import { getIndex, type Index } from './data';
import { go, usePath } from './route';
import { Play } from './Play';
import { Record } from './Record';
import { Find } from './Find';
import YourLetter from './YourLetter';

const pages: [string, string][] = [['/', 'Play'], ['/find', 'Find'], ['/record', 'AI’s record'], ['/your-letter', 'Your letter']];

function App() {
  const path = usePath();
  const [index, setIndex] = useState<Index | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => { setFailed(false); getIndex().then(setIndex, () => setFailed(true)); }, [tries]);
  const pair = path.match(/^\/pair\/(\d+)$/);
  const missing = pair && index && !index.pairs.some((p) => p.id === Number(pair[1]));
  const name = pages.find(([p]) => p === path)?.[1];
  useEffect(() => { document.title = path === '/' || !name ? 'Did they answer?' : `${name} | Did they answer?`; }, [path]);

  const scene = path === '/' || !!pair;
  document.documentElement.classList.toggle('on-desk', scene);
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);

  return (
    <>
      <a class="skip" href="#main">Skip to the page</a>
      <header class="top">
        <a class="name" href="/" onClick={go}>Did they answer?</a>
        <button class="menu" aria-expanded={menu} aria-controls="pages" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav id="pages" class={menu ? 'open' : ''} aria-label="Pages">
          {pages.map(([p, t]) => <a key={p} href={p} onClick={go} aria-current={path === p ? 'page' : undefined}>{t}</a>)}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {path === '/your-letter' ? <YourLetter />
          : failed ? <p class="note">The petitions did not load. Check your connection, then <button class="link" onClick={() => setTries(tries + 1)}>try again</button>.</p>
          : !index ? <p class="note" role="status">Opening the letters…</p>
          : path === '/record' ? <Record index={index} />
          : path === '/find' ? <Find index={index} />
          : path === '/' || (pair && !missing) ? <Play index={index} only={pair ? Number(pair[1]) : undefined} />
          : <p class="note">{missing ? 'We do not have a pair of letters for that petition. ' : 'There is no page here. '}<a href="/" onClick={go}>Go to the letters</a>.</p>}
      </main>
      {!scene && <footer class="foot">
        <p>Petitions and replies: <a href="https://petition.parliament.uk">petition.parliament.uk</a>. Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>. In the game, the letters are shown without web addresses, sign-offs and summary lines.</p>
        <p>This site is not run by Parliament or the Government. It asks whether a reply deals with the request, never whether the request is a good idea.</p>
      </footer>}
    </>
  );
}
render(<App />, document.getElementById('app')!);
