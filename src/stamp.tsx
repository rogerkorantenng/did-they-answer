import { calm } from './ui';
import type { Side } from './data';

export const HIT = 640; // ms from the press to the rubber touching the paper; desk.css uses the same number
export const Stamp = () => <div class="stamp" aria-hidden="true"><i /><img class="lying" src="/desk/lying.webp" alt="" /><img class="standing" src="/desk/stamp.webp" alt="" /></div>;

const centre = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
let from = { x: 0, y: 0, up: false }; // where the stamp is when the visitor presses

/** The stamp follows the letter under the pointer, so it is clear what a press will do. */
export function hover(scene: HTMLElement, side: Side | null) {
  const stamp = scene.querySelector<HTMLElement>('.stamp'), sheet = side && scene.querySelector<HTMLElement>(`.side-${side}`);
  if (!stamp || calm()) return;
  if (!sheet) { from = { x: 0, y: 0, up: false }; stamp.classList.remove('up'); stamp.style.transform = ''; return; }
  stamp.style.transition = 'none'; const kept = stamp.style.transform; stamp.style.transform = 'none';
  const [sx, sy] = centre(stamp), r = sheet.getBoundingClientRect();
  stamp.style.transform = kept; stamp.offsetWidth; stamp.style.transition = '';
  from = { x: r.right - 62 - sx, y: r.bottom - 70 - sy, up: true };
  stamp.classList.add('up'); stamp.style.transform = `translate(${from.x}px, ${from.y}px)`;
}

/** Lifts the stamp, brings it down on the mark, and puts it back. */
export function bringDown(scene: HTMLElement) {
  const stamp = scene.querySelector<HTMLElement>('.stamp'), mark = scene.querySelector<SVGElement>('.returned');
  if (!stamp || !mark || calm()) return;
  const start = from; from = { x: 0, y: 0, up: false };
  stamp.classList.remove('up'); stamp.style.transition = 'none'; stamp.style.transform = '';
  const [sx, sy] = centre(stamp), [mx, my] = centre(mark), x = mx - sx, y = my - sy;
  const at = (k: number, lift = 0, turn = -8) => `translate(${x}px, ${y - lift}px) rotate(${turn}deg) scale(${k})`;
  const all = 1500, t = (ms: number) => ms / all;
  const [img, lying, shade] = ['.standing', '.lying', 'i'].map((q) => stamp.querySelector<HTMLElement>(q)!);
  stamp.animate([
    { offset: 0, transform: `translate(${start.x}px, ${start.y}px)`, easing: 'cubic-bezier(.3,0,.2,1)' },
    { offset: t(500), transform: at(1.9, 160, -13), easing: 'cubic-bezier(.7,0,1,1)' },
    { offset: t(HIT), transform: at(1.3), easing: 'linear' },
    { offset: t(HIT + 120), transform: at(1.32), easing: 'cubic-bezier(.3,0,.3,1)' },
    { offset: t(1080), transform: `translate(${x * .45}px, ${y * .45 - 60}px) scale(1.4)`, easing: 'cubic-bezier(.4,0,.2,1)' },
    { offset: 1, transform: 'none' },
  ], { duration: all }).onfinish = () => { stamp.style.transition = ''; };
  img.animate([{ offset: 0, opacity: start.up ? 1 : 0 }, { offset: .08, opacity: 1 }, { offset: .9, opacity: 1 }, { offset: 1, opacity: 0 }], { duration: all });
  lying.animate([{ offset: 0, opacity: start.up ? 0 : 1 }, { offset: .1, opacity: 0 }, { offset: .88, opacity: 0 }, { offset: 1, opacity: 1 }], { duration: all });
  // the shadow draws in as the stamp comes down
  shade.animate([
    { offset: 0, opacity: 0, transform: 'none' }, { offset: t(480), opacity: .4, transform: 'translate(70px, 150px) scale(1.5)' },
    { offset: t(HIT), opacity: .95, transform: 'translate(6px, 8px)' }, { offset: t(HIT + 120), opacity: .95, transform: 'translate(6px, 8px)' },
    { offset: t(1080), opacity: .35, transform: 'translate(60px, 110px) scale(1.4)' }, { offset: 1, opacity: 0, transform: 'none' },
  ], { duration: all });
  scene.animate([{ transform: 'none' }, { transform: 'translate(2px, 4px)' }, { transform: 'translate(-2px, -2px)' }, { transform: 'translate(1px, 1px)' }, { transform: 'none' }], { duration: 170, delay: HIT });
}
