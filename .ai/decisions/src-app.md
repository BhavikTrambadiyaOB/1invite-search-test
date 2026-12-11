---
paths:
  - src/app/**
---

# Src App decisions

## 2026-12-11 · Search page shows how long the search took
- **Why:** User asked to see, in seconds, how much time a search query takes on the search page.
- **What:** Under the tag chips: "1,224 results (0.49 seconds)". The time is the server search (reading the query, ranking, facets), measured in timedSearch in src/app/search/page.tsx at request time; not shown when there are no results.
- **Files:** `src/app/search/page.tsx`
