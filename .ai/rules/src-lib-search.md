---
paths:
  - src/lib/search/**
  - scripts/**
---

# Src Lib Search

## Taxonomy and ranking live in one place
Take occasions, formats, themes, styles, colors and document types only from taxonomy.ts. Keep ranking weights and thresholds only in ranking.ts.

## Feature flags live in features.ts
Gate optional search features with helpers in src/lib/search/features.ts that read a SEARCH_*_ENABLED env variable, default off, and document it in .env.example. Apply the same helper to query reading, filters and sidebar facets.

## Sorting ladder order
Order results by sidebar picks, the asked subject (only when an age birthday lets in other birthday kinds), occasion tier, separate kinds last (Quinceañera, Debut under a plain birthday), the asked card type (not Invitation), asked themes and elements (tagged before word-only), element listed first, the rest of the design (colors, clear styles, photo, audience, joint, design-word gender), main color and shade (first tag counts most), typed free/pro, milestone (asked or implied; nearest, then equally far ages together, younger first), other details, niche (unasked Zodiac and holiday designs, unasked Save the Date / Announcement, and any non-Invitation card type when the query says invitation), then score. Keep RANK_ORDER as the one copy of this order. A printed age never outranks the design, no other detail stands in for an asked theme or element, and only a sidebar pick or a negated sure fact (negation.ts) hides cards; a typed free/pro only ranks.

## Check ranking changes with snapshots
Before and after a ranking or parsing change, run npm run search:snapshot -- <name> twice: with SEARCH_AI_ENABLED=false (rules readings), and with saved AI readings (SEARCH_AI_ENABLED=true, an invalid OPENAI_API_KEY, the old code put aside with git stash for the before run). Compare: target queries improve, unrelated queries keep their top 10, and no report query testers rated success loses a card for a reason other than the change. Never spend AI credit or call live search for this check.

## Empty results only for real answers
Return an empty page only when the query was understood or a filter was picked. A typed query that understood nothing and found nothing gets the browse list with fallback set, and callers log it as zero results.

## Rules readings the AI cannot override
In resolve-intent, keep the rules reading for audience, a kids birthday over a broad AI party reading (with the rules confidence), a sure rules occasion when the AI found none, an element or theme whose exact name the AI left as a keyword, a photo the AI left out, a second occasion next to the same main one, and on a birthday the gender the AI left out (its gender or adult person word is then not a keyword). Build every SQL parameter only where it is used.

## Tag chips come from the near results
Suggest chips from the cards that match everything asked when there are enough; otherwise from the first RANKING.suggestions.focusFallback results, never the whole occasion, and never from separate kinds (Quinceañera, Debut) of a plain birthday. A chip keeps at least minResults cards (minCountSmall for small searches) so tapping it never ends with no tags. Boy and Girl show as a pair or not at all (both need that many cards), never for wedding or anniversary searches, and read Men / Women from RANKING.suggestions.adultAge or an Adults / Seniors audience. Never offer back a card type or second occasion the query names, nor a design tag whose name is part of an asked occasion name (Sleepover for a sleepover party).

## Reviewed gender wins over enrichment
A gender reviewed and applied in template_gender_review overrides the tagger; enrichment saves must keep it.

## Failed-query report never changes search
Judge and label searches in failed-queries.ts / failed-query-checks.ts only; do not change search ranking, exact counts or template data to fix a report label.

## Negations are read before the query
Read "without / no / not / non…" only in negation.ts: it removes the negated words before the query is read and returns exclusions. A negated photo, PRO/free, RSVP line, theme, element or color hides cards; a negated joint card, printed age or style only ranks lower. Leave the words alone when the next one is an occasion, a card word or card wording ("no gifts"). Answer "prints RSVP" from template_search.prints_rsvp, never card_text.

## Vocabulary spellings reach the database by seeding
After adding phrases to OCCASIONS, THEMES, ASSETS or STYLES in taxonomy.ts, run npm run search:vocab-seed so vocab_alias (used for text matching and AI vocabulary) has them; a learned AI term gets extra spellings by a taxonomy.ts entry with the same id.

## Log report searches again after a search change
After a search, reading or template data change, run npm run search:report:log -- --version=N --phase=N --again for the current report run (AI key set to an invalid value, so cached readings are used and nothing is spent), so the Failed queries page judges today's search.

## Query audiences only rank
Read who a birthday is for as a QUERY_AUDIENCES audience (Toddlers, Teens, Adults, Seniors) that only ranks cards by printed age or audience tag, never hides them. Adult person words count only on a plain birthday with no asked age and not after little / baby / young; "old" or "senior" alone is never an audience.

## Kind words start only from their own words
A word that names a kind of thing ("effect", "activities") goes in KEYWORD_KINDS with when words and forms; only the when words start it, so a query naming one form ("glitter") keeps its own reading.

## Template data changes are a last resort
Fix results through query reading, vocabulary and ranking first; change template_search data only for a clear mis-tag the user agreed to, and write the old value in the decision entry.

## Tag chip order
Show chips by RANKING.suggestions.steps (occasion, age and who, theme, element, style, color, format): the first open step, then the step after it fills the row to RANKING.suggestions.max; after a tag of a step is chosen, that step's other chips first, then the next open step. Skip a step the query names, or one with fewer than minChipsPerStep chips. With no occasion named, show occasion groups only; a tapped group's events are followed by the next step.

## Design tag filters need every value
Theme, element, style, mood and color filters need every chosen value on a card (@>), and their facet counts include their own group (ALL_OF_GROUPS). Occasion, age, gender, card type, language and photo stay one-of (OR) and offer no more chips once one is chosen.

## Occasion group chips use the plain group name
Label occasion group chips and active group tags with the plain group name ("Birthday", "Wedding"), never "X Events". After a group is tapped, leave out its occasion with the same name from the event chips.

## Occasion counts include their kinds
Count a card for its occasions and their parents, once each, in the occasion facet, so a count equals what ticking that occasion keeps (filters take the whole family). Never offer the searched occasion as a chip of its own search.

## A ticked occasion searches like the typed word
With nothing typed and one chosen occasion (after leafOccasions drops chosen parents), read and rank the search as its label with that occasion, and offer its kinds as the occasion step. A chosen kind narrows its chosen parent instead of adding to it.

## "dark" is black only alone
Read "dark" as black only when no color word follows it (one other word between at most, never and/or/with): "dark theme" is black, "dark green" / "dark wood brown" are that color. Apply the same rule to the query (parse-query) and to card words (DARK_SHADE_PATTERN, DARK_ALONE_SQL_PATTERN in taxonomy.ts).

## Age birthdays share a theme with other birthday kinds
For an asked birthday that is one age (MILESTONE_BIRTHDAYS: First Birthday, Sweet 16) with an asked theme or element, let in cards of the parent's other kinds (Kids Birthday, plain Birthday; never separate kinds) that have the subject. The subject_first rung (before tier) puts every card with the subject first; those other kinds rank as tier 1, so the nearest printed age leads. Tag chips then come from the cards with the subject.

## Thin searches without an occasion are topped up
Without an occasion the asked details (or a keyword search's words) filter. With fewer than RANKING.thinResults strict matches, fill the page to about that many after them: the asked theme or element at any printed age, then the theme those cards usually share, then the designs nearest by embedding to the matching cards ("more like this", near_rank). Fill only when at least one real match passes minRelevance, so a search that finds nothing stays empty or shows the browse list. Exact counts and tag chips stay with the strict, then the subject, cards.

## Empty chip row falls back to the result list
When the focus cards give no tag chips and the search has results, compute chips from the whole result list. A search with results never shows an empty chip row.
