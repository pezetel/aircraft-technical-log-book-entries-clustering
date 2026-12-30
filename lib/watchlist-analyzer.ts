import { ThresholdSettings, WatchlistResult, WatchlistRow, DetailRow, ClusteringEngine } from './types'
import { normalizeText, dropFinalE, stripDeferralPhrases, computeTFIDFMatrix, computeSimilarityMatrix } from './text-processing'
import { isRoutineItem } from './routine-items'
import { matchFamily } from './chapter-families'

// Default thresholds used by the app when the user hasn't overridden them.
// Single source of truth (the UI imports these). The original values (meanIntra 0.3 / denseFrac 0.5 /
// medoidTopK 0.3) rejected almost every genuine repeat cluster on noisy
// real-world write-ups.
export const DEFAULT_THRESHOLDS: ThresholdSettings = {
  minClusterSize: 3,
  minUniqueAC: 2,
  // 0.20, not 0.30: every member is already within pairSimThreshold of the
  // medoid, and the average falls as a group grows and its wording varies. At
  // 0.30 some of the largest fleet-wide repeats were found and then silently
  // thrown away.
  minMeanIntra: 0.20,
  pairSimThreshold: 0.40,
  minDenseFrac: 0.2,
  minMedoidTopKSim: 0.1,
  trimSimThreshold: 0.25,
  softAttachMedoidThreshold: 0.31,
  softAttachKNNThreshold: 0.34,
}

// Column detection
function detectColumns(data: any[]): any {
  if (!data || data.length === 0) return {}

  const firstRow = data[0]
  const columns: any = {}

  const columnMap = {
    AC: ['ac reg', 'ac_reg', 'tail', 'aircraft', 'reg', 'registration'],
    ATA2: ['ata code 2', 'ata2', 'ata code2', 'ata_code_2'],
    ATA: ['ata', 'ata code', 'ata_code'],
    DATE: ['issue date', 'date', 'opened', 'created', 'issuedate'],
    DESC: ['description', 'defect', 'fault', 'write up', 'write-up', 'writeup'],
    ACT: ['action text', 'corrective', 'rectification', 'action', 'actiontext'],
  }

  for (const [key, patterns] of Object.entries(columnMap)) {
    for (const col of Object.keys(firstRow)) {
      const lowerCol = col.toLowerCase()
      if (patterns.some((p) => lowerCol.includes(p))) {
        columns[key] = col
        break
      }
    }
  }

  return columns
}

// Extract ATA4
function extractATA4(record: any, cols: any): string {
  let ata4 = ''

  if (cols.ATA2 && record[cols.ATA2]) {
    const match = String(record[cols.ATA2]).match(/(\d{2}-\d{2})/)
    if (match) ata4 = match[1]
  }

  if (!ata4 && cols.ATA && record[cols.ATA]) {
    const match = String(record[cols.ATA]).match(/(\d{2}-\d{2})/)
    if (match) ata4 = match[1]

    // Some records carry only the chapter ("25"). Treat that as the chapter's
    // general section (25-00) instead of silently skipping the record.
    if (!ata4) {
      const chapter = String(record[cols.ATA]).match(/^\s*(\d{1,2})\s*$/)
      if (chapter) ata4 = `${chapter[1].padStart(2, '0')}-00`
    }
  }

  return ata4
}

// Simple DBSCAN-like clustering
function simpleDBSCAN(
  similarityMatrix: number[][],
  eps: number,
  minSamples: number
): number[] {
  const n = similarityMatrix.length
  const labels = new Array(n).fill(-1)
  let clusterId = 0

  for (let i = 0; i < n; i++) {
    if (labels[i] !== -1) continue

    const neighbors = []
    for (let j = 0; j < n; j++) {
      if (similarityMatrix[i][j] >= 1 - eps) {
        neighbors.push(j)
      }
    }

    if (neighbors.length < minSamples) continue

    labels[i] = clusterId
    const queue = [...neighbors]

    while (queue.length > 0) {
      const current = queue.shift()!
      if (labels[current] !== -1) continue

      labels[current] = clusterId

      const currentNeighbors = []
      for (let j = 0; j < n; j++) {
        if (similarityMatrix[current][j] >= 1 - eps) {
          currentNeighbors.push(j)
        }
      }

      if (currentNeighbors.length >= minSamples) {
        queue.push(...currentNeighbors)
      }
    }

    clusterId++
  }

  return labels
}

// Connected components clustering
function connectedComponents(similarityMatrix: number[][], threshold: number): number[] {
  const n = similarityMatrix.length
  const labels = new Array(n).fill(-1)
  let clusterId = 0

  for (let i = 0; i < n; i++) {
    if (labels[i] !== -1) continue

    const stack = [i]
    labels[i] = clusterId

    while (stack.length > 0) {
      const current = stack.pop()!

      for (let j = 0; j < n; j++) {
        if (labels[j] === -1 && similarityMatrix[current][j] >= threshold) {
          labels[j] = clusterId
          stack.push(j)
        }
      }
    }

    clusterId++
  }

  return labels
}

// Merge two cluster labelings: two items end up together if they shared a
// (non-noise) cluster in EITHER input. Implemented with union-find over the
// pair of labels each item carries.
function unionLabels(a: number[], b: number[]): number[] {
  const n = a.length
  const parent = Array.from({ length: n }, (_, i) => i)
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const union = (x: number, y: number) => {
    const rx = find(x), ry = find(y)
    if (rx !== ry) parent[rx] = ry
  }

  for (const labels of [a, b]) {
    const firstWithLabel = new Map<number, number>()
    for (let i = 0; i < n; i++) {
      const lbl = labels[i]
      if (lbl === -1) continue // noise: never merged on this method's account
      if (firstWithLabel.has(lbl)) union(i, firstWithLabel.get(lbl)!)
      else firstWithLabel.set(lbl, i)
    }
  }

  // Re-number roots into contiguous cluster ids; items that were noise in both
  // labelings (still their own singleton root) stay as singletons.
  const rootToId = new Map<number, number>()
  const out = new Array(n).fill(-1)
  let next = 0
  const singleton = (i: number) => a[i] === -1 && b[i] === -1
  for (let i = 0; i < n; i++) {
    if (singleton(i)) continue
    const r = find(i)
    if (!rootToId.has(r)) rootToId.set(r, next++)
    out[i] = rootToId.get(r)!
  }
  return out
}

// Agglomerative average-link (UPGMA) clustering. Repeatedly merge the two
// clusters whose AVERAGE pairwise cosine similarity is highest, stopping once
// no pair reaches `threshold`. Because the *whole-group* average must stay above
// the bar, clusters are very internally similar — tighter than the leader
// algorithm — at the cost of grouping somewhat fewer records. Sum/size book-
// keeping keeps it O(n^2 log n)-ish instead of recomputing every pair average.
function averageLinkClusters(sim: number[][], threshold: number): number[] {
  const n = sim.length
  if (n === 0) return []
  // active clusters: list of member-index arrays; `sum[a][b]` = total pairwise
  // similarity between clusters a and b, so avg = sum / (|a|*|b|).
  const members: number[][] = Array.from({ length: n }, (_, i) => [i])
  const alive: boolean[] = Array(n).fill(true)
  const sum: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : sim[i][j]))
  )

  for (;;) {
    // find the best mergeable pair (highest average link >= threshold)
    let bi = -1, bj = -1, best = threshold - 1e-9
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue
      for (let j = i + 1; j < n; j++) {
        if (!alive[j]) continue
        const avg = sum[i][j] / (members[i].length * members[j].length)
        if (avg >= threshold && avg > best) { best = avg; bi = i; bj = j }
      }
    }
    if (bi < 0) break
    // merge bj into bi; update sums to every other alive cluster
    for (let k = 0; k < n; k++) {
      if (k === bi || k === bj || !alive[k]) continue
      sum[bi][k] = sum[k][bi] = sum[bi][k] + sum[bj][k]
    }
    members[bi] = members[bi].concat(members[bj])
    alive[bj] = false
  }

  const labels = Array(n).fill(-1)
  let c = 0
  for (let i = 0; i < n; i++) {
    if (!alive[i]) continue
    for (const m of members[i]) labels[m] = c
    c++
  }
  return labels
}

// Anchor pool: curated defect-identity stems. When two records on the same ATA
// chapter both contain one of these, they describe the same component/system,
// even if the rest of the wording differs. On short, highly-variable write-ups
// (e.g. ATA 78-31 "REVERSER LIGHT ILLUMINATED" vs "MAINT LIGHT CAME ON") the
// shared distinctive word gets diluted by TF-IDF, so cosine alone misses them.
// Listing the word here gives matching pairs a small similarity bonus so they
// can reach the coherence radius — without affecting any chapter whose records
// don't contain these exact stems. Stems are Porter-stemmed surface forms.
const ANCHOR_STEMS = new Set<string>([
  // system / component identity words. Curated by hand: each is the
  // defining word of a defect family whose wording otherwise varies, and each
  // was verified to raise (or hold) the benchmark without over-merging. Broad
  // location words (galley, lavatory, tire) are deliberately excluded — they
  // span too many distinct sub-defects and over-merge.
  'revers',     // thrust reverser
  'autobrake',  // autobrake / "auto brake" (canonicalized to one token)
  'downlock',   // landing-gear downlock
  'spreader',   // seat spreader
  'boiler',     // galley boiler
  'cpdlc',      // CPDLC datalink
  'acar',       // ACARS
  'pack',       // air-conditioning pack
  'paint',      // paint damage
  'fuel',       // fuel system
  'tank',       // fuel tank
  'oxygen',     // oxygen bottle / system
  'mask',       // oxygen mask
  'sink',       // lavatory sink
  'faucet',     // lavatory faucet
  'brake',      // brake unit
  'slide',      // evacuation slide
  'window',     // window
  'cargo',      // cargo compartment / net / door
  'lanyard',    // cargo-door lanyard
  'wing',       // wing
  'pram',       // pre-recorded announcement machine (ATA 23-31/23-34)
  'hydraul',    // hydraulic (leakage)
].map(dropFinalE))
const ANCHOR_BONUS = 0.18
// Flat additive anchor bonus. A pair of same-ATA records that shares a curated
// defect-identity stem gets a fixed similarity bonus, so genuine same-component
// repeats whose distinctive word is diluted by TF-IDF can still reach the
// coherence radius. Sharing two distinctive anchors is a stronger signal and
// gets a slightly larger bonus (still <= 0.20). A gap-proportional variant was
// tried and reverted: it scored higher on the aggregate metric but stopped
// lifting the very-low-cosine cases (e.g. ATA 78-31 reverser, 32-42 autobrake)
// over the radius, which are exactly the records this is meant to recover.
const ANCHOR_BONUS_1 = 0.18 // one shared anchor
const ANCHOR_BONUS_2 = 0.20 // two or more shared anchors

// See "Bring stranded records back" in analyzeWatchlist.
const REJOIN_SIM = 0.5

// See "Fold small groups" in analyzeWatchlist.
const MERGE_SIM = 0.35 // how alike two groups must be
const MERGE_MAX_SIZE = 5 // only groups this small are folded into another

// Mean similarity a group needs to be visible when the results screen opens.
export const OPENING_MIN_MEAN = 0.3

// Topic rules: curated combinations of (stemmed) identity words that, when they
// ALL appear in a record, denote the same defect family. Records matching a rule
// are grouped directly — used as a fallback for families whose wording is so
// varied that cosine similarity alone never reaches the radius (e.g. window-heat
// overheat). Each rule is an AND over stems; keep them specific (2+ stems) so
// they don't over-merge. Stems are Porter-stemmed surface forms.
const TOPIC_RULES: string[][] = [
  ['window', 'overheat'], // window heat overheat warning
  ['window', 'heat'],     // window heat fault (covers records without the "overheat" word)
  ['wing', 'bodi', 'overheat'], // wing body overheat warning ("bodi" is the stem of
                          // "body"); the rest of each write-up says when it came on
                          // and differs every time, so the group fails the mean check
  ['mast', 'caution'],    // master caution light fault
  ['pack', 'light'],      // pack fault/zone-temp light on recall. In chapters like
                          // 21-61 the crew writes this defect a dozen ways
                          // (illuminates/illuminated/on recall/with recall/fault
                          // light) so the medoid gathers a tight core plus a loose
                          // fringe and the whole cluster fails the mean-intra gate
                          // (0.24 < 0.30) even though the defect clearly repeats
                          // across the fleet. Membership by "pack"+"light" recovers
                          // it. Also lifts 21-51 records that fell just under the
                          // 0.40 cosine radius (e.g. one at 0.38).
  ['autoland'],           // "NO AUTOLAND" defects in 22-11 are one-line
                          // descriptions that share only this single word; the
                          // rest of the clustering text is the (very varied)
                          // fix action, so cosine similarity never reaches the
                          // radius and the family never even forms a candidate
                          // cluster. Single-stem membership on this specific,
                          // unambiguous term recovers the repeat.
  ['autothrottle'],       // ATA 22-31: same problem as autoland. Spelling
                          // variants (AUTOTHROTTLE/AUTO THROTTLE/typos) are
                          // unified in text-processing.ts, but the fix actions
                          // are too varied for cosine to reach the radius, so
                          // the family never forms a candidate cluster either
                          // way. Bare "A/T" is deliberately excluded (see
                          // text-processing.ts) since it collides with an
                          // unrelated antiskid component elsewhere, so those
                          // 2 records stay out of this group.
]

// Add the anchor bonus to a cosine similarity matrix. For each pair sharing >=1
// anchor stem, add the flat bonus (capped at 1). Returns a new matrix; the
// input is left unchanged.
function applyAnchorBonus(sim: number[][], texts: string[]): number[][] {
  const n = sim.length
  const anchorsPer = texts.map((t) => {
    const s = new Set<string>()
    for (const tok of t.split(/\s+/)) if (ANCHOR_STEMS.has(tok)) s.add(tok)
    return s
  })
  const out = sim.map((row) => row.slice())
  for (let i = 0; i < n; i++) {
    if (anchorsPer[i].size === 0) continue
    for (let j = i + 1; j < n; j++) {
      let shared = 0
      for (const a of anchorsPer[i]) if (anchorsPer[j].has(a)) shared++
      if (shared > 0) {
        const bonus = shared >= 2 ? ANCHOR_BONUS_2 : ANCHOR_BONUS_1
        const v = Math.min(1, sim[i][j] + bonus)
        out[i][j] = v
        out[j][i] = v
      }
    }
  }
  return out
}

// Quality-threshold (leader) clustering: every member of a cluster is within
// `radius` cosine similarity of that cluster's medoid, so clusters are tight,
// coherent balls rather than transitive chains. Greedy: take the densest
// remaining seed, gather unassigned points within `radius`, recompute the
// medoid and re-gather once, finalize that cluster, repeat on the remainder.
function coherentClusters(sim: number[][], radius: number): number[] {
  const n = sim.length
  const labels = new Array(n).fill(-1)
  const assigned = new Array(n).fill(false)
  let cid = 0
  for (;;) {
    let seed = -1
    let bestDeg = -1
    for (let i = 0; i < n; i++) {
      if (assigned[i]) continue
      let deg = 0
      for (let j = 0; j < n; j++) if (!assigned[j] && sim[i][j] >= radius) deg++
      if (deg > bestDeg) { bestDeg = deg; seed = i }
    }
    if (seed === -1) break
    let members: number[] = []
    for (let j = 0; j < n; j++) if (!assigned[j] && sim[seed][j] >= radius) members.push(j)
    // Refine around the medoid of the seed neighborhood (one pass).
    const med = findMedoid(sim, members)
    members = []
    for (let j = 0; j < n; j++) if (!assigned[j] && sim[med][j] >= radius) members.push(j)
    if (members.length === 0) members = [seed]
    for (const j of members) { assigned[j] = true; labels[j] = cid }
    cid++
  }
  return labels
}

// Find medoid
function findMedoid(similarityMatrix: number[][], indices: number[]): number {
  let bestIdx = indices[0]
  let bestScore = -Infinity

  for (const i of indices) {
    let score = 0
    for (const j of indices) {
      score += similarityMatrix[i][j]
    }
    if (score > bestScore) {
      bestScore = score
      bestIdx = i
    }
  }

  return bestIdx
}

// Unit vector pointing the way a group's records point on average.
function centroid(vectors: number[][], indices: number[]): number[] {
  const unit = (v: number[]) => {
    const length = Math.sqrt(v.reduce((sum, x) => sum + x * x, 0)) || 1
    return v.map((x) => x / length)
  }
  const sum = new Array(vectors[0].length).fill(0)
  for (const i of indices) unit(vectors[i]).forEach((x, k) => { sum[k] += x })
  return unit(sum)
}

// Calculate cluster metrics
function calculateClusterMetrics(
  similarityMatrix: number[][],
  indices: number[],
  pairThreshold: number
): { meanIntra: number; denseFrac: number } {
  if (indices.length <= 1) return { meanIntra: 1, denseFrac: 1 }

  let sum = 0
  let count = 0
  let dense = 0

  for (let i = 0; i < indices.length; i++) {
    for (let j = i + 1; j < indices.length; j++) {
      const sim = similarityMatrix[indices[i]][indices[j]]
      sum += sim
      count++
      if (sim >= pairThreshold) dense++
    }
  }

  return {
    meanIntra: count > 0 ? sum / count : 1,
    denseFrac: count > 0 ? dense / count : 1,
  }
}

// Parse date safely - handle Excel serial dates and various formats
function parseDate(dateValue: any): Date {
  try {
    // If it's already a Date object
    if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
      return dateValue
    }

    const dateStr = String(dateValue).trim()
    
    // Check if it's an Excel serial number (typically 5-6 digits). The whole
    // string must be numeric — parseFloat("2026-04-05") would return 2026 and
    // misread an ISO date as a serial.
    const excelSerial = /^\d+(\.\d+)?$/.test(dateStr) ? parseFloat(dateStr) : NaN
    if (!isNaN(excelSerial) && excelSerial > 1000 && excelSerial < 100000) {
      // Excel serial date: days since 1900-01-01 (with 1900 leap year bug)
      const excelEpoch = new Date(1900, 0, 1)
      const daysOffset = excelSerial - 2 // Adjust for Excel's 1900 leap year bug
      const date = new Date(excelEpoch.getTime() + daysOffset * 24 * 60 * 60 * 1000)
      if (!isNaN(date.getTime())) return date
    }

    // Try to parse as-is
    let date = new Date(dateStr)
    if (!isNaN(date.getTime())) return date

    // Try DD-MM-YYYY or DD/MM/YYYY format
    const ddmmyyyy = dateStr.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/)
    if (ddmmyyyy) {
      const [, day, month, year] = ddmmyyyy
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
      if (!isNaN(date.getTime())) return date
    }

    // Try YYYY-MM-DD format
    const yyyymmdd = dateStr.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/)
    if (yyyymmdd) {
      const [, year, month, day] = yyyymmdd
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
      if (!isNaN(date.getTime())) return date
    }

    return new Date()
  } catch {
    return new Date()
  }
}

// Main analysis function
export function analyzeWatchlist(
  data: any[],
  thresholds: ThresholdSettings,
  engine: ClusteringEngine = 'coherence'
): WatchlistResult {
  const cols = detectColumns(data)

  if (!cols.AC || !cols.DATE || !cols.DESC) {
    throw new Error('Required columns not found: AC, DATE, DESC')
  }

  // Routine servicing entries are not defects; keep them out of the clustering.
  const defects = data.filter((record) => !isRoutineItem(String(record[cols.DESC] || '')))
  const excludedRoutine = data.length - defects.length

  // Process data
  const processed = defects
    .map((record) => {
      const ata4 = extractATA4(record, cols)
      if (!ata4) return null

      const desc = String(record[cols.DESC] || '')
      const act = cols.ACT ? String(record[cols.ACT] || '') : ''
      // Cluster on the Description (the defect identity) plus the Action Text
      // (the fix), with the Description weighted ~2x by repetition so it
      // dominates while the Action Text still contributes. Public API unchanged:
      // `text` is a single normalized string and `description`/`actionText` are
      // stored verbatim.
      const text = normalizeText(`${desc} ${desc} ${stripDeferralPhrases(act)}`)

      // Normalize the display date through parseDate so Excel serial numbers
      // (what sheet_to_json yields for date cells) don't leak downstream —
      // a raw serial like 46023 fed to new Date() reads as milliseconds and
      // renders as 01-01-1970 in the DETAILS export.
      const parsedDate = parseDate(record[cols.DATE])

      return {
        ...record,
        ata4,
        text,
        acReg: String(record[cols.AC] || ''),
        issueDate: !isNaN(parsedDate.getTime())
          ? parsedDate.toISOString()
          : String(record[cols.DATE] ?? ''),
        parsedDate,
        description: desc,
        actionText: act,
        ata2: cols.ATA2 ? String(record[cols.ATA2] || '') : '',
        ata: cols.ATA ? String(record[cols.ATA] || '') : '',
      }
    })
    .filter((r) => r !== null)

  // Group by ATA4
  const groups = new Map<string, any[]>()
  for (const record of processed) {
    if (!groups.has(record.ata4)) {
      groups.set(record.ata4, [])
    }
    groups.get(record.ata4)!.push(record)
  }

  const watchlist: WatchlistRow[] = []
  const details: DetailRow[] = []

  // Process each ATA group
  for (const [ata4, records] of groups) {
    if (records.length < thresholds.minClusterSize) continue

    // TF-IDF
    const texts = records.map((r) => r.text)
    const { vectors } = computeTFIDFMatrix(texts)
    const simMatrixAll = computeSimilarityMatrix(vectors)

    // Chapter families first: where fixed rules know the defect, the family IS
    // the cluster. Families too small to be a fleet repeat stay
    // unclustered: their subject is known, so they must not join another one.
    const accepted: { indices: number[]; medoidIdx: number; byRule?: boolean }[] = []
    const acceptedSet = new Set<number>()
    const families = new Map<string, number[]>()
    records.forEach((r, i) => {
      const name = matchFamily(ata4, r.description, r.actionText)
      if (name) families.set(name, [...(families.get(name) ?? []), i])
    })
    for (const [, indices] of families) {
      if (indices.length < thresholds.minClusterSize) continue
      if (new Set(indices.map((i) => records[i].acReg)).size < thresholds.minUniqueAC) continue
      accepted.push({ indices, medoidIdx: findMedoid(simMatrixAll, indices), byRule: true })
      indices.forEach((i) => acceptedSet.add(i))
    }

    // Everything below works on the records no rule recognised.
    const known = new Set([...families.values()].flat())
    const rest = records.map((_, i) => i).filter((i) => !known.has(i))
    const simMatrix = known.size === 0 ? simMatrixAll : rest.map((i) => rest.map((j) => simMatrixAll[i][j]))

    let labels: number[] = []

    if (engine === 'tfidf') {
      // TF-IDF with DBSCAN
      labels = simpleDBSCAN(simMatrix, 0.65, 2)
    } else if (engine === 'cc') {
      // Connected Components only (single-link; can chain).
      labels = connectedComponents(simMatrix, Math.min(thresholds.pairSimThreshold, 0.2))
    } else if (engine === 'average') {
      // Average-link (UPGMA): merge clusters while their whole-group average
      // similarity stays >= the Coherence Radius. Most internally-similar
      // groups (highest precision) at the cost of slightly lower coverage.
      labels = averageLinkClusters(simMatrix, thresholds.pairSimThreshold)
    } else if (engine === 'ensemble') {
      // Ensemble: union of the two graph methods — two records group together
      // if EITHER connected-components or DBSCAN links them. Higher recall but
      // can chain loosely related records, so coherence is lower than the
      // default engine.
      const labels_cc = connectedComponents(simMatrix, Math.min(thresholds.pairSimThreshold, 0.2))
      const labels_dbscan = simpleDBSCAN(simMatrix, 0.65, 2)
      labels = unionLabels(labels_cc, labels_dbscan)
    } else {
      // Coherence (default): coherence-first clustering. Every record in a
      // cluster is within `pairSimThreshold` cosine similarity of the cluster
      // medoid, so each group is a tight ball of genuinely-similar write-ups
      // rather than a transitive chain. This is what keeps "seat belt dirty"
      // and "seat belt buckle broken" — which only share generic words — out of
      // the same group. Anchor-pool stems (e.g. "reverser") get a small
      // similarity bonus first, so genuine same-component repeats whose wording
      // otherwise diverges can still reach the radius.
      const anchored = applyAnchorBonus(simMatrix, rest.map((i) => texts[i]))
      labels = coherentClusters(anchored, thresholds.pairSimThreshold)
    }

    // Group labels into clusters.
    const clusters = new Map<number, number[]>()
    labels.forEach((label, idx) => {
      if (label === -1) return
      if (!clusters.has(label)) clusters.set(label, [])
      clusters.get(label)!.push(rest[idx])
    })

    // Accept clusters that are a genuine fleet-wide repeat. Internal coherence
    // is guaranteed by construction (radius around the medoid); the remaining
    // checks are about whether the repeat is worth watch-listing.
    for (const [, indices] of clusters) {
      if (indices.length < thresholds.minClusterSize) continue
      const uniqueAC = new Set(indices.map((i) => records[i].acReg)).size
      if (uniqueAC < thresholds.minUniqueAC) continue
      const metrics = calculateClusterMetrics(simMatrixAll, indices, thresholds.pairSimThreshold)
      if (metrics.meanIntra < thresholds.minMeanIntra) continue
      accepted.push({ indices: indices.slice(), medoidIdx: findMedoid(simMatrixAll, indices) })
      indices.forEach((i) => acceptedSet.add(i))
    }

    // Bring stranded records back. The greedy pass above can leave a record just
    // outside every ball although it reads like one of the groups ("BOILER 102
    // U/S"). It joins the similarity group whose three closest members are, on
    // average, at least REJOIN_SIM alike. Compared with the original members
    // only, so groups cannot chain; rule-based families are not touched.
    const cores = accepted
      .filter((c) => !c.indices.some((i) => known.has(i)))
      .map((c) => ({ cluster: c, core: c.indices.slice() }))
    for (const i of rest) {
      if (acceptedSet.has(i)) continue
      let best = REJOIN_SIM
      let target: { indices: number[] } | null = null
      for (const { cluster, core } of cores) {
        const top = core.map((j) => simMatrixAll[i][j]).sort((a, b) => b - a).slice(0, 3)
        const mean = top.reduce((a, b) => a + b, 0) / top.length
        if (mean >= best) { best = mean; target = cluster }
      }
      if (target) { target.indices.push(i); acceptedSet.add(i) }
    }

    // Fold small groups into the group they most resemble: the same defect worded
    // two ways ("LAVATORY DOES NOT FLUSH" / "LAVATORY FLUSH DOES NOT WORK") ends
    // up as one big group and a few leftovers of 3-5 records. Most alike pair
    // first, compared by the direction of the group's average vector; no record
    // is lost. A merge that would push a visible group below OPENING_MIN_MEAN is
    // skipped, because it would hide the whole group on the opening screen.
    // Rule-based families are not touched.
    const groups = cores.map(({ cluster }) => ({ cluster, center: centroid(vectors, cluster.indices) }))
    const meanSim = (indices: number[]) =>
      calculateClusterMetrics(simMatrixAll, indices, thresholds.pairSimThreshold).meanIntra
    for (;;) {
      let best = MERGE_SIM
      let pair: [(typeof groups)[number], (typeof groups)[number]] | null = null
      for (const small of groups) {
        if (small.cluster.indices.length > MERGE_MAX_SIZE) continue
        for (const big of groups) {
          if (small === big || big.cluster.indices.length < small.cluster.indices.length) continue
          const sim = small.center.reduce((sum, x, k) => sum + x * big.center[k], 0)
          if (sim < best) continue
          const visible = Math.max(meanSim(small.cluster.indices), meanSim(big.cluster.indices)) >= OPENING_MIN_MEAN
          if (visible && meanSim([...small.cluster.indices, ...big.cluster.indices]) < OPENING_MIN_MEAN) continue
          best = sim
          pair = [small, big]
        }
      }
      if (!pair) break
      const [small, big] = pair
      big.cluster.indices.push(...small.cluster.indices)
      big.center = centroid(vectors, big.cluster.indices)
      groups.splice(groups.indexOf(small), 1)
      accepted.splice(accepted.indexOf(small.cluster), 1)
    }

    // Topic layer: some genuine repeats describe the same fault with such varied
    // wording that they only co-occur on a known combination of identity words
    // (e.g. "window" + "overheat") and never reach the cosine radius. For each
    // configured TOPIC_RULES combination, gather still-unclustered records whose
    // text contains ALL of the rule's stems and, if enough distinct aircraft are
    // involved, accept them as a topic cluster. The mean-intra guard is skipped
    // here on purpose — membership is defined by the explicit topic match, not by
    // pairwise cosine — but the fleet-repeat checks (size, unique aircraft) still
    // apply. Only stem combinations curated below trigger this; everything else
    // is untouched.
    // Match topics on the DESCRIPTION only (the defect itself), not the action
    // text — otherwise a fix that happens to mention a topic word (e.g. an
    // unrelated defect repaired by replacing a "window/pitot heat" module) would
    // be pulled into the wrong topic.
    const descToks = records.map((r) => new Set<string>(normalizeText(r.description).split(/\s+/)))
    for (const rule of TOPIC_RULES) {
      const members: number[] = []
      for (let i = 0; i < records.length; i++) {
        if (acceptedSet.has(i)) continue
        if (rule.every((stem) => descToks[i].has(dropFinalE(stem)))) members.push(i)
      }
      if (members.length < thresholds.minClusterSize) continue
      const uniqueAC = new Set(members.map((i) => records[i].acReg)).size
      if (uniqueAC < thresholds.minUniqueAC) continue
      accepted.push({ indices: members.slice(), medoidIdx: findMedoid(simMatrixAll, members), byRule: true })
      members.forEach((i) => acceptedSet.add(i))
    }

    let clusterNum = 1
    for (const cl of accepted) {
      const indices = cl.indices

      const uniqueAC = new Set(indices.map((i) => records[i].acReg)).size
      const metrics = calculateClusterMetrics(simMatrixAll, indices, thresholds.pairSimThreshold)

      const medoidIdx = findMedoid(simMatrixAll, indices)
      const medoidRecord = records[medoidIdx]

      const clusterRecords = indices.map((i) => records[i])
      const acList = Array.from(new Set(clusterRecords.map((r) => r.acReg))).sort().join(', ')
      const dates = clusterRecords.map((r) => r.parsedDate).filter((d) => !isNaN(d.getTime()))
      const dateFrom = dates.length > 0 ? new Date(Math.min(...dates.map((d) => d.getTime()))) : new Date()
      const dateTo = dates.length > 0 ? new Date(Math.max(...dates.map((d) => d.getTime()))) : new Date()

      // Medoid top-K similarity (reported metric; acceptance already happened
      // on the tight core above, so no further filtering here).
      const medoidSims = indices.map((i) => simMatrixAll[medoidIdx][i]).sort((a, b) => b - a)
      const topKSims = medoidSims.slice(1, 4) // Top 3 excluding self
      const medoidTopK = topKSims.length > 0 ? topKSims.reduce((a, b) => a + b, 0) / topKSims.length : 1

      const clusterId = `${ata4}_C${clusterNum}`

      watchlist.push({
        ata4,
        clusterId,
        count: indices.length,
        uniqueAC,
        acList,
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
        representativeDescription: medoidRecord.description,
        representativeAction: medoidRecord.actionText || '',
        meanIntraCosSim: metrics.meanIntra,
        medoidTopKAvgCosSim: medoidTopK,
        byRule: !!cl.byRule,
      })

      // Add details
      for (const idx of indices) {
        details.push({
          ...records[idx],
          clusterId,
        })
      }

      clusterNum++
    }
  }

  // Sort watchlist by count and mean similarity
  watchlist.sort((a, b) => {
    if (a.ata4 !== b.ata4) return a.ata4.localeCompare(b.ata4)
    if (b.count !== a.count) return b.count - a.count
    return b.meanIntraCosSim - a.meanIntraCosSim
  })

  // Sort details
  details.sort((a, b) => {
    if (a.ata4 !== b.ata4) return a.ata4.localeCompare(b.ata4)
    if (a.clusterId !== b.clusterId) return a.clusterId.localeCompare(b.clusterId)
    return b.parsedDate.getTime() - a.parsedDate.getTime()
  })

  return { watchlist, details, excludedRoutine }
}
