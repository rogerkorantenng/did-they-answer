# Test: several things asked in one sentence

Written on 25 December 2026, before the first run. The 20 questions and letters in `data/joined-questions/set.json` were written by an AI (Claude), and so was the key beside them. They are invented. They are not real letters.

The writer of the letters had not seen the site's prompt or code. The set has 10 questions that join two or three asks in one sentence, 5 with a single ask that contains "and", and 5 where the letter answers everything asked. It is run once through the site's own server, and the reply is built by the site's own code as if the visitor had pressed "No" and changed nothing.

The key gives each ask a stretch of the question that belongs to it alone, and says whether the letter answers it, partly answers it or leaves it open.

| What is counted | Pass mark |
|---|---|
| Cuts right: as many asks as the key, each holding exactly one of the key's stretches | 18 of 20 questions |
| Answered asks that the reply asks for again | 0 or 1 in all |
| Open or partly answered asks that the reply leaves out | 2 or fewer in all |

An ask counts as asked for again when it is ticked at the start, unless it is the only thing asked: there a "No" can mean nothing else, so the suggestion is counted instead.
