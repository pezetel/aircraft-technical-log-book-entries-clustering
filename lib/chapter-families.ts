// Chapter-specific defect families.
//
// Some ATA chapters are not organised around a component, so word similarity
// compares the wrong thing. ATA 05-51 is the clearest case: every record is an
// EVENT followed by an inspection, and the differing words are only where and
// when it happened (radome, final approach). Similarity split one event
// over nine clusters and, the other way round, joined a bird strike to a hard
// landing because both were "SUSPECTED ... OCCURRED DURING LANDING".
//
// For the chapters listed here the family is decided first, by fixed rules, and
// only the records no rule recognises go on to similarity clustering. Rules are
// tried in order; the Description decides, and the AMM section quoted in the
// Action Text is the fallback when the Description does not name the event.

export interface DefectFamily {
  name: string
  description: RegExp
  // AMM sections (last pair of e.g. 05-51-18) that identify the family.
  amm?: string[]
}

// Keyed by ATA4, or by the two-digit chapter when the rules hold for all of it.
export const CHAPTER_FAMILIES: Record<string, DefectFamily[]> = {
  '05-51': [
    { name: 'bird strike', description: /\bb(?:ir|ri|rir)ds?|\bfox\b/, amm: ['18'] },
    { name: 'lightning strike', description: /\bli\w*ght\w*n\w*g\s+st/, amm: ['19'] },
    // Before hard landing: "overweight landing ... was not a hard landing".
    { name: 'overweight landing', description: /\bover\s?weight/, amm: ['35'] },
    {
      name: 'hard landing',
      description: /\bhard(?:ing)?\s*landing|\bsideway landing|\bbalked landing|\blanding .*initial touch/,
      amm: ['01', '02'],
    },
    {
      name: 'door noise / pressure leak',
      description: /\bwhistl|\bdoors?\b.*\b(?:nois|noic|sound|seal|leak)|\b(?:nois|noic|sound|seal|leak)\w*\b.*\bdoors?\b/,
    },
    { name: 'bonding jumper', description: /\bbonding\b|\bjumpers?\b/, amm: ['97'] },
    { name: 'tyre burst', description: /\bt[iy]re burst/, amm: ['54'] },
    {
      name: 'landing gear speed limit',
      description: /(?:\bgear|\bl\s?\/?\s?g|\bvlo)\b.*(?:speed|limits? exc)/,
      amm: ['47'],
    },
    {
      name: 'flap overspeed',
      description:
        /(?:\bflaps?\b|\bf-?\s?\d\d\b|\bvfe\b).*(?:speed|exce|knot|limit|exid|exed)|(?:speed|knot).*(?:\bflaps?\b|\bf-?\d\d\b)/,
      amm: ['08'],
    },
    { name: 'overspeed / turbulence', description: /overspeed|\bmaximum .*speed|\bmmo\b|\bmach\b|\bturbul|\bclicker/, amm: ['04'] },
  ],
  // Placards and markings, every section of the chapter: "placard damaged /
  // missing" is common to nearly all records, so the family is WHICH placard.
  // No AMM fallback: the section quoted does not reliably name the placard.
  '11': [
    { name: 'unserviceable placard', description: /\bu\/s placard|\bunserv\w* placard/ },
    { name: 'cockpit window placard', description: /\bsliding window|\bcockpit emerg\w* exit/ },
    { name: 'life vest placard', description: /^(?!.*\binfant).*\blife\s?(?:vest|jacket|cakket)/ },
    { name: 'emergency exit placard', description: /\bem(?:er)?g\w* exit/ },
    { name: 'door slide placard', description: /\bslides?\b/ },
    { name: 'powerbank placard', description: /\bpower\s?banks?\b/ },
    { name: 'no smoking placard', description: /\bno[nt]?[\s-]?smoking/ },
    { name: 'seat belt placard', description: /\bseat\s?belt/ },
    { name: 'do not stow placard', description: /\bdo not stow|\bhand luggage/ },
    { name: 'wing danger / fuel placard', description: /\bdanger|\bfuel (?:stick|tank)|\bngs\b/ },
    { name: 'engine no man / hazard placard', description: /\bno[\s-]?man\b|\bhazard/ },
    { name: 'no step placard', description: /\bno[\s-]?step/ },
    { name: 'seat row placard', description: /^(?!.*\bxleg)(?:.*\b\d{1,2}\s?-?(?:abc|def|fed)\b|.*\bseat (?:row|number)|.*\brow number|\s*row placard)/ },
  ],
  // Too much and too little fluid are opposite conditions that share every
  // other word, so similarity joins them; the direction decides the family.
  '12-12': [
    { name: 'hydraulic quantity high', description: /\bhyd.*(?:\b1[01]\d\s?%|%\s?1[01]\d|\babove 100|\boverfill|\btoo high)/ },
    { name: 'hydraulic quantity low', description: /\bhyd.*\b(?:low|replenish|servic\w*|refill)\b|\b(?:add|replenish|refill)\b.*\bhyd/ },
  ],
  '12-13': [
    { name: 'IDG oil level high', description: /\bidg\b.*\b(?:drain|over|above|high)\b/ },
    { name: 'IDG oil level low', description: /\bidg\b.*\b(?:low|add|below|needs?|suff?ic\w*)\b|\blow idg\b/ },
    { name: 'engine oil quantity low', description: /^(?!.*\b(?:idg|apu)\b)(?:.*\boil\b.*\b(?:low|below|insuf\w*)\b|.*\blow oil\b)/ },
  ],
  // OXYGEN, OXY, OXG and O2 are one thing to a reader, four words to TF-IDF.
  '12-15': [
    { name: 'crew oxygen pressure low', description: /\box[yg]\w*|\bo2\b/ },
  ],
  '12-17': [{ name: 'waste tank indication', description: /\bwaste\b.*\bindic/ }],
  '12-40': [{ name: 'wheel well / gear area dirty', description: /\bwheel wells?\b|\bmww\b|\bmlg ww\b|\blanding gear areas?\b/ }],
}

// Name of the family a record belongs to, or null when no rule recognises it.
export function matchFamily(ata4: string, description: string, actionText: string): string | null {
  const families = CHAPTER_FAMILIES[ata4] ?? CHAPTER_FAMILIES[ata4.slice(0, 2)]
  if (!families) return null

  const text = String(description ?? '').toLowerCase().replace(/\s+/g, ' ')
  for (const f of families) if (f.description.test(text)) return f.name

  const [chapter, section] = ata4.split('-')
  const ref = String(actionText ?? '').match(
    new RegExp(`(?:^|\\D)0?${Number(chapter)}[-. ]\\s?${section}[-. ](\\d{2})`)
  )
  if (ref) for (const f of families) if (f.amm?.includes(ref[1])) return f.name
  return null
}
