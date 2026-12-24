"""Draw the design and test letters for the one-letter test, and write shuffled batches.
Usage: python3 -I pipeline/one_letter_build.py CACHE_DIR EARLIER_KEY_JSON OUT_DIR KEY_FILE"""
import json, os, random, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
cache, earlier, out, keyfile = sys.argv[1:5]
sys.argv = ['build_pairs', cache]
import build_pairs as b

PAIRS = json.load(open(os.path.join(ROOT, 'data', 'pairs.json')))
LOOKED = {x['id'] for x in json.load(open(os.path.join(ROOT, 'data', 'sentence-check.json')))['items']} | set(json.load(open(os.path.join(ROOT, 'public', 'data', 'index.json')))['round']) | {711021, 724432, 300032, 300705}
MISLABELLED = {643251}  # its page says a reply was sent in error
used = {k['id'] for k in json.load(open(earlier)).values()}

def number(summary, paras):
    rows = ([summary] if summary else []) + paras
    n, res = 0, []
    for p in rows:
        row = []
        for s in b.sentences(p): n += 1; row.append(f'[{n}] {s}')
        res.append(' '.join(row))
    return '\n'.join(res), n

def pair_letter(r, which):
    return number(r[which + 'Summary'], [' '.join(s['t'] for s in p) for p in r[which]])

rng = random.Random(1725)
looked = sorted(r['id'] for r in PAIRS if r['id'] in LOOKED)
rest = sorted(r['id'] for r in PAIRS if r['id'] not in LOOKED); rng.shuffle(rest)
dev = set(looked + rest[:50 - len(looked)])
ordinary = []
for x in json.load(open(os.path.join(cache, 'pet.json'))):
    i = int(x['id'])
    if not x['details'] or i in used or i in MISLABELLED or (x['at'] or '9') >= '2026-10-15': continue
    if re.search(r'revised response|requested a response|requested to update|original response', x['details'], re.I): continue
    paras, _ = b.paragraphs([l for l in (b.strip(l) for l in re.split(r'\n+|<br\s*/?>|</p>', x['details'])) if l])
    if sum(len(p.split()) for p in paras) < 25: continue
    ordinary.append(dict(id=i, request=x['action'].strip(), background=b.strip(x['bg'] or ''), text=number(b.strip(x['summary'] or ''), paras)))
ordinary.sort(key=lambda o: o['id']); pool = len(ordinary); rng.shuffle(ordinary)

sets = {'dev': [], 'test': [], 'second': []}
for r in PAIRS:
    q = dict(id=r['id'], request=r['request'], background=r['background'])
    sets['dev' if r['id'] in dev else 'test'].append(dict(q, kind='sent back', text=pair_letter(r, 'first')))
    if r['id'] not in dev: sets['second'].append(dict(q, kind='second reply', text=pair_letter(r, 'second')))
n = len(sets['test'])
sets['dev'] += [dict(o, kind='let stand') for o in ordinary[:50]]
sets['test'] += [dict(o, kind='let stand') for o in ordinary[50:50 + n]]

codes = rng.sample(range(1000, 10000), sum(map(len, sets.values()))); key = {}
for name, items in sets.items():
    rng.shuffle(items); folder = os.path.join(out, name); os.makedirs(folder, exist_ok=True)
    size = 20 if name == 'dev' else 21
    for k in range(0, len(items), size):
        text = ''
        for it in items[k:k + size]:
            c = codes.pop(); body, top = it['text']
            key[c] = dict(id=it['id'], kind=it['kind'], set=name, batch=k // size, sentences=top)
            text += f"=== ITEM {c} ===\nREQUEST: {it['request']}\nBACKGROUND: {it['background']}\n\nLETTER\n{body}\n\n\n"
        open(os.path.join(folder, f'{name}{k // size}.txt'), 'w').write(text)
json.dump(key, open(keyfile, 'w'), indent=0)
print({k: len(v) for k, v in sets.items()}, 'looked at before', len(looked), 'pool of let-stand letters', pool)
