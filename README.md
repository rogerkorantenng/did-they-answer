# Did they answer?

You ask a council, a landlord or a school one plain question. A long, polite letter comes back, and you cannot tell whether it answered you.

Paste the question and the letter at **https://did-they-answer.vercel.app**. Claude Haiku marks the sentences closest to an answer, and you decide whether they answered. If not, a reply is ready at once: it quotes your question and their own words, and asks for a yes, a no or a date. Where a question has several parts, ticks say which are still open. Code checks that every quote is word for word, even while you edit. Your text goes to Anthropic's Claude to be read, and we do not store it.

The idea of "answered" comes from a public record. When 10,000 people sign a petition on the UK Parliament's website, the Government has to reply. The Petitions Committee, a group of MPs from government and opposition parties, reads those replies and sometimes sends one back, asking for one that deals "more directly" with the request. We found 153 petitions where both letters can be compared.

So the site is also a game. It shows you both letters for a real petition and you pick the one MPs sent back. Then you see their ruling, the sentence that settles it, the words the second letter adds, and which letter Claude Haiku picked. Choosing between the two letters, Haiku picked the one MPs sent back in 143 of 153; always choosing the shorter letter gets about 120.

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

**On ordinary letters.** We also tried it on 40 published answers it had never seen, from Brighton & Hove City Council, Bury Council and the Scottish and Welsh governments. Two AI readers (Claude Opus 5.6) marked the sentences that respond to each question first, without seeing Haiku's picks, and the pass marks were set before that. The readers said 40 of the 46 things asked were answered in full or in part. Haiku marked a right sentence for all 40; picking the sentences that share most words with the question does it for 33. Of all the sentences the version on the site now marked for those, 78 of 94 were right (75 of 82 in an earlier version, which marked fewer). For 5 of the 6 things a letter left out it still pointed to its closest sentence, so Claude shows the sentences and the visitor decides.

**On joined questions.** One sentence can ask two or three things, and a letter may answer only one of them. We had an AI write 20 questions and letters, with a key, and committed the pass marks before the only run. Claude cut all 20 questions as the key does, and code checked every cut against the question word for word. The replies asked again for none of the 26 things already answered and kept all 14 still open.

Test notes, with every result: `docs/pair-test.md`, `docs/ordinary-letters-test.md`, `docs/joined-questions-test.md`, `docs/one-letter-test.md` and `docs/reply-test.md`.

## Rebuild the data

```
python3 -I pipeline/build_pairs.py CACHE_DIR
python3 -I pipeline/score.py data/haiku-output data/pair-key.json
python3 -I pipeline/constituencies.py PETITION_JSON_DIR
python3 -I pipeline/patterns.py
```

Each script says at the top what its folder must hold. Sources: `data/SOURCES.md`.

The code is under the MIT licence (`LICENSE`). The petitions data (Open Government Licence v3.0), the public letters in `data/ordinary-letters/` (the words of 20 of the 40; the other 20 are links and scores), the fonts and the textures keep their own licences, listed in `CREDITS.md`.
