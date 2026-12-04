import { db } from '../db'
import { isAiEnabled } from './ai-config'
import { FILLER_WORDS, isConfidentParse, normalizeQuery, parseQuery } from './parse-query'
import { ADULT_PERSON_WORDS, ASSET_BY_ID, DESIGN_GENDER_WORDS, GENDER_BY_ID, THEME_BY_ID } from './taxonomy'
import { hasNonLatinLetters } from './text'
import type { SearchIntent } from './types'
import { getVocabulary, learnedTerms } from './vocabulary'

/**
 * Turns a query into an intent: the AI cache first, then the rule parser,
 * then AI for queries the rules could not understand (only when AI is enabled).
 */
export async function resolveIntent(query: string): Promise<SearchIntent> {
  const normalized = normalizeQuery(query)
  const rules = parseQuery(query, learnedTerms(await getVocabulary()))
  if (!normalized || isConfidentParse(rules) || !isAiEnabled()) return rules

  const cached = await db.query<{ intent: SearchIntent }>(
    'select intent from search_query_cache where normalized_query = $1',
    [normalized],
  )
  const hit = cached.rows[0]?.intent as Partial<SearchIntent> | undefined
  // Intents cached before moods, language and photo were added lack those fields.
  if (hit) {
    const intent = { ...hit, moods: hit.moods ?? [], alsoOccasions: hit.alsoOccasions ?? [], language: hit.language ?? null, hasPhoto: hit.hasPhoto ?? null } as SearchIntent
    return { ...withRuleReading(rules, { ...intent, ...kidsOccasion(rules, intent), assets: withRuleAssets(rules, intent), themes: withRuleThemes(rules, intent) }), audience: rules.audience, language: askedLanguage(query, rules, intent.language) }
  }

  try {
    // Loaded only when needed, so search without AI never imports the AI stack.
    const { aiParseQuery } = await import('./ai-parse-query')
    const read = await aiParseQuery(query, rules)
    const intent = { ...withRuleReading(rules, { ...read, ...kidsOccasion(rules, read), assets: withRuleAssets(rules, read), themes: withRuleThemes(rules, read) }), audience: rules.audience, language: askedLanguage(query, rules, read.language) }
    await db.query(
      `insert into search_query_cache (normalized_query, intent, source) values ($1, $2, 'ai')
       on conflict (normalized_query) do update set intent = excluded.intent, created_at = now()`,
      [normalized, JSON.stringify(intent)],
    )
    return intent
  } catch (error) {
    console.error('AI query parsing failed; using rules', error)
    return rules
  }
}

/**
 * "shawn the sheep, party, kids": the rules read a kids word with "party" or "birthday" as a kids birthday. The AI
 * may call it a themed party (or nothing), which lets Passover and Eid cards with a sheep in. A kids birthday
 * wins over those broad readings; a specific event the AI found ("baby shower") stays.
 */
const BROAD_PARTY_OCCASIONS = new Set(['themed_party', 'birthday'])
function kidsOccasion(rules: SearchIntent, ai: SearchIntent): Pick<SearchIntent, 'occasion' | 'occasionConfidence'> {
  if (rules.occasion === 'kids_birthday' && (!ai.occasion || BROAD_PARTY_OCCASIONS.has(ai.occasion))) {
    // As sure as the rules are: a sure kids birthday keeps other events out.
    return { occasion: 'kids_birthday', occasionConfidence: Math.max(rules.occasionConfidence, ai.occasionConfidence ?? 0) }
  }
  // "janmdin ke bina hindi mein": an occasion word the rules know for sure is kept when the AI found no occasion.
  if (!ai.occasion && rules.occasion && rules.occasionConfidence >= 1) return { occasion: rules.occasion, occasionConfidence: rules.occasionConfidence }
  return { occasion: ai.occasion, occasionConfidence: ai.occasionConfidence }
}

/**
 * An element the rules found by name is kept when the AI left that very name as a plain word ("jump place" →
 * trampoline), so the asked object ranks as the subject. A word that only contains a name stays with the AI:
 * "gift card" is a kind of card, not a gift.
 */
function withRuleAssets(rules: SearchIntent, ai: SearchIntent): string[] {
  const keywords = new Set((ai.keywords ?? []).map((k) => k.toLowerCase()))
  const named = rules.assets.filter((id) => ASSET_BY_ID.get(id)?.phrases.some((phrase) => keywords.has(phrase)))
  return [...new Set([...(ai.assets ?? []), ...named])]
}

/** The same for a theme: "7th birthday sanrio theme" keeps Hello Kitty when the AI left "sanrio" as a word. */
function withRuleThemes(rules: SearchIntent, ai: SearchIntent): string[] {
  const keywords = new Set((ai.keywords ?? []).map((k) => k.toLowerCase()))
  const named = rules.themes.filter((id) => THEME_BY_ID.get(id)?.phrases.some((phrase) => keywords.has(phrase)))
  return [...new Set([...(ai.themes ?? []), ...named])]
}

/**
 * Plain facts the rules read for sure are kept when the AI left them out: a photo ("4 pics of baby"), a second
 * occasion next to the same main one ("birthday thank you invitation": birthday cards that say thank you) and, on a
 * birthday, the gender ("birthday for men").
 */
function withRuleReading(rules: SearchIntent, ai: SearchIntent): SearchIntent {
  const also = rules.occasion && rules.occasion === ai.occasion
    ? rules.alsoOccasions.filter((o) => o !== ai.occasion && !(ai.alsoOccasions ?? []).includes(o))
    : []
  // "birthday for men, masculine": on a birthday the rules gender is kept when the AI left it out. On baby events the
  // AI may leave it out on purpose ("mom to be": the parent, not the baby).
  const gender = ai.gender ?? (ai.occasion === 'birthday' && rules.occasion === 'birthday' ? rules.gender : null)
  // The gender word itself ("men") is then understood, not a word the card must print.
  const genderWords = new Set([
    ...(gender ? GENDER_BY_ID.get(gender)?.phrases ?? [] : []),
    // "papa ke janmdin": the person word that made it an adult birthday is understood too.
    ...(rules.audience === 'adults' ? ADULT_PERSON_WORDS : []),
  ])
  const keywords = (ai.keywords ?? []).filter((k) =>
    (!genderWords.has(k.toLowerCase()) || DESIGN_GENDER_WORDS.has(k.toLowerCase())) && !FILLER_WORDS.includes(k.toLowerCase()))
  return { ...ai, gender, keywords, hasPhoto: ai.hasPhoto ?? rules.hasPhoto, alsoOccasions: [...(ai.alsoOccasions ?? []), ...also] }
}

/**
 * The AI often sets the language a query is written in ("invitación de hombre" → Spanish), which would show
 * Spanish-text cards first instead of designs for a man. Keep it only when the query names a language
 * ("en español", read by the rules) or is written in another script ("عيد اضحى بالعربية").
 */
function askedLanguage(query: string, rules: SearchIntent, ai: string | null): string | null {
  if (rules.language) return rules.language
  return ai && hasNonLatinLetters(query) ? ai : null
}
