"""Score the one-letter test.
Usage: python3 -I pipeline/one_letter_score.py KEY_FILE PARTS_DIR SINGLE_DIR SET [CUT]
Without CUT the best whole-letter cut-off for this set is found and printed (design set only)."""
import json, os, random, re, sys

LINE = re.compile(r'^\s*(\d{4})\s*\|\s*(\d)\s*\|([^|]*)\|\s*([YCHN])\s*\|\s*(NONE|\[?\d+\]?)\s*$', re.I)
SINGLE = re.compile(r'^\s*(\d{4})\s*\|\s*(\d{1,3})\s*\|\s*(.*?)\s*$')

def read_parts(folder, key):
    got, bad = {}, []
    for f in sorted(os.listdir(folder)):
        for l in open(os.path.join(folder, f)):
            if not l.strip(): continue
            m = LINE.match(l)
            if not m or m[1] not in key: bad.append(l.strip()); continue
            n = None if m[5].upper() == 'NONE' else int(m[5].strip('[]'))
            code = m[4].upper()
            if (n is None) != (code == 'N') and not (code == 'H' and n is None) or n is not None and not 1 <= n <= key[m[1]]['sentences']: bad.append(l.strip()); continue
            got.setdefault(m[1], []).append(dict(part=m[3].strip(), code=code, sentence=n))
    return got, bad

def read_single(folder, key):
    got = {}
    for f in sorted(os.listdir(folder)):
        for l in open(os.path.join(folder, f)):
            m = SINGLE.match(l)
            if m and m[1] in key and int(m[2]) <= 100: got[m[1]] = 0 if m[3].upper() == 'NONE' else int(m[2])
    return got

# Ways of turning parts into "not fully answered". The one used is RULE, frozen before the test.
RULES = {
    'main part not Y': lambda p: p[0]['code'] != 'Y',
    'main part H or N': lambda p: p[0]['code'] in 'HN',
    'any part H or N': lambda p: any(x['code'] in 'HN' for x in p),
}

def rate(flags, ids): return sum(flags[i] for i in ids) / len(ids)

def main():
    key = json.load(open(sys.argv[1])); which = sys.argv[4]
    parts, bad = read_parts(sys.argv[2], key)
    single = read_single(sys.argv[3], key) if os.path.isdir(sys.argv[3]) else {}
    ids = {k: [i for i, v in key.items() if v['set'] == which and v['kind'] == k and i in parts] for k in ('sent back', 'let stand', 'second reply')}
    print({k: len(v) for k, v in ids.items()}, 'unreadable lines', len(bad), bad[:5], 'missing', sum(v['set'] == which and i not in parts for i, v in key.items()))
    B, S = ids['sent back'], ids['let stand']
    for n, f in RULES.items():
        fl = {i: f(p) for i, p in parts.items()}
        if B and S: print(f"{n:22} catch {rate(fl, B):.2f}  false alarm {rate(fl, S):.2f}  gap {rate(fl, B) - rate(fl, S):.2f}")
    if single and B and S:
        for c in ([int(sys.argv[5])] if len(sys.argv) > 5 else range(30, 101, 5)):
            fl = {i: s < c for i, s in single.items()}
            print(f"score below {c:3}        catch {rate(fl, B):.2f}  false alarm {rate(fl, S):.2f}  gap {rate(fl, B) - rate(fl, S):.2f}")

if __name__ == '__main__': main()
