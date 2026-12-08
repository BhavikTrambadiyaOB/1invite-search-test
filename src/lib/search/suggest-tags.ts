import { db } from '../db'
import { catalogExclusion } from './catalog-exclusion'
import { RANKING } from './ranking'
import { singularPhrase } from './singular'
import { MILESTONE_BIRTHDAYS, OCCASION_AGES } from './taxonomy'
import { normalizeText, ordinal } from './text'
import type { FacetValue, SearchFilters, SearchIntent, SearchResponse, SuggestedTag, TagGroup } from './types'
import { occasionAncestorsFrom, occasionFamilyFrom, type Vocabulary } from './vocabulary'

/** How many templates in the whole catalog have each value, keyed "group:value". */
type CatalogCounts = { total: number; counts: Map<string, number> }

let catalog: { value: Promise<CatalogCounts>; at: number } | null = null
const CATALOG_TTL_MS = 10 * 60 * 1000

/** Catalog-wide counts (hidden catalogs left out), so a chip can say how special a value is for this search. Cached for 10 minutes. */
function catalogCounts(): Promise<CatalogCounts> {
  if (catalog && performance.now() - catalog.at < CATALOG_TTL_MS) return catalog.value
  const value = db
    .query<{ k: string; c: number }>(
      `with visible as (select * from template_search t where ${catalogExclusion('t')})
       select 'occasions:' || o k, count(*)::int c from visible, unnest(array_remove(array[occasion] || extra_occasions, null)) o group by o
       union all select 'themes:' || v, count(*)::int from visible, unnest(themes) v group by v
       union all select 'assets:' || v, count(*)::int from visible, unnest(assets) v group by v
       union all select 'styles:' || v, count(*)::int from visible, unnest(styles) v group by v
       union all select 'colors:' || v, count(*)::int from visible, unnest(colors) v group by v
       union all select 'moods:' || v, count(*)::int from visible, unnest(moods) v group by v
       union all select 'languages:' || v, count(*)::int from visible, unnest(languages) v group by v
       union all select 'genders:' || coalesce(gender, 'neutral'), count(*)::int from visible group by gender
       union all select 'milestones:' || milestone, count(*)::int from visible where milestone is not null group by milestone
       union all select 'photo:with', count(*)::int from visible where has_photo
       union all select 'total', count(*)::int from visible`,
    )
    .then(({ rows }) => {
      const counts = new Map(rows.map((r) => [r.k, r.c]))
      return { total: counts.get('total') ?? 1, counts }
    })
    .catch((error) => {
      catalog = null
      throw error
    })
  catalog = { value, at: performance.now() }
  return value
}

type Candidate = SuggestedTag & { score: number }

/** Kinds whose chosen values must all be on a card (search-templates ALL_OF_GROUPS): more of them still narrow. */
const ALL_OF = new Set<TagGroup>(['themes', 'assets', 'styles', 'moods', 'colors'])

/**
 * Picks the chips that narrow the current results best. A good chip:
 * - keeps a useful share of the results (not 2 of 900, not 880 of 900),
 * - is more common here than in the whole catalog ("Dinosaurs" for a kids birthday, not "Greenery"),
 * - is not something the query or a filter already asks for.
 * Chips guide one step at a time (RANKING.suggestions.steps): occasion, age and boy/girl, theme, element, style,
 * color, then card type / photo / language. Only the first open step is shown; a kind the query or a filter
 * already names is skipped ("1st birthday safari" starts at Boy / Girl, then elements).
 */
export async function suggestTags({
  facets,
  total,
  results,
  intent,
  filters,
  appliedOccasion,
  vocab,
  browsing,
}: {
  facets: SearchResponse['facets']
  total: number
  /** All results (not only the best ones), for the asked card type and second occasion chips. */
  results?: { facets: SearchResponse['facets']; total: number }
  intent: SearchIntent
  filters: SearchFilters
  appliedOccasion: string | null
  vocab: Vocabulary
  /** No query and no filters: only occasions make sense as a first step. */
  browsing: boolean
}): Promise<SuggestedTag[]> {
  const cfg = RANKING.suggestions
  if (total < cfg.minResults) return []
  const { total: catalogTotal, counts } = await catalogCounts()

  // Already asked for, by the query or a filter: offering it again would change nothing.
  const taken = new Set<string>([
    ...(intent.occasion ? [`occasions:${intent.occasion}`] : []),
    ...intent.alsoOccasions.map((o) => `occasions:${o}`),
    ...(intent.milestone ? [`milestones:${intent.milestone}`] : []),
    ...(intent.gender ? ['genders:girl', 'genders:boy'] : []),
    ...intent.themes.map((t) => `themes:${t}`),
    ...intent.assets.map((a) => `assets:${a}`),
    ...intent.styles.map((s) => `styles:${s}`),
    ...intent.colors.map((c) => `colors:${c}`),
    ...intent.moods.map((m) => `moods:${m}`),
    ...(intent.language ? [`languages:${intent.language}`] : []),
    ...(intent.hasPhoto || filters.photo ? ['photo:with'] : []),
    ...(filters.occasions ?? []).map((o) => `occasions:${o}`),
    ...(filters.milestones ?? []).map((m) => `milestones:${m}`),
    ...(filters.genders?.length ? ['genders:girl', 'genders:boy'] : []),
    ...(filters.themes ?? []).map((v) => `themes:${v}`),
    ...(filters.assets ?? []).map((v) => `assets:${v}`),
    ...(filters.styles ?? []).map((v) => `styles:${v}`),
    ...(filters.colors ?? []).map((v) => `colors:${v}`),
    ...(filters.moods ?? []).map((v) => `moods:${v}`),
    ...(filters.languages ?? []).map((v) => `languages:${v}`),
  ])
  const skip = new Set<string>(cfg.skip.map((s) => s.replace(/^asset:/, 'assets:').replace(/^style:/, 'styles:')))
  // The occasion the results are about (and its parents) is not a chip; its kinds are ("Kids Birthday").
  const mainOccasions = new Set<string>(
    [appliedOccasion, intent.occasion, ...(filters.occasions ?? [])].filter((o): o is string => !!o),
  )
  // A wedding anniversary already is an anniversary, and a kids birthday a birthday: parents add nothing.
  for (const o of [...mainOccasions]) for (const a of occasionAncestorsFrom(vocab, o)) taken.add(`occasions:${a}`)
  // An age in the query rules out other ages and occasions for another age ("5th birthday": no 25th, no Quinceañera).
  const askedAge = intent.milestone ?? (filters.milestones?.length === 1 ? filters.milestones[0] : null)
  const subOccasions = new Set<string>(
    [...mainOccasions].flatMap((o) => occasionFamilyFrom(vocab, o)).filter((o) => !mainOccasions.has(o)),
  )
  // A ticked occasion with kinds (Birthday) still offers them, as typing it does; a kind narrows its parent.
  const ticked = filters.occasions ?? []
  const tickedLeaves = ticked.filter((o) => !ticked.some((other) => other !== o && occasionAncestorsFrom(vocab, other).includes(o)))
  const tickedKinds = new Set(
    tickedLeaves.flatMap((o) => occasionFamilyFrom(vocab, o)).filter((o) => !mainOccasions.has(o)),
  )

  // Occasion, age, boy/girl, photo, card type and language values are OR-ed, so a second one would widen the
  // results: once one is chosen, that kind offers no more chips. Design tags (theme, element, style, mood, color)
  // need every chosen value, so more of them still narrow ("Princess", then "Unicorn").
  const chosenIn: Record<TagGroup, number> = {
    groups: filters.groups?.length ?? 0,
    occasions: filters.occasions?.length ?? 0,
    milestones: filters.milestones?.length ?? 0,
    genders: filters.genders?.length ?? 0,
    themes: filters.themes?.length ?? 0,
    assets: filters.assets?.length ?? 0,
    styles: filters.styles?.length ?? 0,
    colors: filters.colors?.length ?? 0,
    moods: filters.moods?.length ?? 0,
    languages: filters.languages?.length ?? 0,
    photo: filters.photo ? 1 : 0,
    docTypes: filters.docTypes?.length ?? 0,
  }

  // Few results ("teen birthday coraline", "birthday voucher"): a chip of 3 cards is still a real choice.
  const minCount = total <= cfg.focusFallback ? cfg.minCountSmall : cfg.minCount
  // A 35th or "adult" birthday is for men and women, not boys and girls (same tags, other words).
  const adult = (askedAge ?? 0) >= cfg.adultAge || intent.audience === 'adults' || intent.audience === 'seniors'
  const genderLabel = (v: FacetValue) => (adult ? (v.id === 'girl' ? 'Women' : 'Men') : v.label)
  // A kind the query already names is answered: other values of it are not the next step ("safari": no Woodland).
  const asked = new Set<TagGroup>([
    ...(intent.themes.length ? ['themes' as const] : []),
    ...(intent.assets.length ? ['assets' as const] : []),
    ...(intent.styles.length ? ['styles' as const] : []),
    ...(intent.moods.length ? ['moods' as const] : []),
    ...(intent.colors.length ? ['colors' as const] : []),
    ...(intent.language ? ['languages' as const] : []),
    ...(intent.hasPhoto || intent.exclude?.photo ? ['photo' as const] : []),
    ...(intent.docType ? ['docTypes' as const] : []),
    // A couple's card (wedding, anniversary) has no boy / girl choice.
    ...([...mainOccasions].some((o) => (cfg.noGenderGroups as readonly string[]).includes(vocab.byKind.occasion.get(o)?.occasionGroup ?? ''))
      ? ['genders' as const]
      : []),
  ])
  const candidates: Candidate[] = []
  const maxFit = Math.max(0, ...facets.occasion.map((o) => o.fit ?? 0))
  const consider = (
    group: TagGroup,
    values: FacetValue[],
    label: (v: FacetValue) => string = (v) => v.label,
    of = total,
    into = candidates,
  ) => {
    const kindsLeft = group === 'occasions' && tickedKinds.size > 0
    if ((chosenIn[group] > 0 && !ALL_OF.has(group) && !kindsLeft) || asked.has(group)) return
    const { weight } = cfg.groups[group]
    for (const v of values) {
      const key = `${group}:${v.id}`
      if (taken.has(key) || skip.has(key)) continue
      const share = v.count / of
      if (v.count < minCount || share < cfg.minShare || share > cfg.maxShare) continue
      const catalogShare = Math.max(counts.get(key) ?? v.count, 1) / catalogTotal
      const lift = Math.min(share / catalogShare, cfg.maxLift)
      // Bigger groups are more useful, but a chip that keeps nearly everything narrows nothing.
      const balance = Math.sqrt(share) * (1 - share)
      // A kind of the searched occasion ("First Birthday" under Birthday) is the most natural next step.
      const familyBoost = group === 'occasions' && subOccasions.has(v.id) ? 1.5 : 1
      // An occasion whose cards fit the search words better is the likelier next step (half the weight).
      const fitBoost = v.fit !== undefined && maxFit > 0 ? 0.5 + (0.5 * v.fit) / maxFit : 1
      into.push({
        group, value: v.id, label: label(v), count: v.count,
        score: balance * Math.sqrt(lift) * weight * familyBoost * fitBoost,
      })
    }
  }

  consider(
    'occasions',
    facets.occasion.filter(
      (o) =>
        !mainOccasions.has(o.id) &&
        (ticked.length === 0 || tickedKinds.has(o.id)) &&
        !(askedAge && OCCASION_AGES[o.id] && OCCASION_AGES[o.id] !== askedAge),
    ),
  )
  if (browsing) return pick(candidates, cfg.max)
  if (!askedAge) consider('milestones', facets.milestones, (v) => ordinal(Number(v.id)))
  const genders = facets.gender.filter((g) => g.id === 'girl' || g.id === 'boy')
  consider('genders', genders, genderLabel)
  consider('themes', facets.themes)
  consider('assets', facets.assets)
  consider('photo', facets.photo.filter((p) => p.id === 'with'))
  consider('languages', facets.languages.filter((l) => l.id !== 'english'))
  consider('moods', facets.moods)
  consider('styles', facets.styles)
  consider('colors', facets.colors)
  // Card types are counted over all results (the focus rows do not have them). Invitation is nearly every card.
  if (results) consider('docTypes', results.facets.docType.filter((d) => d.id !== 'invitation'), undefined, results.total)

  // A ticked occasion answers the occasion step like a typed one: its kinds, if any, are the open step.
  const chosenGroups = new Set((Object.keys(chosenIn) as TagGroup[]).filter((g) => chosenIn[g] > 0 && g !== 'occasions'))
  return withAskedChips(
    pick(candidates, cfg.max, (chips) => pairGenders(chips, genders, genderLabel, cfg.max), chosenGroups),
    askedChips(intent, filters, results),
    cfg.max,
  )
}

/**
 * "birthday reminder" (Save the Date), "birthday thank you invitation" (Thank You): a card type or second occasion
 * the query names only ranks its cards first. Its chip keeps only those cards, so it is offered first, whatever
 * its share, when a few cards have it and it narrows the results.
 */
function askedChips(intent: SearchIntent, filters: SearchFilters, results?: { facets: SearchResponse['facets']; total: number }): SuggestedTag[] {
  if (!results) return []
  const min = RANKING.suggestions.minCountInGroup
  const narrows = (v: FacetValue | undefined): v is FacetValue => !!v && v.count >= min && v.count < results.total
  const out: SuggestedTag[] = []
  // Invitation is what nearly every card is: as a chip it says nothing.
  const docType = intent.docType && intent.docType !== 'invitation' && !filters.docTypes?.length
    ? results.facets.docType.find((d) => d.id === intent.docType)
    : undefined
  if (narrows(docType)) out.push({ group: 'docTypes', value: docType.id, label: docType.label, count: docType.count })
  if (!filters.occasions?.length) {
    for (const id of intent.alsoOccasions) {
      const v = results.facets.occasion.find((o) => o.id === id)
      if (narrows(v)) out.push({ group: 'occasions', value: v.id, label: v.label, count: v.count })
    }
  }
  return out
}

/** The asked chips first; the last other chips make room for them. */
function withAskedChips(chosen: SuggestedTag[], asked: SuggestedTag[], max: number): SuggestedTag[] {
  if (asked.length === 0) return chosen
  const out = [...asked, ...chosen.filter((t) => !asked.some((a) => a.group === t.group && a.value === t.value))]
  // Boy and Girl stay a pair: drop other chips from the end.
  while (out.length > max) out.splice(out.findLastIndex((t) => t.group !== 'genders'), 1)
  return out
}

/**
 * Boy and Girl come as a pair or not at all: "Girl" alone reads as if there were no boy cards. The partner is
 * added (in place of the last chip when the row is full) when it has a few cards (minCountInGroup).
 */
function pairGenders(chosen: SuggestedTag[], genders: FacetValue[], label: (v: FacetValue) => string, max: number): SuggestedTag[] {
  const shown = chosen.filter((t) => t.group === 'genders')
  if (shown.length !== 1) return chosen
  const partner = genders.find((g) => g.id !== shown[0].value && g.count >= RANKING.suggestions.minCountInGroup)
  if (!partner) return chosen.filter((t) => t.group !== 'genders')
  const tag: SuggestedTag = { group: 'genders', value: partner.id, label: label(partner), count: partner.count }
  const at = chosen.indexOf(shown[0]) + 1
  const out = [...chosen.slice(0, at), tag, ...chosen.slice(at)]
  if (out.length <= max) return out
  // Drop the last chip that is not one of the pair.
  const last = out.findLastIndex((t) => t.group !== 'genders')
  return out.filter((_, i) => i !== last)
}

/**
 * Chips two steps at a time (RANKING.suggestions.steps). With no tag chosen yet beyond the occasion, the first step
 * with at least minChipsPerStep chips, then the step after it fills the row. Once a tag of a step is chosen
 * ("Princess"), that step's other chips come first (more themes) and the next step's chips follow (elements), so
 * the person can add more or move on. Kinds
 * in the order the step lists them, best score first. One chip per meaning: "Bear" next to "Teddy Bear", or
 * "Floral Border" next to "Floral & Botanical", says the same thing twice. Occasions and ages are always distinct.
 */
function pick(
  candidates: Candidate[],
  max: number,
  finish: (chips: SuggestedTag[]) => SuggestedTag[] = (c) => c,
  chosenGroups: Set<TagGroup> = new Set(),
): SuggestedTag[] {
  const cfg = RANKING.suggestions
  const steps = cfg.steps as readonly (readonly TagGroup[])[]
  const wordsOf = (label: string) =>
    normalizeText(label)
      .split(' ')
      .filter((w) => w.length >= 4)
      .map((w) => singularPhrase(w))
  const chipsOf = (groups: readonly TagGroup[]): SuggestedTag[] => {
    const queue = candidates
      .filter((c) => groups.includes(c.group))
      .sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || b.score - a.score)
    const seenWords = new Set<string>()
    const chosenOccasions = new Set<string>()
    const chosen: SuggestedTag[] = []
    for (const c of queue) {
      if (chosen.length >= max) break
      // "1st" adds nothing next to "First Birthday".
      if (c.group === 'milestones' && chosenOccasions.has(MILESTONE_BIRTHDAYS[Number(c.value)] ?? '')) continue
      // "Save the Date" as a card type and as an occasion.
      if (chosen.some((t) => t.label.toLowerCase() === c.label.toLowerCase())) continue
      if (c.group !== 'occasions' && c.group !== 'milestones') {
        const words = wordsOf(c.label)
        if (words.some((w) => seenWords.has(w))) continue
        for (const w of words) seenWords.add(w)
      }
      if (c.group === 'occasions') chosenOccasions.add(c.value)
      chosen.push({ group: c.group, value: c.value, label: c.label, count: c.count })
    }
    return finish(chosen)
  }
  const rows = steps.map(chipsOf)
  // The latest step with a chosen tag that still has chips is the one in progress.
  const current = steps.findLastIndex((groups, i) => groups.some((g) => chosenGroups.has(g)) && rows[i].length > 0)
  const next = rows.findIndex((row, i) => i > current && row.length >= cfg.minChipsPerStep)
  const combine = (first: SuggestedTag[], then: SuggestedTag[]) => {
    // The first step first; the step after it fills the rest of the row, so a short step ("birthday": First Birthday,
    // Kids Birthday, Sweet 16) is followed by the next choices (Girl, Boy, ages) instead of leaving the row nearly empty.
    const half = Math.ceil(max / 2)
    const lead = first.slice(0, Math.max(half, max - then.length))
    return [...lead, ...then.filter((t) => !lead.some((m) => m.label === t.label))].slice(0, max)
  }
  if (current < 0) {
    if (next < 0) return []
    const after = rows.findIndex((row, i) => i > next && row.length >= cfg.minChipsPerStep)
    return after < 0 ? rows[next] : combine(rows[next], rows[after])
  }
  if (next < 0) return rows[current]
  // More of the step in progress first, then the next step.
  return combine(rows[current], rows[next])
}
