"""Score the pair test and build everything the site reads.
Usage: python3 -I pipeline/score.py OUT_DIR KEY_FILE [CONSTITUENCY_DIR]"""
import json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ELECTION = '2024-07-05'
LEAD = 624406  # chosen by hand as a short, clear first example; everything after it follows the rule
DECIDES = re.compile(r"no (current )?plans|will not|does not intend|do(es)? not believe|not planning|we will introduce|ha(ve|s) no intention", re.I)
LINE = re.compile(r'^\s*(\d{4})\s*\|\s*([AB])\s*\|\s*(\d{1,3})\s*\|\s*([^|]*)\|\s*([^|]*)\|\s*([^|]*?)\s*$')

def refs(text, side, top):
    """'A3,[A4]' -> [3, 4]; anything outside the letter is refused."""
    if text.strip().upper() == 'NONE': return []
    out = []
    for s, n in re.findall(r'([AB])?\s*(\d+)', text):
        if s and s != side or not 1 <= int(n) <= top: return None
        out.append(int(n))
    return out

def parse(line, key, tops):
    """One model line -> reading, or None when it breaks the format."""
    m = LINE.match(line)
    if not m or m[1] not in key: return
    pick, sure = m[2], int(m[3])
    if not 50 <= sure <= 100: return
    other = 'B' if pick == 'A' else 'A'
    a, b, best = refs(m[4], 'A', tops[m[1]]['A']), refs(m[5], 'B', tops[m[1]]['B']), refs(m[6], other, tops[m[1]][other])
    if a is None or b is None or best is None: return
    return m[1], dict(pick=pick, sure=sure, answers={'A': a[:3], 'B': b[:3]}, best=best[:1])

def wilson(k, n, z=1.96):
    p, d = k / n, 1 + z * z / n
    c, h = p + z * z / (2 * n), z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return [round((c - h) / d, 3), round((c + h) / d, 3)]

def sign_test(a, b):
    """Exact two-sided test that disagreements split evenly."""
    n = a + b
    return min(1, 2 * sum(math.comb(n, i) for i in range(max(a, b), n + 1)) / 2 ** n) if n else 1

def shorter(r):
    """The plain rule: call the shorter letter the one sent back. 1 right, 0 wrong, .5 when equal."""
    return .5 if r['firstWords'] == r['secondWords'] else float(r['firstWords'] < r['secondWords'])

def title_rule(r):
    w = set(re.findall('[a-z]{4,}', r['request'].lower()))
    f = lambda ps: sum(x in ' '.join(s['t'] for p in ps for s in p).lower() for x in w)
    a, b = f(r['first']), f(r['second'])
    return .5 if a == b else float(a < b)

def not_longer(r): return r['secondWords'] <= r['firstWords']
def gap(r): return abs(math.log(r['secondWords'] / r['firstWords']))

def balanced(R):
    """Ids of a set where length is no clue: every pair whose second reply is not longer,
    each matched with the unused pair whose second reply is longer by the most similar ratio."""
    left = sorted((r for r in R if not not_longer(r)), key=lambda r: r['id'])
    out = []
    for r in sorted((r for r in R if not_longer(r)), key=lambda r: (gap(r), r['id'])):
        m = min(left, key=lambda x: (abs(gap(x) - gap(r)), x['id'])); left.remove(m); out += [r['id'], m['id']]
    return out

def opening_round(R, side, missed=()):
    """Short pairs of like length with mostly different wording: every one where the second reply is
    not longer, and as many where it is, so length gives nothing away. The longer ones are taken
    closest in length first, from each side, so that half the round's answers are A and half are B.
    The model got all of these right, so its shortest miss that meets the same limits goes in
    right after the hand-picked example, so that visitors meet a mistake.
    side: petition id -> the letter MPs sent back."""
    words = lambda r: r['firstWords'] + r['secondWords']
    ok = [r for r in R if r['id'] != LEAD and .8 <= r['secondWords'] / r['firstWords'] <= 1.25 and r['alike'] < .75 and words(r) <= 1100]
    miss = sorted((r for r in missed if r in ok), key=words)[:1]
    no = [r for r in ok if not_longer(r) and r not in miss]
    longer = sorted((r for r in ok if not not_longer(r) and r not in miss), key=lambda r: (gap(r), r['id']))
    fixed = [LEAD] + [r['id'] for r in miss + no]
    a = (len(fixed) + len(no)) // 2 - sum(side[i] == 'A' for i in fixed)
    of = lambda s, n: [r for r in longer if side[r['id']] == s][:max(0, n)]
    rest = sorted(no + of('A', a) + of('B', len(no) - a), key=words)
    old, new = [r['id'] for r in rest if r['firstReply'] < ELECTION], [r['id'] for r in rest if r['firstReply'] >= ELECTION]
    out = [LEAD] + [r['id'] for r in miss]
    while old or new:
        if old: out.append(old.pop(0))
        if new: out.append(new.pop(0))
    return out

def key_sentence(r, reading):
    """The sentence shown beside the ruling: the model's choice when it picked the right letter,
    otherwise the first new sentence in the second reply with a plain deciding phrase, found by code."""
    if reading and reading['pick'] == r['sentBack'] and reading['best']: return dict(n=reading['best'][0], by='ai')
    for p in r['second']:
        for s in p:
            if any(DECIDES.search(s['t'][a:b]) for a, b in s['new']): return dict(n=s['n'], by='code')
    return None

def main():
    out, keyfile = sys.argv[1:3]
    R = {r['id']: r for r in json.load(open(os.path.join(ROOT, 'data', 'pairs.json')))}
    key = json.load(open(keyfile))
    count = lambda ps: sum(len(p) for p in ps)
    tops = {c: dict(zip('AB', (count(R[k['id']]['first']), count(R[k['id']]['second'])) if k['sentBack'] == 'A' else (count(R[k['id']]['second']), count(R[k['id']]['first'])))) for c, k in key.items()}
    got, bad = {}, []
    for f in sorted(os.listdir(out)):
        for l in open(os.path.join(out, f)):
            if not l.strip(): continue
            p = parse(l, key, tops)
            if not p or p[0] in got: bad.append(f'{f}: {l.strip()}')
            else: got[p[0]] = p[1]
    readings = []
    for c, k in key.items():
        r = got.get(c)
        readings.append(dict(id=k['id'], sentBack=k['sentBack'], reading=r, right=bool(r and r['pick'] == k['sentBack'])))
    readings.sort(key=lambda x: x['id'])
    missed = [R[x['id']] for x in readings if not x['right']]
    rd, bal = opening_round(list(R.values()), {x['id']: x['sentBack'] for x in readings}, missed), set(balanced(list(R.values())))
    def tally(rows):
        n = len(rows); k = sum(x['right'] for x in rows); s = sum(shorter(R[x['id']]) for x in rows)
        return dict(pairs=n, ai=k, aiInterval=wilson(k, n) if n else None, shorter=s, shorterInterval=wilson(s, n) if n else None)
    ai_only = sum(x['right'] and shorter(R[x['id']]) == 0 for x in readings); rule_only = sum(not x['right'] and shorter(R[x['id']]) == 1 for x in readings)
    test = dict(model='Claude Haiku 5.5', all=tally(readings), titleRule=sum(title_rule(R[x['id']]) for x in readings),
        secondNotLonger=tally([x for x in readings if R[x['id']]['secondWords'] <= R[x['id']]['firstWords']]),
        nearSameLength=tally([x for x in readings if .9 <= R[x['id']]['secondWords'] / R[x['id']]['firstWords'] <= 1.1]),
        beforeElection=tally([x for x in readings if R[x['id']]['firstReply'] < ELECTION]),
        afterElection=tally([x for x in readings if R[x['id']]['firstReply'] >= ELECTION]),
        y2026=tally([x for x in readings if R[x['id']]['firstReply'] >= '2026']),
        lengthBalanced=tally([x for x in readings if x['id'] in bal]),
        openingRound=tally([x for x in readings if x['id'] in rd]),
        bySureness=[dict(low=a, high=b, pairs=sum(a <= x['reading']['sure'] <= b for x in readings if x['reading']), ai=sum(x['right'] for x in readings if x['reading'] and a <= x['reading']['sure'] <= b)) for a, b in ((80, 100), (65, 79), (50, 64))],
        aiOnlyRight=ai_only, shorterOnlyRight=rule_only, pValue=round(sign_test(ai_only, rule_only), 4), unreadable=bad, missing=[key[c]['id'] for c in key if c not in got])
    json.dump(readings, open(os.path.join(ROOT, 'data', 'readings.json'), 'w'), indent=0)
    json.dump(test, open(os.path.join(ROOT, 'data', 'pair-test.json'), 'w'), indent=1)
    pub = os.path.join(ROOT, 'public', 'data'); os.makedirs(os.path.join(pub, 'pairs'), exist_ok=True)
    index = []
    for x in readings:
        r = R[x['id']]
        full = {**r, 'sentBack': x['sentBack'], 'reading': x['reading']}
        json.dump({**full, 'key': key_sentence(full, x['reading'])}, open(os.path.join(pub, 'pairs', f"{r['id']}.json"), 'w'), ensure_ascii=False)
        index.append(dict(id=r['id'], request=r['request'], year=r['firstReply'][:4], signatures=r['signatures'], department=r['department'], right=x['right'], sure=x['reading'] and x['reading']['sure'], shorter=shorter(r)))
    json.dump(dict(round=rd, shownMiss=next((i for i in rd if not next(x['right'] for x in readings if x['id'] == i)), None), balanced=sorted(bal), pairs=index, test=test), open(os.path.join(pub, 'index.json'), 'w'), ensure_ascii=False)
    print(json.dumps(test, indent=1)); print('opening round', len(rd), [(i, R[i]['request'], next(x['right'] for x in readings if x['id'] == i)) for i in rd])

if __name__ == '__main__': main()
