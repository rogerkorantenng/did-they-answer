import { calm } from './ui';
import type { Side } from './data';

/* The stamp is a rendered film: 36 frames, contact on frame 18. Each frame is 560 x 640 units with the
   centre of the mark at (280, 360), drawn for a mark 400 units wide. */
export const HIT = 640; // ms from the press to the rubber touching the paper; desk.css uses the same number
const FRAMES = 36, CONTACT = 18, STEP = 1000 / 60, FLY = HIT - CONTACT * STEP, BACK = 420;
const film: HTMLImageElement[] = [];
export function loadFilm() {
  if (film.length || calm()) return;
  for (let i = 0; i < FRAMES; i++) { const f = new Image(); f.src = `/desk/scene/stamp/${String(i).padStart(2, '0')}.webp`; f.decode?.().catch(() => {}); film.push(f); }
}

export const Stamp = () => <>
  <img class="pad" src="/desk/scene/pad.webp" alt="" />
  <div class="stamp" aria-hidden="true"><img src="/desk/scene/stamp-fly.webp" alt="" /></div>
  <canvas class="press" width="840" height="960" aria-hidden="true" />
</>;

const unit = (scene: HTMLElement) => scene.querySelector<HTMLElement>('.stamp')!.offsetWidth / 300;
/** Where the stamp's foot is when it stands on its pad. */
const foot = (scene: HTMLElement) => { const s = scene.querySelector<HTMLElement>('.stamp')!, o = s.offsetParent!.getBoundingClientRect(), u = unit(scene); return [o.left + s.offsetLeft + 130 * u, o.top + s.offsetTop + 280 * u]; };
let from = 'none'; // where the stamp is when the visitor presses

/** The stamp follows the letter under the pointer, so it is clear what a press will do. */
export function hover(scene: HTMLElement, side: Side | null) {
  const stamp = scene.querySelector<HTMLElement>('.stamp'), sheet = side && scene.querySelector<HTMLElement>(`.side-${side}`);
  if (!stamp || calm()) return;
  if (!sheet) { from = 'none'; stamp.style.transform = ''; return; }
  const [x, y] = foot(scene), r = sheet.getBoundingClientRect(), u = unit(scene);
  from = `translate(${r.right - 120 * u - x}px, ${r.bottom - 74 * u - y}px)`;
  stamp.style.transform = from;
}

/** The stamp flies over, comes down on the mark, and goes back to its pad. */
export function bringDown(scene: HTMLElement) {
  const stamp = scene.querySelector<HTMLElement>('.stamp'), mark = scene.querySelector<SVGElement>('.returned'), press = scene.querySelector<HTMLCanvasElement>('.press');
  if (!stamp || !mark || !press || calm()) return;
  const start = from; from = 'none';
  stamp.style.transition = 'none'; stamp.style.transform = '';
  const m = mark.getBoundingClientRect(), o = press.offsetParent!.getBoundingClientRect(), k = (parseFloat(getComputedStyle(mark).width) || 400) / 400;
  const mx = m.left + m.width / 2, my = m.top + m.height / 2, w = 560 * k;
  press.style.width = `${w}px`; press.style.left = `${mx - o.left - 280 * k}px`; press.style.top = `${my - o.top - 360 * k}px`;
  const pen = press.getContext('2d')!, began = performance.now(), away = FLY + FRAMES * STEP;
  if (stamp.offsetWidth) {
    const [x, y] = foot(scene), u = unit(scene), over = `translate(${mx + 27 * k - x}px, ${my - 128 * k - y}px) scale(${(1.47 * k) / u}) rotate(88deg)`; // the block turns as it flies, to lie the way the film shows it
    const ready = film.length === FRAMES && film.every((f) => f.complete && f.naturalWidth);
    const down = `translate(${mx - x}px, ${my - y}px) scale(${(1.3 * k) / u}) rotate(88deg)`, t = (ms: number) => ms / away;
    (ready ? stamp.animate([
      { offset: 0, transform: start, opacity: 1, easing: 'cubic-bezier(.35,0,.3,1)' }, { offset: FLY / (FLY + 70), transform: over, opacity: 1 }, { offset: 1, transform: over, opacity: 0 },
    ], { duration: FLY + 70, fill: 'forwards' }) : stamp.animate([ // the film did not load: the resting picture does the work
      { offset: 0, transform: start, easing: 'cubic-bezier(.35,0,.3,1)' }, { offset: t(FLY), transform: over, easing: 'cubic-bezier(.7,0,1,1)' },
      { offset: t(HIT), transform: down }, { offset: t(HIT + 110), transform: down, easing: 'ease-out' }, { offset: 1, transform: over },
    ], { duration: away, fill: 'forwards' })).id = 'out';
    stamp.animate([{ transform: over, opacity: 1, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: 'none', opacity: 1 }], { duration: BACK, delay: away - 20 }).onfinish = () => {
      stamp.getAnimations().forEach((a) => a.id === 'out' && a.cancel()); stamp.style.transition = '';
    };
  }
  let shown = -1; // the last frame stays two steps longer, until the resting stamp is back in its place
  const draw = (now: number) => {
    const i = Math.floor((now - began - FLY) / STEP);
    if (i >= FRAMES + 2) { pen.clearRect(0, 0, 840, 960); return; }
    if (i >= 0 && i !== shown && film[i]?.complete && film[i].naturalWidth) { pen.clearRect(0, 0, 840, 960); pen.drawImage(film[i], 0, 0, 840, 960); shown = i; }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  scene.animate([{ transform: 'none' }, { transform: 'translate(2px, 4px)' }, { transform: 'translate(-2px, -2px)' }, { transform: 'translate(1px, 1px)' }, { transform: 'none' }], { duration: 170, delay: HIT });
}
