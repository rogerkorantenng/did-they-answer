import json, os, sys, unittest
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
sys.argv = ['x', 'x', 'x']
import build_pairs as b, score as s

load = lambda f: json.load(open(os.path.join(ROOT, 'data', f)))
flat = b.flat

class Text(unittest.TestCase):
    def test_sentences_keep_every_word(self):
        t = 'We met Dr. Smith. It cost £1.5m. "Yes." No plans exist (see below). 2025 is next.'
        self.assertEqual(' '.join(b.sentences(t)), t)
        self.assertEqual(b.sentences(t)[0], 'We met Dr. Smith.')
    def test_notice_and_department_go(self):
        body, dept = b.paragraphs(['We will not.', 'Home Office', 'This is a revised response. The Petitions Committee requested...'])
        self.assertEqual((body, dept), (['We will not.'], 'Home Office'))
    def test_new_words(self):
        x, y = b.number(['Funding is available through the adult budget this year.']), b.number(['There are no plans for this, but funding is available through the adult budget this year.'])
        b.compare(x, y); b.fresh(y, x)
        t = y[0][0]
        self.assertEqual([t['t'][i:j] for i, j in t['new']], ['There are no plans for this, but'])

class Reading(unittest.TestCase):
    key = {'1234': {}}; tops = {'1234': {'A': 5, 'B': 3}}
    def test_good_line(self):
        self.assertEqual(s.parse('1234|B|70|A3,A4|NONE|A3', self.key, self.tops)[1], dict(pick='B', sure=70, answers={'A': [3, 4], 'B': []}, best=[3]))
    def test_refuses(self):
        for bad in ('1234|C|70|A3|B1|A3', '1234|B|40|A3|B1|A3', '1234|B|70|A9|B1|A3', '1234|B|70|A3|B1|B1', '9999|B|70|A3|B1|A3', 'hello'):
            self.assertIsNone(s.parse(bad, self.key, self.tops), bad)

class Numbers(unittest.TestCase):
    def test_wilson(self):
        self.assertEqual(s.wilson(5, 10), [0.237, 0.763])
    def test_sign(self):
        self.assertAlmostEqual(s.sign_test(5, 0), 0.0625); self.assertEqual(s.sign_test(3, 3), 1)
    def test_record_recounted(self):
        P = {r['id']: r for r in load('pairs.json')}; X = load('readings.json'); T = load('pair-test.json')
        self.assertEqual(len(X), len(P)); self.assertEqual(T['all']['pairs'], len(P))
        self.assertEqual(sum(x['reading']['pick'] == x['sentBack'] for x in X), T['all']['ai'])
        short = sum((P[x['id']]['firstWords'] < P[x['id']]['secondWords']) + .5 * (P[x['id']]['firstWords'] == P[x['id']]['secondWords']) for x in X)
        self.assertEqual(short, T['all']['shorter'])
    def test_word_counts(self):
        for r in load('pairs.json'):
            for k in ('first', 'second'): self.assertEqual(r[k + 'Words'], sum(len(z['t'].split()) for z in flat(r[k])))
    def test_marks_inside_sentences(self):
        for r in load('pairs.json'):
            for z in flat(r['first']) + flat(r['second']):
                at = 0
                for i, j in z['new']: self.assertTrue(at <= i < j <= len(z['t'])); at = j
    def test_balanced_and_round(self):
        R = load('pairs.json'); D = {r['id']: r for r in R}
        ids = s.balanced(R); self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(sum(s.not_longer(D[i]) for i in ids) * 2, len(ids))
        X = load('readings.json'); side = {x['id']: x['sentBack'] for x in X}
        rd = s.opening_round(R, side, [D[x['id']] for x in X if not x['right']])
        self.assertEqual(rd, json.load(open(os.path.join(ROOT, 'public', 'data', 'index.json')))['round'])
        self.assertEqual((len(rd), len(set(rd)), rd[0]), (10, 10, s.LEAD))
        self.assertEqual(sum(side[i] == 'A' for i in rd), 5)  # always pressing one button gets half
        self.assertEqual(sum(s.not_longer(D[i]) for i in rd[2:]) * 2, len(rd) - 2)  # and so does going by length
if __name__ == '__main__': unittest.main()
