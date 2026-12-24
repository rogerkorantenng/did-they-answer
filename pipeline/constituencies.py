"""Local signature counts for the pairs. Usage: python3 -I pipeline/constituencies.py DIR
DIR holds one petition JSON per pair, from petition.parliament.uk. MPs' names are not kept."""
import json, os, re, sys, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = json.load(open(os.path.join(ROOT, 'data', 'pairs.json')))
plain = lambda n: ' '.join(re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode().lower()).split())
seats, name, now, missing = {}, {}, set(), []
for r in R:
    try: a = json.load(open(os.path.join(sys.argv[1], f"{r['id']}.json")))['data']['attributes']
    except (OSError, ValueError, KeyError): missing.append(r['id']); continue
    for c in a['signatures_by_constituency']:
        # the same name is written with and without a comma or accent; keep the newest spelling
        k = plain(c['name']); new = 'archived' not in r['url']
        if new or k not in name: name[k] = c['name']
        if new: now.add(k)
        seats.setdefault(k, {})[r['id']] = c['signature_count']
# each seat: its five most signed petitions that have a pair
label = lambda k: name[k] if k in now else name[k] + ' (until July 2024)'
top = {label(k): sorted(v.items(), key=lambda t: -t[1])[:5] for k, v in sorted(seats.items())}
json.dump(top, open(os.path.join(ROOT, 'public', 'data', 'seats.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(top), 'seats; missing', len(missing), missing)
