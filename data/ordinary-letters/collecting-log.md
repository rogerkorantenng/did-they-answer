# Log
Order worked: Brighton & Hove, Bury (newest meeting first), Scottish Government, Welsh Government. Cap set at 10 per body so four bodies fill 40; fixed before any item was picked.

## Skipped (up to the tenth kept item in each source)
- Brighton b41614: Q3, Q5 answer under 300 characters (Q3 also under 3 sentences); Q10 (611), Q12 (761) question over 600. Q15-67 not reached.
- Bury Feb 2026: Q3 (1067), Q4 (774) question too long. Jan 2026: Q2 answer 170 characters; Q4 (623), Q5 (822) question too long. Nov 2025: Q2 (821), Q3 (711), Q6 (675) question too long; Q5 about an injured child. Sept 2025: Q2 (child in a collision), Q3 not reached.
- Scottish Parliament pages 384-386, up to S7W-03485: 8 answers under 300 characters; S7W-03373, S7W-03343 under 3 sentences; S7W-03302 about a named private person.
- Senedd 6 Aug 2025, up to WQ97042: 11 answers under 300 characters; 5 contain a table (WQ97064, 65, 59, 60, 52); WQ97070, WQ97071 near-duplicates (same answer as WQ97069).

## Counting rules
Sentence count includes a sentence ending in a colon and a paragraph with no final stop. Bury prints a questioner's supplementary in the same cell; the cell is kept whole (L13, L20). Page-break joins: new paragraph if the page ended on a full stop.
Bury markers such as "- Supplementary asked on ..." after an answer are not part of the reply. PDF spacing slip "contrac t" was joined (L16).

## Uncertain
- Bury's licence is non-commercial; the Senedd page names its licence two ways.
- Scottish start page (384) was the page a web search returned, not page 1. The list moves as items are added, so page numbers will drift; item URLs are stable.
- L28 and L30 are on the same topic with different questions. L28, L30, L32 keep a document file name printed in the answer.
- Brighton, Scottish and Welsh questions were asked by elected members, not the public.

## Sources dropped
- London mayor's answers (search page returned a bot challenge). Manchester: three yearly pages were served (2025, 2026, 2023) but 2024 returned a challenge, so the site was dropped; 2023 was fetched by the same loop just after the refusal. Files are in raw/, unused.
- 403 or challenge on robots.txt: Bristol, Oxford, Camden, Islington, Leeds, Sheffield, Devon, Surrey, Somerset, Reading, Dorset, Cotswold, Lewisham, Darlington, Harrow, Cheshire East and others (raw/sweep*.log).
- robots.txt disallows all: Herefordshire, Oxfordshire, Southwark, Kirklees, Wandsworth, East Sussex, Derby.
- *.moderngov.co.uk hosts (Buckinghamshire, Hackney etc.) and Mid and East Antrim: robots.txt disallows ClaudeBot by name; skipped.
- Terms not open: Cambridge, York, Shropshire, Brent, Telford, Vale of Glamorgan, Epsom & Ewell, Adur & Worthing. Southampton unclear. Cheshire PCC: no licence found.
- No connection: Plymouth, Medway, Coventry, Mid Devon, West Berkshire and others.

## Request handling
Two robots.txt sweeps ran in the background while other sites were being fetched, so requests to different hosts sometimes overlapped. Requests within each job were 2 seconds apart.
