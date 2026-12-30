// One list for the whole fleet and every ATA chapter: words on a line mean the
// same thing, so the clustering reads them as the first one. The text shown on
// screen and exported to Excel is never changed.
export const SYNONYMS: [string, string[]][] = [
  // Parts
  ['placard', ['sticker', 'stickers', 'label', 'labels', 'decal', 'decals', 'marking', 'markings', 'marker', 'markers', 'stencil', 'stencils', 'placards', 'placar', 'placars', 'placart', 'plackard', 'plackards', 'placerd', 'palcard', 'ppacard', 'flacard', 'placardis', 'stickeer', 'stciker']],
  ['oxygen', ['oxy', 'oxg', 'oxgen', 'oxgyen', 'oyxgen', 'ozxygen', 'o2']],
  ['bottle', ['bottles', 'cylinder', 'cylinders', 'bootle', 'botlle', 'bottel']],
  ['lavatory', ['lav', 'lavs', 'lavatories', 'lavotory', 'lavoratory', 'lavaratory', 'lavatoy', 'lvatory', 'avatory']],
  ['toilet', ['toilets', 'wc', 'tiolet', 'toioet', 'toilrt', 'rtoilet', 'ltoilet']],
  ['light', ['lights', 'lighting', 'lamp', 'lamps', 'bulb', 'bulbs', 'lt', 'loght', 'lihgt', 'lightn', 'ligths', 'lighr', 'ligth', 'ilght', 'lught']],
  ['screw', ['screws', 'fastener', 'fasteners', 'scren', 'screwis']],
  ['tire', ['tires', 'tyre', 'tyres']],
  ['engine', ['engines', 'eng', 'engs', 'engien', 'engiine']],
  ['windshield', ['windshields', 'winshield', 'windscreen']],
  ['sun shade', ['sunshade', 'sunshades', 'sun shades', 'window shade', 'sunvisor', 'sun visor', 'sunhade', 'sunshad', 'sunsade', 'sundhade']],
  ['faucet', ['faucets', 'tap', 'faucent']],
  ['air vent', ['airvent', 'airvents', 'air vents', 'gasper', 'gaspers', 'air gasper', 'gasper outlet', 'air outlet']],
  ['microphone', ['mic', 'mike', 'handmike', 'hand mike', 'handmic', 'hand mic']],
  ['interphone', ['interphones', 'intercom', 'intercomm', 'intrcom', 'intephone', 'interpfone', 'inerphone', 'interfhone']],
  ['announcement', ['announcements', 'announce', 'announcment', 'annoucement', 'anouncement']],
  ['seat belt', ['seatbelt', 'seatbelts', 'seat belts', 'seatbealt', 'safety belt']],
  ['life vest', ['lifevest', 'lifevests', 'life vests', 'life jacket', 'life jackets']],
  ['armrest', ['armrests', 'arm rest', 'aemrest']],
  ['headrest', ['headrests', 'head rest']],
  ['backrest', ['backrests', 'back rest']],
  ['bassinet', ['basinet', 'baby bassinet', 'baby basinet']],
  ['oven', ['ovens', 'owen']],
  ['beverage maker', ['beverage makers', 'beverage marker', 'bevarage maker', 'baverage maker', 'coffee maker', 'coffee makers', 'coffee machine', 'coffe maker', 'coffe machine']],
  ['boiler', ['boilers', 'boyler', 'boiller', 'bouler']],
  ['speedbrake', ['speed brake', 'speedbrakes', 'speed brakes']],
  ['autobrake', ['auto brake', 'autobrakes', 'auto brakes']],
  ['antiskid', ['anti skid']],
  ['autopilot', ['a/p', 'auto pilot']],
  ['transponder', ['xpndr', 'xpdr']],
  ['weather radar', ['wx radar', 'wxr']],
  ['reverser', ['reversers', 'reverse', 'thrust reverser', 't/r', 'revereser']],
  ['circuit breaker', ['circuit breakers', 'c/b', 'cb']],
  ['wheel well', ['mww', 'm ww', 'main wheel well', 'whell well']],
  ['fuselage', ['fus', 'fusulage', 'fusalage', 'fuseage', 'fusselage', 'fusealge', 'fuslage']],
  ['stabilizer', ['stab', 'stabiliser', 'stabilzer', 'stablizer']],
  ['leading edge', ['l/e']],
  ['trailing edge', ['t/e']],
  ['switch', ['switches', 'sw', 'swicth', 'swtich', 'swithch', 'swich', 'sitch']],
  ['latch', ['latches', 'lacth']],
  ['mechanism', ['mechanisms', 'mech', 'mechanizm', 'mecanism', 'machanism', 'mechanisim']],
  ['compartment', ['compartments', 'comp', 'comparment', 'compartmant', 'compartement']],
  ['seat number', ['seat numbers', 'seat no', 'seat row number', 'seat row', 'seat location', 'seat locator', 'seat id', 'row number', 'location number']],
  // People and places
  ['first officer', ['f/o', 'fo', 'copilot']],
  ['captain', ['captains', 'cpt', 'capt', 'captsin']],
  ['passenger', ['passengers', 'pax', 'psgr', 'passanger', 'pasenger']],
  ['attendant', ['attendants', 'att', 'atnd', 'attentant', 'attendent', 'attedant', 'attendat', 'attendan']],
  ['cockpit', ['flight deck', 'cocpit', 'cokpit', 'cockipt', 'coockpit']],
  ['overhead', ['ovhd', 'overhad', 'o/h']],
  // Faults
  ['damaged', ['damage', 'damages', 'demaged', 'damged', 'damge', 'doamaged', 'demage', 'dmaged', 'dameged', 'dameges', 'dammaged', 'damaget', 'damagen', 'damaded', 'pamage']],
  ['illuminated', ['illuminate', 'illuminates', 'illuminating', 'illumunate', 'illumunated', 'illumunates', 'illimunated', 'iluminated', 'illuminsted', 'illiminate', 'illiminates', 'illuiminated', 'illuminatded', 'illumintaed', 'came on', 'comes on', 'come on', 'coming on']],
  ['leak', ['leaks', 'leakage', 'leaking', 'leaked', 'leakege', 'lekage', 'leakinig', 'dripping']],
  ['noise', ['noises', 'noisy', 'noisey', 'noice']],
  ['stuck', ['stucks', 'stucked', 'jammed']],
  ['clogged', ['clocked', 'clogges', 'blocked', 'bloked', 'plugged']],
  ['loose', ['loosen', 'loosed', 'looose', 'llose', 'losen', 'loosi']],
  ['detached', ['detatched', 'seperated', 'separated', 'came off', 'come off', 'comes off', 'fell off', 'falling off']],
  ['missing', ['mising', 'missng', 'miising', 'missimg', 'misding', 'misssing', 'issing']],
  ['broken', ['broke', 'broen', 'brken', 'bkoken', 'brroken', 'brokrn', 'brooken', 'btoken']],
  ['torn', ['ripped', 'thorn']],
  ['scratch', ['scratches', 'scratched', 'scrathes', 'scratchs', 'scractch', 'scratces', 'scrath']],
  ['bird strike', ['birdstrike', 'birdstike', 'brirdstrike', 'bird striek', 'bird stike', 'bird strikes']],
  ['vibration', ['vibrations', 'vibrates', 'vibrating', 'vib', 'vibrtation']],
  // Quantities
  ['pressure', ['press', 'pressures', 'presure', 'presssure', 'preseure', 'ressure']],
  ['temperature', ['temp', 'temps', 'temperatures', 'temerature', 'temprature', 'teperature']],
  ['quantity', ['qty', 'quantidy']],
  ['indication', ['indications', 'indicator', 'indicators', 'ind', 'indic', 'indocator', 'inducator', 'indicater', 'indivator', 'indiation', 'indivation', 'infications']],
  // Other spellings
  ['recline', ['recliner', 'reclined', 'reclining', 'recyline', 'reckine', 'reckline']],
  ['mirror', ['miror', 'mirrror']],
  ['curtain', ['curtains', 'curatin', 'curtaind', 'curtin']],
  ['cushion', ['cushions', 'cussion', 'cusion', 'custion']],
  ['galley', ['galleys', 'gally', 'galey', 'gallery', 'gallet', 'gallew', 'gelley']],
  ['ceiling', ['cieling', 'ceilling', 'cealing', 'ceiiling']],
  ['handle', ['handles', 'handel', 'hanle']],
  ['button', ['buttons', 'botton', 'buttom']],
  ['lanyard', ['lanyards', 'landyard']],
  ['wing body', ['wingbody']],
  ['overheat', ['o heat']],
  ['overheat light', ['overheatlight', 'overheatlights']],
  ['trolley', ['trolleys', 'troley', 'trolly']],
  ['dispenser', ['dispencer', 'dispanser', 'dispender', 'dispancer']],
  ['cargo', ['carfo']],
  ['parameters', ['parameter', 'paremeters', 'paramaters', 'parameteres', 'paramters', 'parsmeters', 'parametres', 'parametrs']],
]
const CANONICAL = new Map<string, string>(
  SYNONYMS.flatMap(([word, spellings]) => spellings.map((s): [string, string] => [s, word]))
)
// Longest first, so "main wheel well" wins over "wheel well". Spaces also match
// a hyphen ("WINDOW-SHADE") and a slash may be spaced ("F / O").
const SPELLINGS = new RegExp(
  '\\b(' +
    [...CANONICAL.keys()]
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/\//g, '\\s?\\/\\s?').replace(/ /g, '[\\s-]+'))
      .join('|') +
    ')\\b',
  'g'
)

export function unifySynonyms(text: string): string {
  return text
    .toLowerCase()
    .replace(SPELLINGS, (m) => CANONICAL.get(m.replace(/\s?\/\s?/g, '/').replace(/[\s-]+/g, ' ')) ?? m)
}
