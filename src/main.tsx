import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './fonts.css';
import './styles.css';
import './desk.css';
import { getIndex, type Index } from './data';
import { go, usePath } from './route';
import { Play } from './Play';
import { Alone, Waiting } from './ui';
import { Record } from './Record';
import { Find } from './Find';
import { Front } from './Front';
import YourLetter from './YourLetter';

const pages: [string, string][] = [['/play', 'Play'], ['/find', 'Find'], ['/record', 'AI’s record'], ['/your-letter', 'Your letter']];

function App() {
  const path = usePath();
  const [index, setIndex] = useState<Index | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => { setFailed(false); getIndex().then(setIndex, () => setFailed(true)); }, [tries]);
  const pair = path.match(/^\/pair\/(\d+)$/);
  const missing = pair && index && !index.pairs.some((p) => p.id === Number(pair[1]));
  const name = pages.find(([p]) => p === path)?.[1];
  useEffect(() => { document.title = !name ? 'Did they answer?' : `${name} | Did they answer?`; }, [path]);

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
          : path === '/' ? <Front index={index} />
          : failed ? <Alone><p>The petitions did not load. Check your connection.</p><button class="btn" onClick={() => setTries(tries + 1)}>Try again</button></Alone>
          : !index ? <Waiting />
          : path === '/record' ? <Record index={index} />
          : path === '/find' ? <Find index={index} />
          : path === '/play' || (pair && !missing) ? <Play index={index} only={pair ? Number(pair[1]) : undefined} />
          : <Alone><p>{missing ? 'We do not have a pair of letters for that petition. ' : 'There is no page here. '}</p><a class="btn" href="/play" onClick={go}>Go to the letters</a></Alone>}
      </main>
    </>
  );
}
render(<App />, document.getElementById('app')!);
