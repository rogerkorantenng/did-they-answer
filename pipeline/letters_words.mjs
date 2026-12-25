// The rule with no AI: which sentences of a letter share most words with a question. Most first, then the earlier one.
const STOP = new Set('a an the and or but of to in on at for from with by as is are was were be been being it its this that these those there their they we our us i my me you your he she his her will would can could should may might do does did has have had not no if so what when where which who why how any all more than into out up about over under please council'.split(' '));
const words = (t) => new Set((t.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w)));
export function overlapOrder(ask, sentences) {
  const q = words(ask);
  return sentences.map((s) => ({ n: s.n, v: [...words(s.t)].filter((w) => q.has(w)).length })).sort((x, y) => y.v - x.v || x.n - y.n).map((x) => x.n);
}
