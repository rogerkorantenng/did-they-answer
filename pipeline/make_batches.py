"""Write shuffled pair batches for the model, and keep the key elsewhere.
Usage: python3 -I pipeline/make_batches.py BATCH_DIR KEY_FILE"""
import json, os, random, sys
out, keyfile = sys.argv[1:3]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = json.load(open(os.path.join(ROOT, 'data', 'pairs.json')))
rng = random.Random(20261224)
rng.shuffle(R)
codes = rng.sample(range(1000, 10000), len(R))
# balanced: the sent-back reply is A in half the pairs
sides = ['A', 'B'] * (len(R) // 2 + 1); sides = sides[:len(R)]; rng.shuffle(sides)
N = 10
size = -(-len(R) // N)
key = {}
os.makedirs(out, exist_ok=True)
for b in range(N):
    text = ''
    for r, c, s in list(zip(R, codes, sides))[b * size:(b + 1) * size]:
        A, B = (r['first'], r['second']) if s == 'A' else (r['second'], r['first'])
        show = lambda L, ps: '\n'.join(' '.join(f"[{L}{x['n']}] {x['t']}" for x in p) for p in ps)
        text += f"=== ITEM {c} ===\nREQUEST: {r['request']}\nBACKGROUND: {r['background']}\n\nLETTER A\n{show('A', A)}\n\nLETTER B\n{show('B', B)}\n\n\n"
        key[c] = {'id': r['id'], 'sentBack': s, 'batch': b}
    open(os.path.join(out, f'pairs{b}.txt'), 'w').write(text)
json.dump(key, open(keyfile, 'w'), indent=0)
print(len(key), 'pairs in', N, 'batches')
