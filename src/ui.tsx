import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useNarrow() {
  const q = '(max-width: 1151px)';
  const [is, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return is;
}

/** A quiet link that puts a paper note on the desk. */
export function Note({ label, title, children, class: c = 'quiet' }: { label: string; title: string; children: ComponentChildren; class?: string }) {
  const box = useRef<HTMLDialogElement>(null);
  return <>
    <button class={c} onClick={() => box.current?.showModal()}>{label}</button>
    <dialog class="note-paper paper" ref={box} aria-label={title} onClick={(e) => e.target === box.current && box.current?.close()}>
      <div><h2>{title}</h2>{children}<button class="btn-quiet" onClick={() => box.current?.close()}>Close</button></div>
    </dialog>
  </>;
}

/** The mark the stamp leaves. Uneven ink comes from a noise filter. */
export const SentBack = () => (
  <svg class="returned" viewBox="0 0 420 130" aria-hidden="true">
    <filter id="ink" x="-5%" y="-10%" width="110%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="2" seed="11" result="big" />
      <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="4" result="fine" />
      <feDisplacementMap in="SourceGraphic" in2="fine" scale="3.2" result="rough" />
      <feColorMatrix in="big" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.6 0 0 0 -1.15" result="patch" />
      <feColorMatrix in="fine" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 7 0 0 -2.2" result="speck" />
      <feComposite in="rough" in2="patch" operator="in" result="a" />
      <feComposite in="a" in2="speck" operator="in" result="b" />
      <feColorMatrix in="rough" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .5 0" result="base" />
      <feMerge><feMergeNode in="base" /><feMergeNode in="b" /></feMerge>
    </filter>
    <g filter="url(#ink)" fill="none" stroke="currentColor">
      <rect x="7" y="7" width="406" height="116" rx="15" stroke-width="7" />
      <rect x="18" y="18" width="384" height="94" rx="8" stroke-width="2.5" />
      <text x="210" y="86" text-anchor="middle" fill="currentColor" stroke="none">SENT BACK</text>
    </g>
  </svg>
);

/** Two blank sheets while the letters load. */
export const Waiting = () => <div class="wait" role="status"><div class="paper blank" /><div class="paper blank" /><p>Opening the letters…</p></div>;

/** One sheet with one message: errors and missing pages. */
export const Alone = ({ children }: { children: ComponentChildren }) => <div class="alone" role="status"><div class="paper">{children}</div></div>;

export const About = () => (
  <Note label="About the letters" title="About the letters">
          <p>The Government wrote back twice, because MPs sent the first letter back and asked for one that dealt <q>more directly</q> with the request.</p>
          <p>Petitions and replies: <a href="https://petition.parliament.uk">petition.parliament.uk</a>. Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>. In the game, the letters are shown without web addresses, sign-offs and summary lines.</p>
          <p>This site is not run by Parliament or the Government. It asks whether a reply deals with the request, never whether the request is a good idea.</p>
  </Note>
);
