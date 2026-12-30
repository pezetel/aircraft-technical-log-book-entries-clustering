import { unifySynonyms } from './synonyms'

// Simple Porter Stemmer implementation
function porterStemmer(word: string): string {
  // Step 1a
  word = word.replace(/sses$/i, 'ss')
  word = word.replace(/ies$/i, 'i')
  word = word.replace(/ss$/i, 'ss')
  word = word.replace(/s$/i, '')

  // Step 1b
  if (/[aeiouy].*ed$/i.test(word)) {
    word = word.replace(/ed$/i, '')
  }
  if (/[aeiouy].*ing$/i.test(word)) {
    word = word.replace(/ing$/i, '')
  }

  // Step 1c
  if (/[^aeiouy]y$/i.test(word)) {
    word = word.replace(/y$/i, 'i')
  }

  // Step 2
  word = word.replace(/ational$/i, 'ate')
  word = word.replace(/tional$/i, 'tion')
  word = word.replace(/enci$/i, 'ence')
  word = word.replace(/anci$/i, 'ance')
  word = word.replace(/izer$/i, 'ize')
  word = word.replace(/alli$/i, 'al')
  word = word.replace(/entli$/i, 'ent')
  word = word.replace(/eli$/i, 'e')
  word = word.replace(/ousli$/i, 'ous')
  word = word.replace(/ization$/i, 'ize')
  word = word.replace(/ation$/i, 'ate')
  word = word.replace(/ator$/i, 'ate')
  word = word.replace(/alism$/i, 'al')
  word = word.replace(/iveness$/i, 'ive')
  word = word.replace(/fulness$/i, 'ful')
  word = word.replace(/ousness$/i, 'ous')
  word = word.replace(/aliti$/i, 'al')
  word = word.replace(/iviti$/i, 'ive')
  word = word.replace(/biliti$/i, 'ble')

  // Step 3
  word = word.replace(/icate$/i, 'ic')
  word = word.replace(/ative$/i, '')
  word = word.replace(/alize$/i, 'al')
  word = word.replace(/iciti$/i, 'ic')
  word = word.replace(/ical$/i, 'ic')
  word = word.replace(/ful$/i, '')
  word = word.replace(/ness$/i, '')

  // Step 4
  word = word.replace(/al$/i, '')
  word = word.replace(/ance$/i, '')
  word = word.replace(/ence$/i, '')
  word = word.replace(/er$/i, '')
  word = word.replace(/ic$/i, '')
  word = word.replace(/able$/i, '')
  word = word.replace(/ible$/i, '')
  word = word.replace(/ant$/i, '')
  word = word.replace(/ement$/i, '')
  word = word.replace(/ment$/i, '')
  word = word.replace(/ent$/i, '')
  word = word.replace(/ism$/i, '')
  word = word.replace(/ate$/i, '')
  word = word.replace(/iti$/i, '')
  word = word.replace(/ous$/i, '')
  word = word.replace(/ive$/i, '')
  word = word.replace(/ize$/i, '')

  return word
}

// Simple stopwords list
const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
  'has', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'that', 'the',
  'to', 'was', 'will', 'with', 'been', 'have', 'had', 'were', 'this',
  'or', 'but', 'not', 'all', 'can', 'her', 'she', 'him', 'his', 'they',
  'them', 'their', 'what', 'which', 'who', 'when', 'where', 'why', 'how',
])

// Domain stopwords applied AFTER stemming (Porter output forms).
//
// Aircraft maintenance write-ups are dominated by administrative / procedural
// boilerplate that recurs across unrelated defects in the same ATA chapter:
// manual & document references (AMM/IAW/ACC/MEL/HIL/NEF/CAT/CMM/FIM/MM),
// the action taken (replaced/adjusted/performed/installed/removed/tested/
// checked/rectified/accomplished/carried out), and the disposition wording
// (item transferred to hold, released to service, found normal, ops satis,
// no time, etc.). None of these distinguish *which* defect a record describes,
// yet their high document frequency dilutes the cosine similarity between two
// write-ups of the SAME component fault. Stopping them lets the distinctive
// component noun ("boiler", "latch", "lanyard", "lamp") dominate the vector,
// so genuine repeats rise above the coherence radius without loosening it.
//
// Deliberately PRESERVED (carry defect identity):
//   - component nouns (boiler, latch, oven, door, spring, lamp, ...)
//   - fault / state words (leak, crack, inop, broken, torn, worn, loose,
//     miss/missing, damage, fault, fail, stuck, jam, noise, smoke)
//   - numeric station/position codes (already dropped by the number filter).
// NOTE: clearly directional location words (fwd/aft/left/right/...) ARE
// stopped below (see the location block); a prior broad *synonym* set hurt
// precision, but stopping them as plain non-discriminative tokens helps.
//
// Stems are listed because the Porter stemmer maps inflections
// inconsistently (replace->replace, replaced->replac; remove->remove,
// removed->remov), so filtering on the stemmed surface is the reliable way to
// catch every inflection.
const STEM_STOPWORDS = new Set([
  // manual / document / reference codes
  'amm', 'iaw', 'acc', 'rev', 'mel', 'hil', 'nef', 'cat', 'cmm', 'fim',
  'mm', 'ref', 'doc', 'ipc', 'srm', 'tsm', 'wo', 'workord',
  // disposition / location-of-paperwork (not aircraft location)
  'item', 'time', 'hold', 'transfer', 'xferr', 'xfer', 'xf', 'xfrd', 'xferd',
  'releas', 'release', 'service', 'serv', 'action', 'maint', 'mainten',
  'aircraft', 'task', 'procedure', 'record', 'reg',
  // the action that was taken (not the defect)
  'replac', 'replace', 'adjust', 'perform', 'install', 'remov', 'remove',
  'check', 'test', 'rel', 'relat', 'rectifi', 'carri', 'accomplish',
  'complete', 'complet', 'observe', 'observ', 'reinstal', 'reinstall',
  'troublesho', 'troubleshoot', 'inspect', 'clean', 'tighten', 'retighten',
  'reset', 'verifi', 'verify', 'confirm', 'requir', 'require', 'request',
  // result / state-of-paperwork wording (generic OK / normal, not a defect)
  'norm', 'normal', 'op', 'oper', 'sati', 'satisfactori', 'satisfactory',
  'satisfact', 'ok', 'okay', 'good', 'result', 'pend', 'await',
  'taken', 'due', 'dur', 'per', 'note',
  // generic filler that survives the basic stopword list
  'one', 'two', 'ea', 'pcs', 'pc', 'new', 'old', 'shall', 'need',
  'found', 'fix', 'fixt', 'bite', 'list', 'transferr', 'transferre', 'rectif',
  'airworthi', 'review', 'staff', 'find', 'arc', 'trace', 'finding',
  'inop', 'inoperative', 'inoperativ', 'unservic', 'unserviceable', 'unservicabl', 'usbl',
  'main', 'area',
  // pure aircraft-location / orientation tokens. These recur across unrelated
  // defects in the same ATA chapter (every chapter has fwd/aft and left/right
  // examples) and dilute the distinctive component word. Stopping the clearly
  // directional ones lets "boiler"/"mirror"/"latch" dominate so two write-ups
  // of the same fault at notionally different stations still cluster. Excluded
  // on purpose: 'low'/'upp' (overlap "low pressure"/"upper" descriptors),
  // 'port'/'starboard' (port can be a connector/opening). Numeric station
  // codes are already dropped by the pure-number filter in tokenize().
  'fwd', 'aft', 'forward', 'left', 'right', 'lh', 'rh', 'mid', 'middle',
  'front', 'rear', 'inboard', 'outboard', 'inbd', 'outbd',
  // operational circumstance / housekeeping wording — describes WHY/HOW the job
  // was done (towing, reparking, who did it), not the defect itself. Recurs as
  // filler and fragments otherwise-identical defects.
  'tow', 'repark', 'park', 'stow', 'fitt', 'fit', 'saat', 'saa', 'team',
  'tech', 'technic', 'technical', 'deck', 'prior', 'next', 'before', 'befor',
  'pleas', 'please', 'pl', 'pls', 'pse', 'plz', 'plse', 'flight', 'flt',
])

// Revision / manual-reference number codes like "r87", "r26", "rev87",
// "amm253141", page/figure refs — pure noise, never discriminative.
const REF_CODE_RE = /^(r\d+|rev\d+|fig\d+|p\d+|st\d+|amm\d+|cat\d+|cmm\d+)$/

function isDomainStopword(stem: string): boolean {
  if (STEM_STOPWORDS.has(stem)) return true
  if (REF_CODE_RE.test(stem)) return true
  return false
}

// Drop passenger seat numbers and piece counts. WHERE a defect was written up
// ("28B RECLINE U/S") says nothing about WHAT failed, but a seat number is rare
// inside a chapter, so TF-IDF treats it as the most distinctive word in the
// record: every unrelated defect at 21B is pulled together, while the same
// recline fault at 28B and 31D is kept apart.
//
// Deliberately narrow, because the seat letters A-F also spell real equipment:
//   - digits and letters must be written together (28B, 12ABC). Spaced or
//     punctuated forms (28 B, 28-B) need no rule: tokenize() already drops pure
//     numbers and single letters.
//   - row 1-39 only, so station codes (500E) and panel numbers (193D) survive.
//   - letters must be in ascending order, as in a real seat block. That keeps
//     EEC, FCC, FED... intact; ADF is ascending by coincidence, so it is named.
//   - a bare ABC / DEF is the block half of a spaced form ("18 DEF").
// Door/lavatory positions (1L, 3R) are not seats and are left alone.
function stripSeatNumbers(t: string): string {
  return t
    .replace(/\b0?(\d{1,2})([a-f]{1,6})\b/g, (match, row, letters) => {
      const n = Number(row)
      const ascending = [...letters].every((c, i) => i === 0 || c > letters[i - 1])
      return n >= 1 && n <= 39 && ascending && letters !== 'adf' ? ' ' : match
    })
    .replace(/\b(abc|def|abcdef)\b/g, ' ')
    .replace(/\b\d+(ea|each|eaches|pc|pcs)\b/g, ' ')
}

// "It does not work" is written many ways. INOP and U/S already vanish as domain
// stopwords, but NOT WORKING left "work", UNSERVICEABLE left "unservic" and DOES
// NOT ILLUMINATE left "illumin", so the same defect split by phrasing alone.
// Removing the whole phrase puts every wording on the same footing: the record
// is then identified by the component. Only negated forms are touched, so
// "light illuminated in flight" keeps its meaning.
const NEGATION =
  "(?:(?:(?:is|are|was|were|does|do|did|has|have|can|could)\\s*)?(?:not|n'?t)|(?:doesn|don|isn|aren|didn|can|won)['\u2019`]?t|can ?not)"
const NOT_WORKING = new RegExp(
  `\\b${NEGATION}\\s+(?:be\\s+|been\\s+)?(?:properly\\s+)?` +
    '(?:work(?:ing|s|ed)?|operat(?:e|es|ing|ive|ional)|function(?:al|ing|s)?|serviceable|available)' +
    '(?:\\s+(?:properly|normally|correctly))?\\b',
  'g'
)
const NOT_LIT = new RegExp(`\\b${NEGATION}\\s+(?:illuminat\\w*|illumunat\\w*|come on|turn on|light up)\\b`, 'g')
const UNUSABLE = /\b(?:un-?serviceable|inoperative|inoperable|inop|u\s?\/\s?s|out of (?:service|order))\b/g

function unifyNotWorking(t: string): string {
  return t
    .replace(NOT_WORKING, ' ')
    .replace(NOT_LIT, ' ')
    .replace(UNUSABLE, ' ')
    .replace(/\blt\b/g, ' light ')
    .replace(/\bmech\b/g, ' mechanism ')
}

// Action Text only: phrases that say the job was postponed or the aircraft was
// dispatched. They describe the paperwork, not the defect, yet two identical
// write-ups were kept apart because one was "DEFERRED BY FLIGHT CREW" and the
// other "TRANSFERRED TO HIL". The text shown and exported is not changed.
const DEFERRAL = new RegExp(
  '\\b(?:' +
    [
      'not?\\s+(?:enough\\s+)?time\\s+(?:for|to)\\s+[\\w\\/ ]*?(?:t\\s?\\/?\\s?s|troubleshoot\\w*|(?:corrective\\s+)?action|maint\\w*|repair|replace\\w*|fix)\\b',
      'deferr?ed\\s+by\\s+\\w+\\s+crew',
      '(?:items?\\s+)?(?:has been |is )?(?:x\\s?-?f\\w*|transf\\w*|recorded|deferr?ed|open\\w*)\\s+(?:to\\s+)?(?:the\\s+)?hil\\b',
      '(?:a\\s?\\/?\\s?c|aircraft)\\s+(?:has been |is )?(?:released?|dispatch\\w*)(?:\\s+to\\s+service)?',
      'maint(?:enance)?\\.?\\s*(?:action|procedure|proc)s?\\s+(?:has been |is )?perf\\w*',
      'cat\\s*[:.]?\\s*["\u201d\u201c\']?\\s*(?:[abcd]|nef)\\b',
    ].join('|') +
    ')',
  'g'
)
// What is left of those phrases when they are cut short or run together.
const DEFERRAL_LEFTOVERS =
  /\b(?:hil(?:acc|iaw|no)?\d*|deferr?ed|by\s+(?:flight|cabin|cockpit)\s+crew|x\s?-?f[a-z]*r?e?d|transf(?:er)?r?ed|cat\s?[abcd]|no\s*timefor|corrective action)\b/g

export function stripDeferralPhrases(actionText: string): string {
  return actionText.toLowerCase().replace(/\s+/g, ' ').replace(DEFERRAL, ' ').replace(DEFERRAL_LEFTOVERS, ' ')
}

// Tokenize text
// Canonicalize common aviation abbreviations BEFORE punctuation/length filters,
// so short/slashed component identifiers survive and unify their spellings
// (L/G, LG, "landing gear" -> one token; "down lock" -> "downlock").
function canonicalizeAbbrev(text: string): string {
  let t = unifyNotWorking(stripSeatNumbers(text.toLowerCase()))

  // (a) Common spelling mistakes seen in the data — fixed so misspelled
  // records match their correctly-spelled repeats.
  t = t
    .replace(/\b(iluminated|illumunated)\b/g, 'illuminated')
    .replace(/\bestinguished\b/g, 'extinguished')
    .replace(/\bestinguish\b/g, 'extinguish')
    .replace(/\bextingushed\b/g, 'extinguished')
    .replace(/\b(intermitent|intermettent)(ly)?\b/g, 'intermittent')
    .replace(/\bcomparment\b/g, 'compartment')
    .replace(/\b(cocpit|cokpit|cookpit)\b/g, 'cockpit')
    .replace(/\b(galey|gallet)\b/g, 'galley')
    .replace(/\b(lavaratory|lavotory)\b/g, 'lavatory')
    .replace(/\bwinshield\b/g, 'windshield')
    .replace(/\bstablizer\b/g, 'stabilizer')
    .replace(/\b(presure|presssure|ressure)\b/g, 'pressure')
    .replace(/\b(postion|positon)\b/g, 'position')
    .replace(/\b(swich|swicth|swith)\b/g, 'switch')
    .replace(/\bblokage\b/g, 'blockage')
    .replace(/\b(looose|loosed)\b/g, 'loose')
    .replace(/\b(missng|mising)\b/g, 'missing')

  // (b) ATA-23 datalink-communication family. Crews use CPDLC, ACARS and
  // DATALINK interchangeably for "the datalink comm system is not working", so
  // by acronym they never share a token and the family fragments (only ~24% of
  // ATA 23-27 was grouped). Unifying them to one "datalink" token lets records
  // cluster by their actual fault wording. These acronyms occur only in ATA 23,
  // so this does not affect any other chapter. (Distinct ACARS symptoms such as
  // "flight times incorrect" / "message chimes" keep their extra words and are
  // not swallowed.)
  t = t
    .replace(/\b(cpdlc|cpdls|cpldc|cpdl)\b/g, ' datalink ')
    .replace(/\bacars?\b/g, ' datalink ')
    .replace(/\b(data\s*link|data\s*ink)\b/g, ' datalink ')

  // (c) ATA-22 autothrottle spelling family. "AUTOTHROTTLE" stems to one
  // token but "AUTO THROTTLE" (space) tokenizes as two ("auto" + "throttle"),
  // so the same defect fragments by spacing alone. Unify the unambiguous
  // spellings to one token. Deliberately NOT touching bare "A/T": file-wide
  // it also means unrelated things (e.g. an antiskid "A/T SWITCH PACK" in
  // ATA 76-11), so folding it in here would mislabel that record.
  t = t
    .replace(/\bautothrotle\b/g, 'autothrottle')
    .replace(/\bauto[\s-]+throttle\b/g, 'autothrottle')

  // (d) ATA-23 PA/PRAM "announcement" family. Porter stems "announcement" to
  // "announc" but leaves "announce" (a common crew shorthand) unstemmed, and
  // two common typos (ANOUNCEMENT / ANNOUCEMENT, one letter short) stem to yet
  // two more distinct forms. Same word, four tokens. Unify to one.
  t = t
    .replace(/\b(anouncement|annoucement|anouncements|annoucements)\b/g, 'announcement')
    .replace(/\bannounce\b/g, 'announcement')

  return t
    .replace(/\bm\s*\/?\s*l\s*\/?\s*g\b/g, ' mainlandinggear ')
    .replace(/\bn\s*\/?\s*l\s*\/?\s*g\b/g, ' noselandinggear ')
    .replace(/\bl\s*[\/\\]?\s*g\b/g, ' landinggear ')
    .replace(/\bmlg\b/g, ' mainlandinggear ')
    .replace(/\bnlg\b/g, ' noselandinggear ')
    .replace(/\blanding\s+gears?\b/g, ' landinggear ')
    .replace(/\bdown\s*lock\b/g, ' downlock ')
    .replace(/\bover\s*heat\b/g, ' overheat ')
    .replace(/\b(?:ovht|ovrht|overht|ovhet)\b/g, ' overheat ')
    .replace(/\bhyd\b/g, ' hydraulic ')
}

export function tokenize(text: string): string[] {
  if (!text) return []
  text = canonicalizeAbbrev(text)
  
  // Convert to lowercase and split on non-word characters
  const tokens = text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 2)
    .filter(t => !STOPWORDS.has(t))
    .filter(t => !/^\d+$/.test(t)) // Remove pure numbers
  
  return tokens
}

// The stemmer cuts "damaged" to "damag" but leaves "damage" whole, so two forms
// of one word never matched (also latch/latches, slide/sliding, place/placed).
export function dropFinalE(stem: string): string {
  return stem.length >= 5 ? stem.replace(/e$/, '') : stem
}

// Stem tokens, then drop domain stopwords whose stemmed form is
// non-discriminative boilerplate. Filtering after stemming catches every
// inflection regardless of how Porter normalized it.
export function stemTokens(tokens: string[]): string[] {
  return tokens
    .map(token => porterStemmer(token))
    .filter(stem => !isDomainStopword(stem))
    .map(dropFinalE)
}

// Normalize text (unify synonyms + tokenize + stem + join)
export function normalizeText(text: string): string {
  const tokens = tokenize(unifySynonyms(String(text ?? '')))
  const stemmed = stemTokens(tokens)
  return stemmed.join(' ')
}

// Calculate term frequency
export function termFrequency(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>()
  
  for (const token of tokens) {
    tf.set(token, (tf.get(token) || 0) + 1)
  }
  
  return tf
}

// Calculate IDF
export function inverseDocumentFrequency(
  documents: string[][]
): Map<string, number> {
  const df = new Map<string, number>()
  const N = documents.length
  
  // Count document frequency
  for (const doc of documents) {
    const uniqueTokens = new Set(doc)
    for (const token of uniqueTokens) {
      df.set(token, (df.get(token) || 0) + 1)
    }
  }
  
  // Calculate IDF.
  //
  // Smoothed IDF: ln(1 + N/df). For these very short maintenance write-ups the
  // raw ln(N/df) sends terms that appear in (nearly) every record in a chapter
  // to ~0, which is fine, but it also makes mid-frequency terms swing hard and
  // sends ubiquitous terms to exactly 0 (df=N -> ln(1)=0). The +1 smoothing
  // keeps the monotonic rare>common ordering while bounding the low end away
  // from a hard zero, so the distinctive component word still dominates the
  // vector without a single mid-frequency token collapsing the cosine.
  const idf = new Map<string, number>()
  for (const [term, freq] of df.entries()) {
    idf.set(term, Math.log(1 + N / freq))
  }

  return idf
}

// Build vocabulary from all documents
export function buildVocabulary(documents: string[][]): string[] {
  const vocab = new Set<string>()
  
  for (const doc of documents) {
    for (const token of doc) {
      vocab.add(token)
    }
  }
  
  return Array.from(vocab).sort()
}

// Compute TF-IDF vector for a document
export function computeTFIDFVector(
  tokens: string[],
  vocabulary: string[],
  idf: Map<string, number>
): number[] {
  const tf = termFrequency(tokens)
  const vector: number[] = []

  // Sublinear TF scaling: 1 + ln(tf) instead of raw tf. Write-ups are short, so
  // most tokens occur once (weight 1), but when a generic token is repeated
  // (e.g. "leak ... leak") raw tf would let that incidental repeat dominate the
  // vector. Sublinear scaling damps the contribution of repeats so the set of
  // distinct distinctive words drives the cosine instead of any one term's count.
  for (const term of vocabulary) {
    const termCount = tf.get(term) || 0
    const termIDF = idf.get(term) || 0
    const tfWeight = termCount > 0 ? 1 + Math.log(termCount) : 0
    vector.push(tfWeight * termIDF)
  }
  
  return vector
}

// Compute TF-IDF matrix for all documents
export function computeTFIDFMatrix(texts: string[]): {
  vectors: number[][]
  vocabulary: string[]
  idf: Map<string, number>
} {
  // Tokenize and stem all texts
  const documents = texts.map(text => {
    const tokens = tokenize(text)
    return stemTokens(tokens)
  })
  
  // Build vocabulary and IDF
  const vocabulary = buildVocabulary(documents)
  const idf = inverseDocumentFrequency(documents)
  
  // Compute TF-IDF vectors
  const vectors = documents.map(doc => 
    computeTFIDFVector(doc, vocabulary, idf)
  )
  
  return { vectors, vocabulary, idf }
}

// Cosine similarity between two vectors
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0
  
  let dotProduct = 0
  let normA = 0
  let normB = 0
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  
  if (normA === 0 || normB === 0) return 0
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}

// Compute similarity matrix
export function computeSimilarityMatrix(vectors: number[][]): number[][] {
  const n = vectors.length
  const matrix: number[][] = []

  // Pre-allocate every row so the lower triangle isn't wiped. The previous
  // version reset each row to `[]` at the start of its own iteration, which
  // erased the symmetric values written by earlier iterations and left the
  // matrix effectively upper-triangular (undefined below the diagonal). That
  // made the graph-based clustering see edges in only one direction and
  // fragmented true groups. Build a fully symmetric matrix instead.
  for (let i = 0; i < n; i++) {
    matrix[i] = new Array(n).fill(0)
    matrix[i][i] = 1.0
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const sim = cosineSimilarity(vectors[i], vectors[j])
      matrix[i][j] = sim
      matrix[j][i] = sim
    }
  }

  return matrix
}
