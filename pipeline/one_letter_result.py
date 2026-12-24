"""The one-letter test, scored once on the held-out letters with every cut-off already fixed.
Usage: python3 -I pipeline/one_letter_result.py KEY_FILE LETTERS_ROOT PARTS_DIR SINGLE_DIR   ->  data/one-letter-test.json"""
import json, os, random, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import one_letter_score as o
from one_letter_freeze import words
from patterns import has

CUT, SHORT = 56, 310  # fixed on the design set, docs/one-letter-test.md
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def catch_at(value, B, S, target):
    """Best catch of a score when its false alarms are held at target, joining the two nearest cut-offs by a line."""
    pts = [(0.0, 0.0)]
    vs = sorted(set(value[i] for i in B + S))
    for v in vs: pts.append((sum(value[i] <= v for i in S) / len(S), sum(value[i] <= v for i in B) / len(B)))
    below = max((p for p in pts if p[0] <= target), key=lambda p: (p[0], p[1])); above = min((p for p in pts if p[0] >= target), key=lambda p: (p[0], -p[1]))
    if above[0] == below[0]: return max(below[1], above[1])
    return below[1] + (above[1] - below[1]) * (target - below[0]) / (above[0] - below[0])

def wilson(k, n):
    z = 1.96; p = k / n; d = 1 + z * z / n; m = p + z * z / (2 * n); h = z * (p * (1 - p) / n + z * z / (4 * n * n)) ** .5
    return [round((m - h) / d, 3), round((m + h) / d, 3)]

def main():
    keyfile, letters, pdir, sdir = sys.argv[1:5]
    key = json.load(open(keyfile))
    parts, bad = o.read_parts(pdir, key); single = o.read_single(sdir, key)
    groups = {k: [i for i, v in key.items() if v['set'] in ('test', 'second') and v['kind'] == k] for k in ('sent back', 'let stand', 'second reply')}
    every = sum(groups.values(), [])
    miss = [i for i in every if i not in parts], [i for i in every if i not in single]
    print('unreadable part lines', bad, 'missing parts', miss[0], 'missing scores', miss[1])
    assert not bad and not any(miss), 'incomplete: read those batches again before scoring'
    n, text = {}, {}
    for s in ('test', 'second'):
        n.update(words(os.path.join(letters, s)))
        for f in os.listdir(os.path.join(letters, s)):
            for it in open(os.path.join(letters, s, f)).read().split('=== ITEM ')[1:]: text[it[:4]] = re.sub(r'\[\d+\] ', '', it.split('\nLETTER\n')[1])
    methods = {
        'parts': {i: parts[i][0]['code'] in 'HN' for i in every}, 'whole': {i: single[i] < CUT for i in every},
        'length': {i: n[i] < SHORT for i in every}, 'noRefusalWords': {i: not has('refusal', text[i]) for i in every},
    }
    B, S = groups['sent back'], groups['let stand']
    out = {'model': 'Claude Haiku 5.5', 'letters': {k: len(v) for k, v in groups.items()}, 'methods': {}}
    for m, fl in methods.items():
        out['methods'][m] = {k: {'faulted': sum(fl[i] for i in v), 'of': len(v), 'interval': wilson(sum(fl[i] for i in v), len(v))} for k, v in groups.items()}
    fa = o.rate(methods['parts'], S)
    gap = lambda fl, b, s: o.rate(fl, b) - o.rate(fl, s)
    rng = random.Random(2026); d1, d2 = [], []
    for _ in range(2000):
        b, s = rng.choices(B, k=len(B)), rng.choices(S, k=len(S))
        d1.append(gap(methods['parts'], b, s) - gap(methods['whole'], b, s))
        d2.append(o.rate(methods['parts'], b) - catch_at(single, b, s, o.rate(methods['parts'], s)))
    ci = lambda d: [round(sorted(d)[49], 3), round(sorted(d)[1949], 3)]
    out['gapDifference'] = {'value': round(gap(methods['parts'], B, S) - gap(methods['whole'], B, S), 3), 'interval': ci(d1)}
    out['catchDifferenceAtSameFalseAlarm'] = {'wholeCatch': round(catch_at(single, B, S, fa), 3), 'value': round(o.rate(methods['parts'], B) - catch_at(single, B, S, fa), 3), 'interval': ci(d2)}
    c = o.rate(methods['parts'], B)
    out['limitsMet'] = c >= .5 and fa <= .25
    out['clearlyBetter'] = out['gapDifference']['interval'][0] > 0 and out['catchDifferenceAtSameFalseAlarm']['interval'][0] > 0
    out['codes'] = {k: {c: sum(parts[i][0]['code'] == c for i in v) for c in 'YCHN'} for k, v in groups.items()}
    json.dump(out, open(os.path.join(ROOT, 'data', 'one-letter-test.json'), 'w'), indent=1)
    print(json.dumps(out, indent=1))

if __name__ == '__main__': main()
