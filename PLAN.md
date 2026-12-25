# Plan

**One line.** A long letter came back. See which sentences come closest to an answer, decide, and leave with a reply to send. And a game made of real letters that MPs sent back.

## Screens
| Path | What happens |
|---|---|
| `/` | Two ways in, the same size: check my letter, with three real letters to open in one press, or play the petition game. |
| `/play` | A petition and its two replies, in the order the AI saw them. Pick the one MPs sent back. If the AI disagrees, it shows its sentence and the visitor may switch. Then: the ruling, the AI's pick, and the words the second reply adds. Next petition. |
| `/pair/ID` | The same screen for any one petition, so it can be shared. |
| `/find` | Every pair, by word or by constituency. |
| `/record` | Every pair the AI judged, right and wrong, beside a rule that just picks the shorter letter. How it was tested, sources, licence. |
| `/your-letter` | Paste a question and a letter. For each thing asked, the AI marks the sentences closest to an answer, or says it found none, and gives no verdict on the letter. The visitor decides. On a no the reply is there at once; with several parts, ticks say which are still open. Nothing is stored. |

## Who decides what
- MPs: which reply was sent back. Shown as fact, quoted from the petition page.
- Code: which words are new in the second reply, all counts, which pairs go in the opening round.
- Claude Haiku 5.5: which letter it would send back, how sure it is, which sentences respond. Only sentence numbers come back; code looks up the words.

## Opening round (a rule, not a choice)
MPs asked for a more direct reply; second reply 0.8 to 1.25 times the length of the first; under 75% shared wording; under 1,100 words together. All such pairs where the second reply is not longer, and the same number where it is, closest in length first, so length gives nothing away. The longer ones are taken from each side so that, over the round, A was sent back as often as B (added 24 December, when the first version had eight Bs in ten). The AI got all of these right, so its shortest miss within the same limits is added, and the page says so. Petition 624406 opens the round, chosen by hand as a short, clear example. Shortest first, taking turns between petitions answered before and after the July 2024 election.

## Files and owners
| Part | Files | Owner |
|---|---|---|
| Data | `pipeline/`, `data/` | lead |
| Pair reading | output files only | ten fresh Haiku helpers, one batch each |
| App | `src/`, `index.html` | lead |
| Reading route | `api/`, `server/` | lead |
| Browser test | reports faults, edits nothing | one tester |

## Order
1. Pairs, frozen prompt, test plan (`docs/pair-test.md`), then the Haiku reading.
2. App on saved results.
3. Paste page and route, with saved outputs when there is no key.
4. Constituency counts, if they arrive.
5. Browser test, fixes, write-up.

## Look
A green leather desk under a lamp, with two real letters, an ink pad and a rubber stamp. You are the person who has to decide which letter goes back. The one bold moment is the stamp coming down on the letter MPs returned. Yellow highlighter marks the words the second letter adds, a pen underline marks what Claude picked, and red ink is for the MPs' ruling and for what is still open. Fonts, pictures and surfaces are listed in `CREDITS.md`.
