---
paths:
  - src/lib/search/**
  - src/components/search/**
  - src/app/search/**
---

# Src Lib Search decisions

## 2026-12-14 · Empty chip row falls back to the result list
- **Why:** User request: like related cards fill a thin page, tags should never be missing; when the closest cards give no chips, take them from the result list.
- **What:** If suggestTags finds no chips from the focus cards and the search has results, chips are computed again from the facets of the whole result list. Measurement on saved queries pending.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-12-14 · Thin occasions take chips from the page
- **Why:** User report: "1st engagement anniversary" and "Movie Night half birthday" showed no tag chips. Engagement Anniversary has 4 cards and Half Birthday 5; chips came only from the occasion own cards, under the 8 (suggestions.minResults) chips need.
- **What:** When the asked occasion has fewer than suggestions.minResults cards in the results, tag chips come from the first results of the page (its parent and close designs fill it). "1st engagement anniversary": Wedding Anniversary, Company Anniversary, Floral & Botanical…; "Movie Night half birthday": Girl, Boy, ages, Stars & Celestial, Music… Results unchanged.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-12-14 · Guessed-occasion searches take chips from the cards shown
- **Why:** User report: "Barney Surprise Party" showed no tag chips. Chips came only from cards of the query occasion (Surprise Party), a guess here, and none of the 40 cards shown is one.
- **What:** With a weak (guessed) occasion, tag chips come from the results like a search without an occasion. "Barney Surprise Party": Boy, Girl, 2nd, 5th, 4th, Party Hat, Gift Box, Cake, Balloon, Rainbow; "Water Balloon Surprise Party": Pool & Beach Party, First Birthday, Boy, Girl, ages. Results unchanged.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-12-14 · Guessed-occasion searches are filled too
- **Why:** User report: "Water Balloon Surprise Party" showed 1 template. Surprise party is read as a guess (0.5) next to a named theme, so the theme must match, and only one card has Water Balloon; the thin fill only covered searches without an occasion.
- **What:** With a weak (guessed) occasion, the named theme or element is the real match and a thin result is filled like a search without an occasion: usual theme, then nearest designs, to about 40. "Water Balloon Surprise Party": 1 → 40 (the water balloon card, then balloon party designs). Snapshot check running.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-12-11 · Keyword fill keeps the asked age with the words
- **Why:** Snapshot check of the embedding fill: "70 th birth" and "1st bi" counted every card with the word as exact (345 → 2,661), because the age filter was replaced by the keyword match.
- **What:** For a keyword search the real match is the details (age) and the words together; only cards failing that are fill. Re-measured on 2,767 saved queries: 121 winners (e.g. "xv invitation" 1 → 40, "bluey" 10 → 40, "curious george, party" 5 → 40), 0 to review, exact counts unchanged. Junk inputs with one weak match ("../../etc/passwd", "NaN") now also show about 40.
- **Files:** `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-11 · Thin searches filled with the nearest designs by embedding
- **Why:** User report: "rio" showed 1 template; the user asked to use the vector results to give more. The query alone embeds weakly (best match 0.35, under minBest), so query meaning was off.
- **What:** The fill now also uses embeddings: the designs nearest to the average embedding of the cards that matched fill the page to about 40 (near_rank <= RANKING.thinResults), for keyword searches ("rio": 1 → 40, jungle/parrot/safari kids cards) and detail searches ("bluey": 10 → 40). Needs one real match, so "coraline" keeps the browse list. "1st spiderman" is now capped at about 40 (37) instead of 79.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-12-11 · Thin searches without an occasion are topped up to about 40
- **Why:** User report: "1st spiderman" showed 1 template (a Spider-Man baby shower). The user wants about 40 relevant templates, so search never looks weak: without an occasion, "1st" kept only cards with no or a 1st printed age, and no Spider-Man card is a 1st.
- **What:** RANKING.thinResults = 40. Fewer strict matches than that and the page is topped up after them: asked theme or element at any age (relaxed_subject 2), the theme those cards usually share, e.g. Superhero (1), designs close in meaning (0). "1st spiderman": 1 → 79 (1 strict, Spider-Man cards, Superhero cards, spider designs). Measured on 2,767 saved queries: 21 winners (e.g. "spiderman invite" 13 → 73, "birth day at water park" 31 → 278), 0 to review, nothing lost, exact counts unchanged.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/ranking.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-11 · First Birthday and Sweet 16 searches include other birthday kinds with the asked theme
- **Why:** User report: "1st birthday spiderman" showed no Spider-Man card (Boss Baby, Monster Inc… first) while "birthday spiderman" showed many. Every Spider-Man card is a Kids Birthday (3rd-11th), and First Birthday only let in its own and its parent (Birthday) cards.
- **What:** With an asked theme or element, First Birthday / Sweet 16 searches also take Kids Birthday and plain Birthday cards that have it (not Quinceañera / Debut). Cards with the subject rank first (new subject_first rung), nearest age first, then the occasion cards without it; chips come from the subject cards. Measured on 2,767 saved queries: 35 winners (more results), 1 to review ("hello kitty theme 1st bday free": the other Hello Kitty cards now follow its single first birthday card), nothing lost.
- **Files:** `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-09 · Other card types after invitations when the query says invitation
- **Why:** Tester feedback: "minimalist birthday invitation" showed birthday greetings among the first results (#15, #17).
- **What:** When the query says invitation (and asks no other card type), Greeting and every other non-Invitation card ranks after equally good invitations (niche rung). Before, only Save the Date and Announcement did. Measured: 30 queries reordered, none lost results.
- **Files:** `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-09 · "dark" counts as black only alone
- **Why:** Tester feedback on "Black wedding invitation with red roses": cards with only "dark red" / "dark green" shades and no black counted as black and ranked #7-#10. The user asked: dark followed by a color is that color, dark alone ("birthday in dark theme") is black.
- **What:** Query: "dark green birthday" asks for green only (was green + black); "dark theme", "dark and gold" still ask for black. Cards: the word "dark" matches black only when no color word follows. The wedding search now shows 8 black-and-red cards first.
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/parse-query.ts`, `src/lib/search/search-templates.ts`

## 2026-12-09 · No design chip named like the asked occasion
- **Why:** Tester feedback: "sleepover birthday party invitation" offered a Sleepover theme chip, repeating the query.
- **What:** A theme, element, style, mood or color chip whose every word is in the name of an asked or ticked occasion is not offered.
- **Files:** `src/lib/search/suggest-tags.ts`

## 2026-12-09 · No chips that repeat the query or lead to an empty row
- **Why:** Tester feedback: "birthday save the date" offered Save the Date and "quinceañera birthday invitation" offered Quinceañera, repeating the query; after "Sweet 16 birthday invitation", tapping Boy (3 cards), Neon & Glow, Fairy & Magic, Tropical or Garden & Nature left no further tags.
- **What:** The asked card type / second occasion chip is gone. Outside small searches a chip needs 8 cards (minResults), so its tap still leaves enough cards for more tags; the Boy/Girl partner needs the same. Searches with 40 results or fewer keep the 3-card minimum.
- **Files:** `src/lib/search/suggest-tags.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-08 · Short chip steps are followed by the next step
- **Why:** The user found too few tags for "birthday" and a ticked Birthday: only First Birthday, Kids Birthday and Sweet 16 showed (3 chips), and asked for more tags.
- **What:** The first open step is followed by the next open step until the row has 10 chips: "birthday" (typed or ticked) shows First Birthday, Kids Birthday, Sweet 16, then Girl, Boy and ages. A tapped group's events are followed the same way. Queries with no occasion still show occasion groups only.
- **Files:** `src/lib/search/suggest-tags.ts`, `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-08 · Ticking an occasion ranks and suggests like typing it
- **Why:** The user compared typing "birthday" with ticking Birthday: same 2,987 cards but a different order (newest first vs plain Birthday first) and different chips (ages vs kinds), and asked for both to work like typed.
- **What:** One ticked occasion with an empty search box is read as its label with that occasion (rules only, no AI), so results and chips match the typed word. Its kinds stay the open occasion step; ticking a kind with its parent keeps only the kind. Occasion groups and two unrelated occasions keep the browse order. AI-off snapshot: 2,767 queries unchanged.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/suggest-tags.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-08 · Occasion counts include kinds; invitation typos read as invitation
- **Why:** Tester screenshot: for "inviation" the Birthday chip said 731 and the sidebar Birthday 513, and "birthday inviation" offered only First Birthday 7 and Kids Birthday 24. The sidebar counted only cards tagged plain Birthday while ticking it keeps the whole family, and the typo was searched as a word, keeping only cards that spell it that way.
- **What:** Occasion counts (sidebar, quick tags) include child occasions once per card, so Birthday shows 2,987 in both places. Common typos of "invitation" (INVITATION_TYPOS) carry no meaning, like the word: "inviation" gives the same results and chips as "invitation". A broad searched occasion ("anniversary") is not offered as its own chip. AI-off snapshot: 2,767 queries unchanged.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/taxonomy.ts`, `src/lib/search/parse-query.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-07 · Group chips read "Birthday", not "Birthday Events"
- **Why:** The user found "Birthday Events" then a "Birthday" chip after tapping it confusing ("inviation" test): the same tag shown twice under two names.
- **What:** Group chips and the active group tag show the plain group name. After a group is tapped, the occasion with the same name (Birthday, Wedding, Anniversary) is not offered as an event chip; its cards stay in the results.
- **Files:** `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-04 · Chips count the picked occasion, not the searched one
- **Why:** Testing "opening" then tapping Housewarming showed no chips: the query reads as Grand Opening, chips counted only Grand Opening cards, and the Housewarming filter left none. After Corporate Event, only the 3 cards saying "opening" were counted.
- **What:** A picked occasion filter replaces the query occasion when choosing the cards chips are counted from. When the best tier has fewer than minResults cards, the first focusFallback results of every tier are used.
- **Files:** `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-04 · Pick many design tags; each narrows
- **Why:** The user wanted to pick as many template tags as they like with the step-by-step chips, except the occasion, which is picked once. Before, a chosen theme closed its kind (a second one would have widened the results, since values were OR-ed).
- **What:** Themes, elements, styles, moods and colors now need every chosen value (Princess + Floral keeps cards with both), in chips and the sidebar. After a tap, the chips show the rest of that step first, then the next step. Occasion, age, boy/girl, card type, photo and language stay one pick.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/suggest-tags.ts`, `src/lib/search/types.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-04 · Up to 10 occasion group chips
- **Why:** The user asked why only 4 occasion chips showed: with chips shown one step at a time, the occasion step is the whole row, so 4 groups left it half empty.
- **What:** A query that names no occasion shows every occasion group with 5+ cards, up to 10, best fit first.
- **Files:** `src/lib/search/ranking.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-04 · Tag chips show one step at a time
- **Why:** The user did not like a mixed row filled from several kinds: chips should guide step by step. "pink" first shows only occasion chips; after a tap, age and who; then theme, element, style, color (skipped when the query names one) and format.
- **What:** Only the first open step is shown: occasion → age and who → theme → element → style/mood → color → format (card type, photo, language). A step the query or a filter answers, or with fewer than 2 chips, is skipped. Occasion groups and a tapped group's events show alone. Replaces the same-day fixed order that filled the row from all steps.
- **Files:** `src/lib/search/suggest-tags.ts`, `src/lib/search/ranking.ts`, `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-12-04 · Tag chips come in a fixed step order and fill the row
- **Why:** The user asked for a predictable chip row: occasion first when the query has none, then style, format, elements and so on, with a kind the query already names hidden and its places given to other kinds, so the row always offers choices. Before, one mixed score put ages, elements and genders in a different order per query (First Birthday came last for "kids birthday dinosaur") and other themes still showed for "safari".
- **What:** Chips go occasion → age → boy/girl → theme → element → style/mood → color → format (card type, photo, language), each with a few places; leftover places go to the remaining steps in turn up to each kind cap. A kind the query names is hidden. Wedding and anniversary searches get no Boy / Girl. Short rows are filled with style, mood, color, photo and language chips of all results. After occasion group chips, the other steps fill up to 10.
- **Files:** `src/lib/search/suggest-tags.ts`, `src/lib/search/ranking.ts`, `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-11-27 · Holiday and unasked card types rank as niche; Islamic, lover, 2 people, Spanish words
- **Why:** v3 phase 2 new feedback (329 notes, 26-27 Nov): "birthday decorations", "birthday, party, decorations", "unique, decorative" opened with Christmas, Easter and gingerbread cards, and Halloween / Christmas cards showed high on plain searches (hapypy birthday, sleepover party, 13 bday); "islamic birthday invitation" showed Christian baptism cards (faith theme); "elegant birthday invitation, sleek", "classic birthday", "princess birthday" had a Save the Date at #1–5; "lover", "2 people … couple", boliche, abejita, color vino, bordo plateado, verde olivo were not read. User chose groups 1–4 with no worse results.
- **What:** NICHE_DESIGNS gets a holiday entry (Christmas / Halloween / Easter / Valentine / Thanksgiving / Hanukkah / St Patrick / July 4th tags, names and extra occasions): on a search that does not name a holiday these cards come after equally good ones. An unasked Save the Date or Announcement (no card type, or Invitation, asked) is niche too. New Islamic theme (islamic, muslim, mosque…). lover is an adult person word; couple / couples and "2 / two / both people" ask a joint card (asksJointCard shared with Explain numbers); people / persons are filler, also dropped from saved AI keywords. Spanish: boliche → bowling, abejita → bee, vino / bordo / guinda → burgundy, plateado / plata / gris → silver, olivo / oliva → olive shade. "decorations" stays a word (dropping it changed success-rated decor queries). Checks: AI-off and saved-AI snapshots; cards that left a top 10 are unasked save-the-dates (≈1,100 entries) and holiday cards (≈440); a normal card left only on the target queries (and one equal-score swap on 你好).
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/search-templates.ts`, `src/lib/search/parse-query.ts`, `src/lib/search/resolve-intent.ts`, `src/lib/search/failed-query-checks.ts`

## 2026-11-26 · Cowboy and Gatsby readings; Arangetram card is not a debut
- **Why:** v3 phase 2 open feedback: "cow boy birthday party" showed cow and farm cards (#34 cowboy card should be first); "womens great gatsby birthday" showed fiesta and pajama parties ("great gatsby" was a Themed Party occasion phrase, so a second occasion); "debut party" #27 was a Bharatanatyam Arangetram card tagged Debut. User asked to fix open issues without making any result worse.
- **What:** "cow boy" / "cow girl" read as cowboy / cowgirl (Western theme, boy / girl). "great gatsby" and "roaring 20s" moved from the Themed Party occasion to the Gatsby & Art Deco theme. Data: template 49103 (Arangetram) occasion debut → music_recital, extra_occasions {music_recital} → {} (embedding not recomputed). Snapshot vs previous: top 10 changed only for cow boy birthday party (+ "2 yrs") and womens great gatsby birthday (none rated success); every birthday search lost that one card (2988 → 2987), top 10 kept. Not changed on purpose: jump-and-play cards (tagged dance / play, and trampoline already has 12+ spellings, the text-match cap), glow / sky blue / horror order (tags cannot tell them apart), typed free keeps PRO matches after free ones (gorl pink), duplicate templates (data).
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/parse-query.ts`

## 2026-11-26 · Salgirah / Noor Mowlana stays a birthday reading
- **Why:** v3 phase 2 testers expected Islamic celebration cards for "salgira mubarak" and "noor mowlana shah rahim salgira mubarak". The user decided (2026-11-26) they should not be treated as a religious occasion.
- **What:** salgira / salgirah keep reading as Birthday (greetings when "mubarak" or wishes). No religious occasion or Islamic ranking is added for these queries; their failed-query rows stay as they are.
- **Files:** `src/lib/search/taxonomy.ts`

## 2026-11-26 · Asked card type ranks before themes and age
- **Why:** v3 phase 2: "save the date quinceanera, sweet, fiesta" had no Save the Date card in the top 12, because the card type was an "other detail" after themes (fiesta) and the printed age (15), and none of the 12 quinceañera save-the-dates has either.
- **What:** New ladder rung kind_match right after the occasion tier and separate kinds: when the query names a card type other than Invitation (Save the Date, Greeting Card, Announcement), those cards come first; themes and age order them within. Snapshot: only card-type queries changed (quinceañera save the date top 8 all Save the Date, mens / teen birthday save the date, wishes greetings). "save the date for 6th birthday boys" now shows save-the-dates (no 6th one exists) before 6th boy invitations.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-11-26 · Hindi/Urdu person and birthday words, missing theme spellings
- **Why:** v3 phase 2 feedback: "wish you happy birthday bhai" showed female designs; janmdin / salgirah were not read as birthday; orange plaid, chess, kingship, spiderman and my melody found the wrong cards though matching tags existed. User chose the quick reading fixes.
- **What:** bhai, bhaiya, bhaijaan, bro read as boy; didi, behen, bahan, sis as girl. janmdin / janamdin / salgirah / salgira are birthday words; shaadi ki/ke salgirah is a wedding anniversary. Spellings added to learned terms by taxonomy entries with the same id: plaid / tartan / buffalo check → Gingham, my melody / sanrio → Hello Kitty, spiderman / spidey → Spider Man, chess / checkmate → Chess Piece, kingship / kings / kingdom → Princess & Royal. resolve-intent keeps a sure rules occasion when the AI found none, a rules theme the AI left as a keyword, and drops adult person words ("papa") from AI keywords on an adult birthday. "Invitation" is never offered as a card type chip. npm run search:vocab-seed also loaded 77 earlier taxonomy spellings never seeded (trampoline / jump place, aqiqa, debutante, bakrid…). Snapshot (AI off) vs previous: only target queries changed; kingdom royal crown 1→113 direct, shaadi ke salgirah now Wedding Anniversary. "melody" alone stays a word (music). Salgirah religious reading (noor mowlana) left for the user.
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/resolve-intent.ts`, `src/lib/search/suggest-tags.ts`

## 2026-11-26 · Adult person words, spaced ages, card type chips (v3 phase 2 tags reasons)
- **Why:** v3 phase 2 tags reasons (54 new): mens / women / mom / guy / male birthday showed First Birthday, Sweet 16, Princess and 3rd–8th chips (13 reports); "10 th" and "23 th" were not read as ages; birthday reminder, thank you and save the date asked for a Save the Date / Thank You chip; "birthday with effect" and "kids activities" found nothing. The user chose groups 1, 2 and 4.
- **What:** On a plain birthday with no age asked, adult person words (men, women, lady, guy, male, female, mom, dad, wife, husband…, not after little/lil/baby/young) read as the Adults audience (18–64): adult cards rank first and chips show adult ages and Men / Women. guy, male, female, gents, mens, mum, mummy became gender words (papa stays a word: Hindi and Spanish). On a birthday the rules gender is kept when the AI left it out, and the gender word is dropped from AI keywords. "10 th" reads as 10th. New Card type chip group; the card type or second occasion a query names comes first as a chip when it narrows (Save the Date 37, Thank You 2). KEYWORD_KINDS: "effect" asks glitter / glow / neon / sparkle / confetti cards, "activities" asks games / crafts / activity cards; only those words start it. Snapshot vs last commit: adult queries direct e.g. mens 608→61, women 1265→266, womens butterfly 110→6 (adult only), 1 st birthday now First Birthday; papa queries unchanged. v3 phase 2 report searches logged again. Not fixable by search: welcome sign (0 birthday cards), program (1), thank you (2).
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/parse-query.ts`, `src/lib/search/resolve-intent.ts`, `src/lib/search/suggest-tags.ts`, `src/lib/search/keyword-concepts.ts`, `src/lib/search/ranking.ts`, `src/lib/search/types.ts`, `src/lib/search/search-templates.ts`

## 2026-11-25 · Negated parts are left out of search ("no photo", "non pro", "without rsvp")
- **Why:** Testers: "birthday without rsvp" still showed RSVP cards, and the user asked that without / no / not filter out what follows for every such query. Checking the test sheet showed several were read backwards: "no photo" and "without photo" asked for a photo, "non pro" and "without pro" ranked PRO first, "not twins" asked for joint cards. In Gujarati and Hindi "no" means "of" ("mara bhai no birthday"), so a blanket rule was ruled out.
- **What:** negation.ts reads without, with out, w/o, no, not, non, except, excluding, avoid, minus, skip, dont want (plus "rsvp free / rsvpless") followed by one understood thing, and removes those words before the query is read. Hidden: photo (not has_photo), PRO or free (when Free / PRO filtering is on), RSVP line (prints_rsvp), theme, element and color tags. Ranked lower only: joint card, printed age ("no year"), style ("not so simple"). An occasion, card word or card wording after it ("bhai no birthday", "no card", "no gifts", "no host") leaves the query unchanged. The intent carries exclude, report tags show dashed "No photo" chips, and Explain numbers counts without the hidden cards and lists them as left out. Replaces the 2026-11-18 card_text no-RSVP rule. Snapshot: only "birthday without rsvp" (2988→577, all without RSVP) and "birthday which is not in pro" (0→235 direct, all free) changed; the reports were logged again.
- **Files:** `src/lib/search/negation.ts`, `src/lib/search/search-templates.ts`, `src/lib/search/failed-query-checks.ts`, `src/lib/search/query-tags.ts`, `src/lib/search/types.ts`, `src/lib/search/taxonomy.ts`, `src/components/search/count-explanation.tsx`, `src/components/search/report-query-tags.tsx`

## 2026-11-25 · Seniors audience: old lady, old men, senior citizen rank 60+ birthdays first
- **Why:** Tester feedback: "old lady birthday party" and "senior citizen birthday party" showed cards with no age or kids cards. The user asked that it work for men and women and other words too (old men, old gentlemen, old brother), not only lady.
- **What:** New query audience Seniors (ages 60–110), read from old/elderly/aged/senior/retired plus a person word (lady, men, gentlemen, brother, mother…), senior citizen, elderly, old age, retiree, grandma/grandpa/granny/nani/dadi. Like Toddlers it only ranks: 60th–100th birthdays first, and the gender word still sets the gender. "old" or "senior" alone, older brother, elder sister and old friends are not read (5 years old, old school, senior prom). Seniors counts as adult for the Men/Women chips. Snapshot: only the target queries changed (old lady 1265→48 direct, grandpa 608→13, top 10 all 60+).
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/suggest-tags.ts`

## 2026-11-24 · Failed queries: case type filter
- **Why:** User wants to check failed and passed report queries by test-sheet case type, as on the Search report page.
- **What:** Each failed-query row gets the case types of its query from search_report_import (same version as its report, matched by normalized query) and shows them under the query; a Case type filter lists the chosen version types (all versions when none). Also fixed a duplicate React key when a theme and an element share an id (rainbow).
- **Files:** `src/lib/search/failed-queries.ts`, `src/lib/search/failed-query-filters.ts`, `src/app/search/insights/page.tsx`

## 2026-11-24 · Failed queries page lists passed searches as No gap
- **Why:** User wants to check every report query on the page, not only the failed ones (v3 phase 2: 846 searches, 332 failed).
- **What:** getFailedQueries({ includePassed }) also returns searches with no failed visit, gap type no_gap (green "No gap" badge, Explain numbers says why it passed). The page lists them by default; a Gap filter picks All, Failed only, No gap, Content gap, Search gap or Not chosen. The daily report still saves failed searches only.
- **Files:** `src/lib/search/failed-queries.ts`, `src/lib/search/failed-query-filters.ts`, `src/app/search/insights/page.tsx`, `src/components/search/count-explanation.tsx`

## 2026-11-23 · Failed queries from report runs; new filters
- **Why:** User wants every failed query of a search report run (version / phase) on the Failed queries page, with the report filters, more sorts and a number condition; the date range, gap and minimum-visit filters were removed on request.
- **What:** search_log.report_id (migration 018) links a log row to its report; saveSearchReport logs the current search of every capture, and npm run search:report:log -- --version=N [--phase=N] [--again] backfills older reports (v1, v2, v3 p1 and p2 logged with todays search, cached readings, no AI calls). Report searches are judged on results only (no click is skipped). Page filters: search query, version (all / search page only / vN report), phase, sort (latest first default, oldest, priority, visits, fewest direct, most/fewest templates, lowest relevance, A-Z) and one condition column op number (=, >, <, >=, <=). Rows link to their report; the Why column keeps only Explain numbers, whose modal now holds the reasons and the collection direction. The daily failed-query report covers search-page searches only.
- **Files:** `db/migrations/018_search_log_report.sql`, `src/lib/search/report-search-log.ts`, `src/lib/search/report.ts`, `scripts/log-report-searches.ts`, `src/lib/search/failed-queries.ts`, `src/lib/search/failed-query-filters.ts`, `src/app/search/insights/page.tsx`, `src/components/search/count-explanation.tsx`

## 2026-11-23 · Failed queries: Not chosen, recount by tags, missing-tag hints
- **Why:** User review of Failed queries: "holy cow im one birthday" (5 exact, 100% relevance) and the Cocomelon toddler search (0 exact because "toddler" is not printed on cards, though the toddlers audience covers it) were labelled content gaps. Search logic is approved and must not change, so only the report was improved.
- **What:** Report only, search unchanged. 1) Exact-match reasons use the larger of the logged exact count and a recount where typed words covered by an understood tag (audience, theme, element, occasion, color, style, format; not gender) count through the tag; when only that wording is missing the visit gets the note "Typed words not on cards", not "No exact match". 2) New gap type not_chosen: understood, failed only by no click / bounce / searching again, with a strong best match. 3) Amber hint when cards name an asked theme or element but lack its tag (name only, broad themes skipped).
- **Files:** `src/lib/search/failed-queries.ts`, `src/lib/search/failed-query-checks.ts`, `src/app/search/insights/page.tsx`

## 2026-11-20 · Reviewed gender applied to birthday templates
- **Why:** The AI gender check plus a person review of all 1,604 neutral birthday cards (/search/gender-review) found 278 girl and 205 boy cards wrongly tagged neutral, so girl/boy searches missed them.
- **What:** template_search.gender now uses final_gender from template_gender_review (applied_at set; current_gender keeps the old value as backup). Enrichment saves keep an applied reviewed gender instead of the tagger value. Embeddings of the 483 changed cards are stale until search:embed runs.
- **Files:** `src/lib/search/enrichment-store.ts`, `db/migrations/016_template_gender_review.sql`

## 2026-11-20 · Asked shade counts as much as a first color tag
- **Why:** Retest of approved v3 phase 1 queries: after the first color tag became worth 2 points, "birthday mauve" put plain purple-first cards above cards with the mauve shade (approved order dropped to 13/24).
- **What:** A match on the asked shade ("mauve", "sky blue", "fuchsia") now counts RANKING.mainColorTags points, the same as the color being first. Mauve back to 19/24 of the approved order; fuchsia, hot pink and sky blue unchanged.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-11-20 · Tag chip fixes from tester tags reasons
- **Why:** Testers added a tags reason on 41 v3 phase 1 reports: kids tags for a 47th, Girl without Boy, Boy/Girl on a 35th or 60th, one or two chips for small searches (coraline, voucher, ticket), no style chips, Quinceañera/Crown/Dress on "birthday reminder", "4 pics of baby" with no photo, and "thank you" ignored in "birthday thank you invitation".
- **What:** Chips fall back to the first 40 results also when no card has every asked detail; separate kinds never decide birthday chips; Boy/Girl as a pair (partner needs 2 cards) and Men/Women from age 18 or "adult"; minCountSmall 3 when 40 results or fewer; one slot for the best style; resolve-intent keeps the rules photo and second occasion when the AI left them out. Result order of 50 approved queries unchanged beyond the earlier intended changes.
- **Files:** `src/lib/search/suggest-tags.ts`, `src/lib/search/search-templates.ts`, `src/lib/search/ranking.ts`, `src/lib/search/resolve-intent.ts`

## 2026-11-20 · Nine ranking fixes from v3 phase 1 Major feedback
- **Why:** Tester Major feedback on v3 phase 1: red-with-some-black cards among black results, debutante balls for "maroon birthday", 5th/6th tags and 4th-10th cards for "toddler", 70th/80th and 80th/100th cards mixed, birthdays with no age before nearby ages for "free debutante", farm cards before the sheep card and Eid/Passover cards for "shawn the sheep, party, kids", and every 11th birthday before trampoline cards for "eleventh birthday at jump place".
- **What:** 1) Main color: first color tag 2 points, second 1. 2) RANKING.separateKinds (quinceanera, debut) rank after other cards of a plain birthday unless their age is asked. 3) Tag chips fall back to the first 40 results (RANKING.suggestions.focusFallback), not the whole tier. 4) Equally far ages stay together, younger first (age_tie). 5) "toddler" is an audience of ages 1-3. 6) An implied age ranks other birthdays nearest first, then no age (the tier still puts the occasion first). 7) An asked element in a card first two element tags ranks first (RANKING.mainElementTags). 8) The rules kids birthday (and its confidence) wins over a themed_party/birthday/none AI reading. 9) New trampoline element ("jump place", "jump party", "bounce house"…); a rules element is added to the AI reading only when the AI kept its exact name as a keyword ("gift card" is not a gift). Also: the parent-occasion check is built lazily (an unused parameter broke weak kids occasions). Checked on 50 approved v3 phase 1 queries: unchanged except the intended ones.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/ranking.ts`, `src/lib/search/taxonomy.ts`, `src/lib/search/parse-query.ts`, `src/lib/search/resolve-intent.ts`

## 2026-11-19 · Tags feedback reason shown directly in the report table
- **Why:** User asked to see the tag feedback reason straight in the report list instead of opening the feedback dialog per row.
- **What:** The report table has a Tags reason column (desktop) and a Tags line in the mobile card showing the current version notes (currentTagsReason), with an em dash when empty.
- **Files:** `src/components/search/report-table.tsx`

## 2026-11-19 · Typed "free" ranks free first instead of hiding PRO
- **Why:** User: for "aqiqa invitation free, child" only the 18 free aqiqa cards showed and the relevant PRO aqiqa cards were hidden; show the PRO ones after the free ones run out. Testers had also expected PRO matches for "birthday gorl pink free".
- **What:** With SEARCH_PRICE_FILTER_ENABLED on, "free" (or "pro"/"premium") in a query is a ranking step (price_match) after the occasion, subject, design and main color, before the age: matching cards first, then the others. The sidebar Free / PRO option is still a hard filter. With the setting off, nothing changes.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/features.ts`, `.env.example`, `src/components/search/how-it-works/explainer.tsx`

## 2026-11-19 · Optional tags reason in report feedback (current version only)
- **Why:** Testers need to note problems with the current version's suggested tags, but often the tags are fine and there is nothing to add.
- **What:** The feedback form has an optional "Suggested tags reason" in the Current version part only (not Live). Empty is saved as null (search_report_feedback.current_tags_reason, migration 015). It shows as "Tags:" in the feedback summary and as a "V2 Tags reason" column in the CSV export.
- **Files:** `db/migrations/015_search_report_tags_reason.sql`, `src/components/search/report-feedback-dialog.tsx`, `src/components/search/report-feedback-summary.tsx`, `src/lib/search/report.ts`, `src/lib/search/report-export.ts`, `src/app/api/search/report/feedback/route.ts`

## 2026-11-18 · Without RSVP ranks cards with no reply line first
- **Why:** Tester basic issue 5: "birthday without rsvp" should show cards without RSVP first, but AI read "no rsvp" as a keyword, so cards that print RSVP ranked first (24 of the top 24).
- **What:** NO_RSVP_QUERY ("without/no rsvp", "rsvp free") adds a detail: card text present with no RSVP_CARD_TEXT line; the words without/no/rsvp are dropped from text matching. With an occasion it ranks, without one it filters. The browse branch now references the query vector so a query with nothing left to score cannot fail on an untyped parameter.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/taxonomy.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-11-18 · Generic themes are not the subject
- **Why:** After subject-first ranking, "happy birthday sky blue, celebration, decor" put teal and purple cards tagged "celebration" above the sky blue ones (tester color issue 9); the word "celebration" is on 5,728 cards (51%).
- **What:** Themes in RANKING.broadThemes (celebration) still count as design but not as the asked subject, so they never outrank an asked color. Other themes are unchanged.
- **Files:** `src/lib/search/ranking.ts`, `src/lib/search/search-templates.ts`

## 2026-11-18 · Asked theme or element ranks before the rest of the design
- **Why:** v3 phase 1, "Make a colorful dinosaur-themed birthday invitation for a 3-year-old boy": Toy Story 3rd (Rex is tagged as a dinosaur element) was #1, and 36 colorful 3rd birthdays without a dinosaur ranked above dinosaur 4th/2nd cards, because every design detail counted the same and "colorful" could stand in for the dinosaur. User: theme, style and element come first; the milestone is editable and should only order cards within the same design.
- **What:** Inside the design rung, the asked themes and elements (subject_hits, elements still count double) rank first, then cards tagged with them (subject_tags) before cards that only mention them, then the rest of the design (colors, styles, photo, audience, joint), then main color, then age. Queries without a theme or element are unchanged.
- **Files:** `src/lib/search/search-templates.ts`, `src/components/search/how-it-works/explainer.tsx`

## 2026-11-18 · Browse list when nothing is understood or found
- **Why:** v2 phase 1: 24 Empty/Unrelated/Invalid queries (asdfghjkl, null, [NBSP], OR 1=1 --) showed an empty page while live showed templates; the user asked for a template list on random queries, but an understood or filtered search that finds nothing should stay empty.
- **What:** When a typed query returns 0, nothing in it was understood (no occasion, age, design, type, format, language or audience) and no sidebar filter is picked, search returns the browse list with fallback: not_understood. The page shows a notice above it and logs the search as 0 results; report snapshots keep the flag.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/parse-query.ts`, `src/app/search/page.tsx`, `src/lib/search/report.ts`, `src/components/search/report-grid.tsx`

## 2026-11-17 · Gender from a design word is part of the design
- **Why:** Feedback: "cowgirl invitations for 13 year olds" showed a neutral Western Cowboy card at #3, because gender was only a late tie-break and that card was closer in age.
- **What:** When the gender comes from a design word (cowgirl, cowboy, princess, prince, ballerina, queen, king) it counts in the design rung; from event words (quinceanera, bride, groom) it stays a tie-break.
- **Files:** `src/lib/search/search-templates.ts`

## 2026-11-17 · Occasions imply their age; debut is an 18th
- **Why:** Feedback: 21st debut cards showed among 18th ones; testers expect 18th birthday cards after the debut cards ("debut" was only a learned occasion and "debutante" an element).
- **What:** Debut is a built-in Birthday occasion (debut, debutante, debutante ball). With no age typed, OCCASION_AGES applies (debut 18, quinceanera 15, sweet 16, first birthday 1): that age first, then no age, then other ages; a card of the occasion with another age ranks after parent-occasion cards with the right age (debut 18 -> no-age debut -> 18th birthdays -> 21st debut).
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/search-templates.ts`

## 2026-11-17 · Save the date for another occasion, kids words
- **Why:** Feedback: "save the date kid birthday" showed wedding save-the-dates although 24 birthday ones exist; "joint kids party" mixed in adult cards.
- **What:** "save the date" next to another (non-wedding) occasion becomes that occasion with card type save-the-date. "kid/kids/child/children/toddler" with "birthday" or "party" reads as Kids Birthday. Joint words count as understood, so these queries no longer need AI.
- **Files:** `src/lib/search/parse-query.ts`, `src/lib/search/taxonomy.ts`

## 2026-11-17 · Main color and shades rank first
- **Why:** Color feedback: cards where the color is a small detail ("brown" boots on a light blue card) were called "not brown"; "fuchsia", "sky blue" and "mauve" matched the whole color family. Tag order proved to show prominence (97% of name-stated colors are in the first two tags).
- **What:** Inside the design rung, a card scores one point per asked color in its first two color tags (RANKING.mainColorTags) and per asked shade in color_shades (COLOR_SHADES). It only orders cards; result counts and queries without a color are unchanged. "fucsia" and "rosegold" are known spellings.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/taxonomy.ts`, `src/lib/search/ranking.ts`

## 2026-11-17 · Free / PRO filter behind a setting
- **Why:** Product: Free / PRO filtering is not offered yet; "free" in a query showed only free templates and hid good PRO matches.
- **What:** SEARCH_PRICE_FILTER_ENABLED (default off). Off: "free"/"pro" in a query change nothing and the sidebar has no Free / PRO option. On: both work as filters.
- **Files:** `src/lib/search/features.ts`, `src/lib/search/search-templates.ts`, `src/components/search/filter-sidebar.tsx`, `src/app/search/page.tsx`, `.env.example`

## 2026-11-16 · Query reading fixes from tester feedback
- **Why:** v2 phase 1 feedback: "birthday reminder" showed horoscope cards, "birthday card" showed invitations, "cowgirl for 13 year olds" lost its occasion, a date and times in "birthday 47 november 21 5:00" polluted matching, aqiqa spellings missed.
- **What:** "reminder" means a save-the-date; "card" with a birthday means greeting cards first (not with "invitation"); an age with "year old"/"turning" and no event is a birthday; dates and times are removed before word matching; aqiqa/aqiqah spellings and "15 anos" are known.
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/parse-query.ts`, `src/lib/search/text.ts`

## 2026-11-16 · Adult and teen age ranges, joint cards, zodiac last
- **Why:** v2 phase 1 feedback: 70th-100th cards in adult searches, 20th-30th in teen searches, joint kids cards buried, zodiac cards in "my birthday".
- **What:** "adult" ranks ages 18-64 (or audience adults) first, "teen" 13-19; "joint"/"twins"/"triple" rank cards for two or more people first; zodiac cards go after equal matches unless asked.
- **Files:** `src/lib/search/taxonomy.ts`, `src/lib/search/parse-query.ts`, `src/lib/search/search-templates.ts`

## 2026-11-16 · Design ranks before the printed age
- **Why:** Tester rule: for "red 9th birthday" show red 9th cards, then red cards, then other 9th cards; a printed age is text the user can edit, the design is not.
- **What:** Themes, elements, clear styles, colors, photo, other occasions, audience and joint now form the design rung above milestone; broad styles (elegant, modern, typography...) rank after the age.
- **Files:** `src/lib/search/search-templates.ts`, `src/lib/search/ranking.ts`
