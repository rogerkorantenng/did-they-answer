import { calm } from './ui';

export const HIT = 640; // ms from the press to the rubber touching the paper; desk.css uses the same number

/** Lifts the stamp off the desk, brings it down on the mark, and puts it back. */
export function bringDown(scene: HTMLElement) {
  const stamp = scene.querySelector<HTMLElement>('.stamp'), mark = scene.querySelector<SVGElement>('.returned');
  if (!stamp || !mark || calm()) return;
  const s = stamp.getBoundingClientRect(), m = mark.getBoundingClientRect();
  const x = m.left + m.width / 2 - (s.left + s.width / 2), y = m.top + m.height / 2 - (s.top + s.height / 2);
  const at = (k: number, lift = 0, turn = -8) => `translate(${x}px, ${y - lift}px) rotate(${turn}deg) scale(${k})`;
  const all = 1500, t = (ms: number) => ms / all;
  const [img, lying, shade] = ['.standing', '.lying', 'i'].map((q) => stamp.querySelector<HTMLElement>(q)!);
  stamp.animate([
    { offset: 0, transform: 'none', easing: 'cubic-bezier(.3,0,.2,1)' },
    { offset: t(500), transform: at(1.75, 150, -13), easing: 'cubic-bezier(.7,0,1,1)' },
    { offset: t(HIT), transform: at(1.18), easing: 'linear' },
    { offset: t(HIT + 110), transform: at(1.2), easing: 'cubic-bezier(.3,0,.3,1)' },
    { offset: t(1080), transform: `translate(${x * .45}px, ${y * .45 - 60}px) scale(1.4)`, easing: 'cubic-bezier(.4,0,.2,1)' },
    { offset: 1, transform: 'none' },
  ], { duration: all });
  img.animate([{ offset: 0, opacity: 0 }, { offset: .08, opacity: 1 }, { offset: .9, opacity: 1 }, { offset: 1, opacity: 0 }], { duration: all });
  lying.animate([{ offset: 0, opacity: 1 }, { offset: .1, opacity: 0 }, { offset: .88, opacity: 0 }, { offset: 1, opacity: 1 }], { duration: all });
  // the shadow draws in as the stamp comes down
  shade.animate([
    { offset: 0, opacity: 0, transform: 'none' }, { offset: t(480), opacity: .4, transform: 'translate(70px, 150px) scale(1.5)' },
    { offset: t(HIT), opacity: .95, transform: 'translate(6px, 8px)' }, { offset: t(HIT + 110), opacity: .95, transform: 'translate(6px, 8px)' },
    { offset: t(1080), opacity: .35, transform: 'translate(60px, 110px) scale(1.4)' }, { offset: 1, opacity: 0, transform: 'none' },
  ], { duration: all });
  scene.animate([{ transform: 'none' }, { transform: 'translate(2px, 4px)' }, { transform: 'translate(-2px, -2px)' }, { transform: 'translate(1px, 1px)' }, { transform: 'none' }], { duration: 170, delay: HIT });
}
