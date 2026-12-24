"""Design set only: put each method on the same scale and fix every cut-off, before the test set is read.
Usage: python3 -I pipeline/one_letter_freeze.py KEY_FILE LETTERS_DIR PARTS_DIR SINGLE_DIR"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import one_letter_score as o

def words(folder):
    """Words in each letter, without the sentence numbers. No AI."""
    out = {}
    for f in os.listdir(folder):
        for it in open(os.path.join(folder, f)).read().split('=== ITEM ')[1:]:
            out[it[:4]] = len(re.sub(r'\[\d+\] ', '', it.split('\nLETTER\n')[1]).split())
    return out

def table(value, B, S, cuts):
    return [(c, o.rate({i: v < c for i, v in value.items()}, B), o.rate({i: v < c for i, v in value.items()}, S)) for c in cuts]

if __name__ == '__main__':
    key = json.load(open(sys.argv[1]))
    B, S = ([i for i, v in key.items() if v['set'] == 'dev' and v['kind'] == k] for k in ('sent back', 'let stand'))
    n = words(sys.argv[2]); single = o.read_single(sys.argv[4], key); parts, bad = o.read_parts(sys.argv[3], key)
    ids = {'sent back': {key[i]['id'] for i in B}, 'let stand': {key[i]['id'] for i in S}}
    test = {v['id'] for v in key.values() if v['set'] != 'dev'}
    print('petitions on both sides of the split:', len((ids['sent back'] | ids['let stand']) & test))
    print('unreadable part lines', len(bad), 'missing', len(set(B + S) - set(parts)))
    for name, f in o.RULES.items():
        fl = {i: f(p) for i, p in parts.items()}; print(f'parts, {name:20} catch {o.rate(fl, B):.2f} false alarm {o.rate(fl, S):.2f}')
    for name, value, cuts in (('whole-letter score', single, range(30, 101)), ('words (no AI)', n, range(50, 1001, 10))):
        t = table(value, B, S, cuts)
        for limit in (.12, .16, .2, .25):
            c = max((x for x in t if x[2] <= limit + 1e-9), key=lambda x: (x[1], -x[0]))
            print(f'{name:20} false alarm at most {limit:.2f}: below {c[0]:4} catch {c[1]:.2f} false alarm {c[2]:.2f}')
