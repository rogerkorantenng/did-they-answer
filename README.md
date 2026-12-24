# Did they answer?

When 10,000 people sign a UK petition, the Government writes back. Sometimes a cross-party committee of MPs sends that reply back and asks for one that deals "more directly" with the request.

This site shows you both letters for a real petition. You pick the one MPs sent back. Then you see their ruling, what an AI picked, and the words the second letter adds.

Then bring a letter of your own, from a council, landlord, school or company, with the question you asked. The AI underlines the sentences closest to an answer, and you decide whether they answered. If not, you mark the part they missed and leave with a reply that quotes your question and their own words, and asks for a yes, a no or a date. Code checks that every quote is word for word, even while you edit. Your text goes to Anthropic's Claude to be read, and we do not store it.

## Run it

Needs Node 22.18 or later. No key is needed: the game and the examples use saved Claude Haiku outputs.

```
npm install
npm run build
npm start        # http://localhost:4173
```

`npm run dev` for development. `npm test` runs the Node and Python tests. `node tests/browser.mjs http://localhost:4173` checks it in Chrome.

To read new letters on the paste page, start the server with `ANTHROPIC_API_KEY` set in its environment. The key is only used on the server.

## The AI

**Claude Haiku 5.5** (`claude-haiku-5-5`) does two jobs.

1. For each of 153 petitions it read both letters in random order and chose the one it thought was sent back, how sure it was, and the sentence that best answers the request. Prompt: `pipeline/prompt-pair.txt`. It answered through Claude Code helper agents, and `data/haiku-output/` holds exactly what it wrote.
2. On the paste page it reads one question and one letter through the Claude API: `server/reader.js`.

It returns only letters, scores and sentence numbers. Code looks the words up, so the site cannot misquote. Claude Opus 5.6 helped write the code.

## How well it does

The test was written before Haiku compared a single pair, and the pass rule before any scoring: `docs/pair-test.md`. The right answer is the MPs' own decision.

| | Pairs | AI right | Always pick the shorter letter |
|---|---|---|---|
| All usable pairs | 153 | 143 (93%, 95% interval 88 to 96) | 119.5 (78%, 71 to 84) |
| Matched so length is no clue | 70 | 64 (91%, 83 to 96) | 36.5 (52%, 41 to 63) |

Ties in length count as half. Where only one of the two was right, the AI was right 28 times and the rule 5.

On a visitor's own letter, Claude shows the sentences and the visitor decides.

Test notes, with every result: `docs/pair-test.md`, `docs/one-letter-test.md` and `docs/reply-test.md`.

## Rebuild the data

```
python3 -I pipeline/build_pairs.py CACHE_DIR
python3 -I pipeline/score.py data/haiku-output data/pair-key.json
python3 -I pipeline/constituencies.py PETITION_JSON_DIR
python3 -I pipeline/patterns.py
```

Each script says at the top what its folder must hold. Sources: `data/SOURCES.md`.

The code is under the MIT licence (`LICENSE`). The petitions data (Open Government Licence v3.0), the fonts and the textures keep their own licences, listed in `CREDITS.md`.
