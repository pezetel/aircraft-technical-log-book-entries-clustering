// The live example on the home page. It runs the same analyzeWatchlist() as the
// full tool, on a dozen invented entries plus whatever the visitor adds.
import { analyzeWatchlist, DEFAULT_THRESHOLDS } from '@/lib/watchlist-analyzer'
import { isRoutineItem } from '@/lib/routine-items'

interface Entry {
  id: number
  ac: string
  ata: string
  text: string
  added?: boolean
}

// Invented examples. Do not replace them with real log book entries.
const SAMPLE: [string, string][] = [
  ['33-11', 'CPT READING LT U/S'],
  ['38-32', 'AFT LAV FLUSH INOP'],
  ['05-51', 'BIRD STRIKE ON RADOME DURING FINAL APPROACH'],
  ['33-11', 'DOME LIGHT COVER CRACKED'],
  ['38-32', 'LAVATORY DOES NOT FLUSH'],
  ['30-31', 'PITOT COVERS REMOVED'],
  ['33-11', 'CAPTAIN READING LIGHT NOT WORKING'],
  ['05-51', 'SUSPECTED BIRDSTRIKE ON TAKE OFF'],
  ['38-32', 'LAV D WASTE BIN FLAP BROKEN'],
  ['33-11', 'CAPT SIDE READING LAMP INOP'],
  ['38-32', 'FLUSHING NOT WORKING IN LAV E'],
  ['05-51', 'BIRD REMAINS FOUND ON LH WING L/E AT WALK AROUND'],
]

const ac = (n: number) => `AC-${String(n).padStart(2, '0')}`
const entries: Entry[] = SAMPLE.map(([ata, text], i) => ({ id: i, ac: ac(i + 1), ata, text }))

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const body = $<HTMLTableSectionElement>('rows')
const status = $('status')
const written = $<HTMLButtonElement>('as-written')
const grouped = $<HTMLButtonElement>('as-grouped')
const rows = new Map<number, HTMLTableRowElement>()
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

let showGroups = calm
let timer = 0

interface Placed {
  entry: Entry
  group: number // 0 = none, -1 = routine
  label: string
}

function cluster(): Placed[] {
  const { watchlist, details } = analyzeWatchlist(
    entries.map((e) => ({
      'AC REG': e.ac,
      'Issue Date': '01-02-2024',
      'ATA Code 2': e.ata,
      Description: e.text,
      'Action Text': '',
    })),
    DEFAULT_THRESHOLDS
  )
  const byEntry = new Map(details.map((d) => [`${d.acReg}|${d.ata4}|${d.description}`, d.clusterId]))
  const info = new Map(watchlist.map((w, i) => [w.clusterId, { n: i + 1, count: w.count, ac: w.uniqueAC }]))
  return entries.map((entry) => {
    const g = info.get(byEntry.get(`${entry.ac}|${entry.ata}|${entry.text}`) ?? '')
    if (g) return { entry, group: g.n, label: `Group ${g.n}: ${g.count} entries, ${g.ac} aircraft` }
    if (isRoutineItem(entry.text)) return { entry, group: -1, label: 'Routine work, set aside' }
    return { entry, group: 0, label: 'No repeat' }
  })
}

function rowFor(entry: Entry): HTMLTableRowElement {
  let tr = rows.get(entry.id)
  if (!tr) {
    tr = document.createElement('tr')
    for (const [cls, text] of [['ac', entry.ac], ['ata', entry.ata], ['text', entry.text], ['group', '']]) {
      const td = document.createElement('td')
      td.className = cls
      td.textContent = text
      tr.append(td)
    }
    if (entry.added) tr.classList.add('added')
    rows.set(entry.id, tr)
  }
  return tr
}

function render(animate: boolean): Placed[] {
  const placed = cluster()
  const rank = (p: Placed) => (p.group > 0 ? p.group : p.group === 0 ? 1000 : 2000)
  const order = showGroups ? [...placed].sort((a, b) => rank(a) - rank(b) || a.entry.id - b.entry.id) : placed

  const before = new Map([...rows].map(([id, tr]) => [id, tr.getBoundingClientRect().top]))
  for (const p of order) {
    const tr = rowFor(p.entry)
    tr.dataset.group = !showGroups ? '' : p.group > 0 ? String(((p.group - 1) % 4) + 1) : p.group < 0 ? 'routine' : 'none'
    tr.lastElementChild!.textContent = showGroups ? p.label : ''
    body.append(tr)
  }
  if (animate && !calm) {
    for (const [id, top] of before) {
      const tr = rows.get(id)!
      const shift = top - tr.getBoundingClientRect().top
      if (Math.abs(shift) > 1)
        tr.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], {
          duration: 650,
          easing: 'cubic-bezier(.2,.7,.2,1)',
        })
    }
  }
  written.setAttribute('aria-pressed', String(!showGroups))
  grouped.setAttribute('aria-pressed', String(showGroups))
  return placed
}

function show(groups: boolean) {
  window.clearTimeout(timer)
  showGroups = groups
  render(true)
}

written.addEventListener('click', () => show(false))
grouped.addEventListener('click', () => show(true))

$<HTMLFormElement>('add').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = $<HTMLInputElement>('entry')
  const text = input.value.trim().replace(/\s+/g, ' ').toUpperCase()
  if (!text) {
    status.textContent = 'Type a write-up first, for example CAPT READING LAMP INOP.'
    input.focus()
    return
  }
  if (entries.length >= 40) {
    status.textContent = 'This example holds 40 entries. Open the analyzer to work with a full file.'
    return
  }
  window.clearTimeout(timer)
  const entry: Entry = { id: entries.length, ac: ac(entries.length + 1), ata: $<HTMLSelectElement>('ata').value, text, added: true }
  entries.push(entry)
  showGroups = true
  const me = render(true).find((p) => p.entry === entry)!
  status.textContent =
    me.group > 0
      ? `${text}: joined ${me.label.toLowerCase()}.`
      : me.group < 0
        ? `${text}: recognised as routine work and set aside.`
        : `${text}: no repeat yet. A group needs at least 3 similar entries from 2 aircraft.`
  input.value = ''
})

render(false)
// One move on load: the page opens on the raw log, then sorts itself.
if (!calm) timer = window.setTimeout(() => show(true), 1400)
