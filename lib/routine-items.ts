// Routine line-maintenance entries that are logged like defects but are not a
// failure of anything: covers fitted and removed, gear pins, oil top-ups, tyres
// worn to limit, washing. They are near-identical by nature, so they form the
// largest clusters and push the real chronic defects down the list. They are
// left out before clustering.
//
// This is a plain word rule on the Description, not similarity. When an entry
// also names a real fault it stays in: missing a defect costs more than
// keeping one routine line.

const COVER = /\bcove?r?(s|ed|es)?\b/
const PROBE = /\b(pitots?|probes?|static ports?)\b/
const PIN = /\b(pins?)\b/
const GEAR = /(\blanding gears?\b|\bl\s?\/?\s?g\b|\bgears?\b|\b[mn]lg\b|\bdown\s?lock\b)/
const FITTED = /\b(install|remov|insert|fitted|inst\b)/
const OIL = /\boils?\b/
const SERVICING = /\b(servic(e|ed|es|ing)|replenish\w*|refill\w*|uplift\w*|top(ped)?[ -]?up)\b/
// Same top-up, asked for in other words or misspelt ("SEVICING", "SERVIVING").
const OIL_REQUEST =
  /\boil? (?:se\w*v\w*ing|repl\w*nis\w*)\b|\brepl\w*nis\w*\b.*\boil\b|\b(?:pls|please)\s+(?:add|fill|check|perform)\b.*\boil\b|\boil\b.*\b(?:pls|please)\s+(?:add|check)\b|\bneeds? oil\b/
const OIL_FAULT = /\b(idg|apu|pressure|temp\w*|consumption|filter|indicat\w*|light|caps?|seals?|o-?rings?|replac\w*)\b/
const REFUELLING = /\bperform\b.*\b(?:refuel\w*|fuel servicing)\b|\bfuel servicing perform\b/
const TYRE = /\b(tires?|tyres?|wheels?( (and|&) tires?)? assy|(main|nose|mlg|nlg) wheels?)\b/
const TYRE_WEAR = /\b(worn|wear|limits?|cuts?|fabric|threads?|tread|flat spots?)\b/
const DIRTY = /\b(dirty|(needs?|requires?|needs? to be|please|pls) clean(ed|ing)?|clean the)\b/
// Only flight-deck windows and the outside of the aircraft count as washing. A
// dirty oven, seat belt or lavatory can be a recurring problem, so it stays.
const WASHABLE = /\b(windows?|winds\w+|fus[ae]lage|wings?|aircraft|a\/c|belly|radome|stabilizer|engine cowls?)\b/
const CABIN =
  /\b(seats?|pax|passenger|galley|lav|lavatory|toilet|ovens?|carpets?|curtains?|cabin|interior|belts?|tables?|floor|bins?|panel|lights?|strips?|filters?|detector|dedector|sunshades?|smoke)\b/

const FAULT =
  /\b(broken|crack\w*|missing|lost|torn|loose|leak\w*|inop\w*|fail\w*|fault\w*|burst|vibrat\w*|smell\w*|bent|stuck|jammed|not (work|function|operat|clos|open|lock)\w*|wrong)\b|\bu\/s\b/
const DAMAGE = /\bdamag\w*/
// Something on or near the wheel, not the tyre itself.
const NOT_TYRE = /\b(placards?|stickers?|markers?|wells?|doors?|valves?|brakes?|fairing|light|bolts?|hub ?caps?)\b/

export function isRoutineItem(description: string): boolean {
  const t = String(description ?? '').toLowerCase().replace(/\s+/g, ' ')
  if (FAULT.test(t)) return false

  if (TYRE.test(t) && TYRE_WEAR.test(t) && !NOT_TYRE.test(t)) return true
  if (DAMAGE.test(t)) return false

  if (PROBE.test(t) && COVER.test(t)) return true
  if (PIN.test(t) && GEAR.test(t) && FITTED.test(t)) return true
  if (OIL.test(t) && SERVICING.test(t)) return true
  if (OIL_REQUEST.test(t) && !OIL_FAULT.test(t)) return true
  if (REFUELLING.test(t)) return true
  if (DIRTY.test(t) && WASHABLE.test(t) && !CABIN.test(t)) return true
  return false
}
