"""Local signature counts for the pairs. Usage: python3 -I pipeline/constituencies.py DIR
DIR holds one petition JSON per pair, from petition.parliament.uk. MPs' names are not kept."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = json.load(open(os.path.join(ROOT, 'data', 'pairs.json')))
seats, missing = {}, []
for r in R:
    try: a = json.load(open(os.path.join(sys.argv[1], f"{r['id']}.json")))['data']['attributes']
    except (OSError, ValueError, KeyError): missing.append(r['id']); continue
    for c in a['signatures_by_constituency']:
        seats.setdefault(c['name'], {})[r['id']] = c['signature_count']
# each seat: its five most signed petitions that have a pair
top = {n: sorted(v.items(), key=lambda t: -t[1])[:5] for n, v in sorted(seats.items())}
json.dump(top, open(os.path.join(ROOT, 'public', 'data', 'seats.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(top), 'seats; missing', len(missing), missing)
