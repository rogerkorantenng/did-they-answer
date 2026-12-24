"""Turn saved petition pages into data/pairs.json: every petition whose first reply MPs sent back,
with both replies as paragraphs of numbered sentences. No model is involved here.

Usage: python3 -I pipeline/build_pairs.py CACHE_DIR
CACHE_DIR holds pet.json (all petitions with a reply, from petition.parliament.uk/petitions.json)
and pp/ID.html, arch/ID.html (petition pages, which carry the original reply)."""
import difflib, html, json, os, re, sys

CACHE = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RULING = 'The Petitions Committee requested a response which more directly addressed the request of the petition.'
NOTICE = re.compile(r'This is a revised response|This response was given (on|by)|The Petitions Committee (then )?requested|You can find the original|The Government requested to update', re.I)
SPLIT = re.compile(r'(?<=[.!?])["”’)]?\s+(?=[A-Z"“‘\d(])')
ABBR = re.compile(r'(\b(Mr|Mrs|Ms|Dr|No|St|vs|e\.g|i\.e|approx|Rt|Hon|Lt|Prof|Sir)\.)$')
DEPT = re.compile(r'^(the )?((HM|His Majesty.s|Her Majesty.s) (Treasury|Revenue)|Department|Ministry|Home Office|Cabinet Office|Foreign|Office of|Office for|Scotland Office|Wales Office|Northern Ireland Office|Attorney General|DEFRA|Defra|DHSC|DLUHC|MHCLG|Government Equalities|Leader of the House|Prime Minister.s Office|House of Commons)[^.:;]{0,90}\.?$', re.I)

def strip(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()

def tidy(p):
    """Drop web addresses, the one thing we remove from inside a reply."""
    p = re.sub(r'\(?\s*(https?://|www\.)[^\s)]+\s*\)?', ' ', p)
    return re.sub(r'\s+([.,;:)])', r'\1', re.sub(r'\s+', ' ', p)).strip()

def sentences(p):
    out, start = [], 0
    for m in SPLIT.finditer(p):
        end = m.start() + len(m.group().rstrip()) if m.group().strip() else m.start()
        if ABBR.search(p[start:end]):
            continue
        out.append(p[start:end].strip()); start = m.end()
    out.append(p[start:].strip())
    return [s for s in out if s]

def paragraphs(lines):
    kept = []
    for l in lines:
        if NOTICE.search(l):
            head = NOTICE.split(l)[0].strip(' (')
            if head: kept.append(head)
            break
        kept.append(l)
    kept = [t for t in map(tidy, kept) if t and re.search(r'\w', t)]
    dept = None
    while kept and DEPT.match(kept[-1]):
        dept = kept.pop()
    return kept, dept

def number(paras):
    n, out = 0, []
    for p in paras:
        row = []
        for s in sentences(p):
            n += 1; row.append({'n': n, 't': s})
        out.append(row)
    return out

def original(x):
    f = os.path.join(CACHE, 'pp' if x['base'] == 'petitions' else 'arch', f"{x['id']}.html")
    if not os.path.exists(f): return
    page = open(f, errors='ignore').read()
    m = re.search(r'<li>\s*<time datetime="([\d-]+)"(?:(?!<li>).)*?<summary>\s*Original Government response[^<]*</summary>\s*<div>(.*?)</div>', page, re.S | re.I)
    if not m: return
    ps = []
    for raw in re.findall(r'<(?:p|li)>(.*?)</(?:p|li)>', m[2], re.S):
        ps += [strip(b) for b in re.split(r'<br\s*/?>', raw)]
    second = re.search(r'<time datetime="([\d-]+)"(?:(?!<li>).)*?<h3>\s*Government responded to this petition', page, re.S)
    return second and second[1], [p for p in ps if p]

def norm(s): return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
def words(ps): return sum(len(s['t'].split()) for p in ps for s in p)
def flat(ps): return [s for p in ps for s in p]

def compare(a, b):
    """Mark each sentence of both replies: same = the other reply says it word for word."""
    A, B = flat(a), flat(b)
    for X, Y in ((A, B), (B, A)):
        other = [norm(s['t']) for s in Y]; whole = ' '.join(other)
        for s in X:
            t = norm(s['t'])
            s['same'] = t in other or len(t.split()) > 3 and t in whole

def fresh(ps, other):
    """Character ranges in each sentence whose words are not in the closest sentence of the other reply."""
    O = [[norm(w) for w in s['t'].split()] for s in flat(other)]
    squash = lambda t: re.sub(r'[^a-z0-9]', '', t.lower())
    whole = squash(' '.join(s['t'] for s in flat(other)))
    for s in flat(ps):
        if s['same'] or squash(s['t']) in whole: s['new'] = []; continue  # a lost space is not a new word
        spans = [(m.start(), m.end()) for m in re.finditer(r'\S+', s['t'])]
        w = [norm(s['t'][a:b]) for a, b in spans]
        sms = [difflib.SequenceMatcher(None, o, w, autojunk=False) for o in O]
        best = max(sms, key=lambda m: sum(b.size for b in m.get_matching_blocks()), default=None)
        size = sum(b.size for b in best.get_matching_blocks() if b.size >= 4) if best else 0
        if size < .4 * len(w): s['new'] = [[0, len(s['t'])]]; continue
        runs = [[j1, j2] for tag, _, _, j1, j2 in best.get_opcodes() if tag in ('insert', 'replace') and j2 > j1]
        joined = []
        for j1, j2 in runs:  # join runs split by one or two shared words, so marks read as phrases
            if joined and j1 - joined[-1][1] <= 2: joined[-1][1] = j2
            else: joined.append([j1, j2])
        s['new'] = [[spans[j1][0], spans[j2 - 1][1]] for j1, j2 in joined if j2 - j1 > 1 or len(w[j1]) > 3 or w[j1] in ('no', 'not')]
        s['new'] = [[a, b] for a, b in s['new'] if len(s['t'][a:b].split()) > 1 or squash(s['t'][a:b]) not in whole]

def main():
    rows, skipped, dropped = [], [], []
    for x in json.load(open(os.path.join(CACHE, 'pet.json'))):
        if not re.search(r'requested a (response which|revised)|revised response', x['details'] or '', re.I): continue
        o = original(x)
        if not o: skipped.append([x['id'], x['action'], 'original not found']); continue
        date, op = o
        ruling = RULING in x['details']
        summary = None
        # the page prints the original summary line first; the revised one is stored apart, so it goes from both
        # (unless that line turns up only in the body of the second reply, when it is body text, not a summary)
        body = lambda ls: norm(' '.join(ls))
        if len(op) > 1 and len(op[0]) <= 230 and not (body(op[:1]) in body([strip(x['details'])]) and body(op[:1]) not in body(op[1:])): summary, op = op[0], op[1:]; dropped.append((len(summary), x['id'], summary))
        rp = [strip(l) for l in re.split(r'\n+|<br\s*/?>|</p>', x['details'])]
        (op, dept), (rp, dept2) = paragraphs(op), paragraphs([l for l in rp if l])
        a, b = number(op), number(rp)
        if not ruling: skipped.append([x['id'], x['action'], 'a different reason for the second reply']); continue
        if norm(' '.join(op)) == norm(' '.join(rp)): skipped.append([x['id'], x['action'], 'both replies have the same body text']); continue
        if min(words(a), words(b)) < 25: skipped.append([x['id'], x['action'], 'a reply is under 25 words']); continue
        compare(a, b); fresh(a, b); fresh(b, a)
        T = lambda ps: ' '.join(s['t'] for s in flat(ps)).split()
        rows.append(dict(id=int(x['id']), url=f"https://petition.parliament.uk/{x['base']}/{x['id']}", request=x['action'].strip(), background=strip(x['bg'] or ''),
            signatures=x['n'], firstReply=(x['at'] or '')[:10], secondReply=date, department=(dept2 or dept or '').rstrip('.') or None, first=a, second=b, firstSummary=summary, secondSummary=strip(x['summary'] or '') or None,
            firstWords=words(a), secondWords=words(b), alike=round(difflib.SequenceMatcher(None, T(a), T(b), autojunk=False).ratio(), 3)))
    rows.sort(key=lambda r: r['id'])
    json.dump(rows, open(os.path.join(ROOT, 'data', 'pairs.json'), 'w'), ensure_ascii=False, indent=0)
    json.dump(skipped, open(os.path.join(ROOT, 'data', 'skipped.json'), 'w'), ensure_ascii=False, indent=1)
    print(len(rows), 'pairs;', len(skipped), 'left out')
    json.dump(dropped, open(os.path.join(ROOT, 'data', 'summary-lines-removed.json'), 'w'), ensure_ascii=False, indent=1)
    for s in skipped: print('  ', *s)

if __name__ == '__main__': main()
