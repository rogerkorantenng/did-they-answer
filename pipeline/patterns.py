"""Count plain wording patterns in the first and second replies of all 153 pairs. No AI.
Usage: python3 -I pipeline/patterns.py   ->  data/patterns.json"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATTERNS = {
    'refusal': r"\bno (?:current |present |further |immediate )?(?:plans?|intention)|\bwill not\b|\bwon't\b|\bdoes not (?:intend|plan|support|agree|believe|consider)\b|\bnot (?:currently )?(?:planning|intending|considering)\b|\bdo not (?:intend|plan|support|agree|believe|consider)\b",
    'noPlans': r"\bno (?:current |present |further |immediate )?(?:plans?|intention)|\b(?:not|n't) (?:currently )?(?:have )?(?:any )?(?:plan|intend|planning|intending)",
    'understands': r'\b(?:understands?|recognis\w+|sympath\w+|appreciates?)\b',
    'committed': r'\bcommitt?ed to\b|\bcommitment\b',
    'money': r'£\s?[\d.,]+\s?(?:m|bn|million|billion)\b',
}
has = lambda name, text: bool(re.search(PATTERNS[name], text.replace('’', "'"), re.I))

if __name__ == '__main__':
    pairs = json.load(open(os.path.join(ROOT, 'data', 'pairs.json')))
    text = lambda letter: ' '.join(s['t'] for p in letter for s in p)
    out = {'pairs': len(pairs)}
    for n in PATTERNS:
        a, b = ([has(n, text(p[w])) for p in pairs] for w in ('first', 'second'))
        out[n] = dict(first=sum(a), second=sum(b), onlyFirst=sum(x and not y for x, y in zip(a, b)), onlySecond=sum(y and not x for x, y in zip(a, b)))
    json.dump(out, open(os.path.join(ROOT, 'data', 'patterns.json'), 'w'), indent=1)
    print(json.dumps(out))
