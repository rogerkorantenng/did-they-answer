import { useEffect, useState } from 'preact/hooks';

const clean = () => location.pathname.replace(/(.)\/$/, '$1');
export function open(path: string) {
  if (path !== clean()) history.pushState(null, '', path);
  dispatchEvent(new Event('moved'));
  scrollTo(0, 0);
  document.getElementById('main')?.focus({ preventScroll: true });
}
export function go(e: MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  open((e.currentTarget as HTMLAnchorElement).pathname);
}
export function usePath() {
  const [path, set] = useState(clean());
  useEffect(() => {
    const f = () => set(clean());
    addEventListener('popstate', f); addEventListener('moved', f);
    return () => { removeEventListener('popstate', f); removeEventListener('moved', f); };
  }, []);
  return path;
}
