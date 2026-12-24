// Turns the renders into web files: node art/pack.mjs RENDER_DIR PATH_TO_SHARP
// The shadow in the stamp frames fades out towards the picture's edge, so it is never cut. The stamp itself is untouched.
import { createRequire } from 'node:module'; import { readdirSync, existsSync, mkdirSync, statSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const [, , from, lib] = process.argv, sharp = createRequire(import.meta.url)(lib), to = fileURLToPath(new URL('../public/desk/scene/', import.meta.url));
mkdirSync(to + 'stamp', { recursive: true }); let total = 0;
const save = async (img, name, quality, alphaQuality = 80) => { const { size } = await img.webp({ quality, effort: 6, alphaQuality }).toFile(to + name); total += size; if (!name.includes('/')) console.log(name, size); };
for (const [n, q] of [['desk', 80], ['desk-phone', 80], ['stamp-rest', 84], ['pad', 84], ['stamp-fly', 84], ['envelope', 80]]) if (existsSync(`${from}/${n}.png`)) await save(sharp(`${from}/${n}.png`), `${n}.webp`, q);
function blur(src, w, h, r) {
  const pass = (s, n, m, a, b) => { const o = new Float32Array(s.length); for (let j = 0; j < m; j++) { let t = 0; for (let k = -r; k <= r; k++) t += s[j * b + Math.max(0, k) * a]; for (let i = 0; i < n; i++) { o[j * b + i * a] = t / (2 * r + 1); t += s[j * b + Math.min(n - 1, i + r + 1) * a] - s[j * b + Math.max(0, i - r) * a]; } } return o; };
  return pass(pass(src, w, h, 1, w), h, w, w, 1);
}
let frames = 0;
for (const f of readdirSync(`${from}/stamp`).filter((f) => f.endsWith('.png')).sort()) {
  const { data, info: { width: w, height: h } } = await sharp(`${from}/stamp/${f}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Smooth the grain out of the shadow's alpha (never the stamp's edge): smooth alpha packs small without banding.
  const n = w * h, alpha = new Float32Array(n), solid = new Float32Array(n);
  for (let i = 0; i < n; i++) { alpha[i] = data[i * 4 + 3]; solid[i] = data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2] > 9 ? 1 : 0; }
  const near = blur(solid, w, h, 2), open = near.map((v) => (v > 0 ? 0 : 1)), wide = (s) => blur(blur(s, w, h, 7), w, h, 7);
  const sum = wide(alpha.map((v, i) => v * open[i])), weight = wide(open);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!open[i]) continue;
    const fx = Math.min(1, Math.min(x, w - 1 - x) / 150), fy = Math.min(1, Math.min(y, h - 1 - y) / 190), s = (e) => e * e * (3 - 2 * e);
    data.fill(0, i * 4, i * 4 + 3); data[i * 4 + 3] = Math.max(0, Math.round((sum[i] / weight[i] - 3) * s(fx) * s(fy)));
  }
  await save(sharp(data, { raw: { width: w, height: h, channels: 4 } }), `stamp/${f.replace('png', 'webp')}`, 66, 80); frames++;
}
console.log(frames, 'frames; total bytes', total);
