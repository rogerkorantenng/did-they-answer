"""Copy the earlier single-letter readings for our pairs into data/single-scores.json.
In that test Claude Haiku 5.5 scored each letter alone (prompt-single.txt), not knowing it had a partner.
Usage: python3 -I pipeline/single_scores.py KEY_JSON OUTPUT_DIR"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
key = json.load(open(sys.argv[1]))
score = {}
for f in sorted(os.listdir(sys.argv[2])):
    if re.fullmatch(r'batch\d\d\.txt', f):
        for line in open(os.path.join(sys.argv[2], f)):
            m = re.match(r'(\d{4})\|(\d{1,3})\|', line)
            if m: score[m[1]] = int(m[2])
ids = {r['id'] for r in json.load(open(os.path.join(ROOT, 'data', 'pairs.json')))}
rows = {}
for code, k in key.items():
    if k['id'] in ids and k['kind'] in ('orig', 'rev'):
        rows.setdefault(k['id'], {})['first' if k['kind'] == 'orig' else 'second'] = score[code]
assert set(rows) == ids and all(len(v) == 2 for v in rows.values())
out = dict(pairs=len(rows), secondHigher=sum(v['second'] > v['first'] for v in rows.values()),
           same=sum(v['second'] == v['first'] for v in rows.values()), secondLower=sum(v['second'] < v['first'] for v in rows.values()),
           scores=[dict(id=i, **rows[i]) for i in sorted(rows)])
json.dump(out, open(os.path.join(ROOT, 'data', 'single-scores.json'), 'w'), indent=0)
print({k: v for k, v in out.items() if k != 'scores'})
