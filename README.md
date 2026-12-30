# Aircraft technical log book entries clustering

**Watchlist Analyzer groups free-text write-ups that describe the same fault, to find repetitive defects across a fleet.**

Website and live example: <https://pezetel.github.io/aircraft-technical-log-book-entries-clustering/>

Crews and technicians describe one defect in many ways: with abbreviations, typos and a different word order every time. Watchlist Analyzer reads an Excel export of technical logbook entries, groups the entries that describe the same defect within each 4-digit ATA chapter, and lists the groups that repeat across the fleet.

- **No AI model at run time.** Groups come from text similarity (TF-IDF, cosine similarity, clustering) and a small set of readable rules.
- **Repeatable.** The same file always gives the same result.
- **Private.** The workbook is processed in the browser and is never uploaded.
- **Fast.** A file with several thousand entries takes a few seconds.
- **Portable.** It also ships as one offline HTML file that opens with a double-click.

## What it is for

- **Technical log book entries classification and clustering:** sorts thousands of free-text entries into defect groups by ATA chapter.
- **Repetitive defect detection:** shows which defects keep coming back, and on how many aircraft.
- **Fleet watchlist:** gives maintenance control, CAMO and reliability teams a list to review, including repeats that rate-based reliability alerts may not flag.

## Example

These invented entries share an ATA chapter. The first three end up in one group; the fourth describes a different defect and stays out.

| Entry | Group |
|---|---|
| `CPT READING LT U/S` | Captain reading light |
| `CAPTAIN READING LIGHT NOT WORKING` | Captain reading light |
| `CAPT SIDE READING LAMP INOP` | Captain reading light |
| `DOME LIGHT COVER CRACKED` | none |

## Quick start

**In the browser:** open the [analyzer](https://pezetel.github.io/aircraft-technical-log-book-entries-clustering/watchlist-analyzer.html), choose your Excel file and click **Start Analysis**. The file is read inside the browser tab and is never uploaded.

**Offline:** download [`docs/watchlist-analyzer.html`](docs/watchlist-analyzer.html) and open it in Chrome or Edge. It is one self-contained file: nothing to install, no internet connection needed.

**Build it yourself** (Node.js 18 or later):

```bash
npm install
npm run build
```

This rebuilds the analyzer and the website into `docs/`.

## Input

An `.xlsx`, `.xlsm` or `.xls` workbook. The first sheet is read, and columns are recognised by their header.

| Column | Header contains, for example | Required |
|---|---|---|
| Aircraft | `AC Reg`, `Tail`, `Aircraft` | Yes |
| ATA chapter | `ATA Code 2`, `ATA` | Yes |
| Issue date | `Issue Date`, `Date`, `Opened` | Yes |
| Description | `Description`, `Defect`, `Write-up` | Yes |
| Action text | `Action Text`, `Corrective`, `Rectification` | No, but recommended |

Entries without a 4-digit ATA code (such as `38-32`) are skipped.

## How it works

Every entry passes through six layers. Entries are only compared with others in the same 4-digit ATA chapter.

| # | Layer | Method |
|---|---|---|
| 1 | Set routine work aside | Rule-based filter |
| 2 | Simplify the text | Synonym list, Porter stemmer |
| 3 | Check exception rules | Rule-based topics |
| 4 | Measure similarity | TF-IDF, cosine similarity |
| 5 | Form groups | Coherence clustering (medoid) |
| 6 | Tidy up | Nearest neighbours, group merge |

1. **Set routine work aside.** Pitot covers, gear pins, oil servicing, tyre wear and window or fuselage washing are not defects, so they leave the list. An entry that also names a fault stays. The results screen shows how many entries were set aside.
2. **Simplify the text.** Synonyms, abbreviations and common typos become one word. Seat numbers and phrases such as "not working" or "U/S" are ignored, because they do not say which part is affected. The text shown on screen and in Excel is never changed.
3. **Check exception rules.** Where wording misleads, a fixed rule names the topic. In ATA 05-51, for example, every bird strike belongs together no matter where or when it happened.
4. **Measure similarity.** Distinctive words weigh more than common ones, and the description counts twice as much as the action text. Each pair of entries gets a score from 0 to 1.
5. **Form groups.** The entry with the most similar neighbours becomes the centre (the medoid). Entries scoring 0.40 or higher against it join the group, and the step repeats with the rest. Every member has to be close to the centre, so groups do not grow in a chain.
6. **Tidy up.** An entry left just outside returns to a group if it averages 0.50 or more against its three closest members. A group of up to 5 entries joins the most similar group in its chapter if the two score 0.35 or higher.

A group is listed when it has **at least 3 entries** from **at least 2 aircraft**.

## Results

- **Results** lists one group per row: ATA, number of entries, number of aircraft, date range, a representative entry and similarity scores. It opens with Min Count 3, Min Mean Sim 30% and Min TopK Sim 30%. The two similarity filters do not hide groups made by a fixed rule. **Clear Filters** shows everything.
- **Details** shows every entry in a group.
- **Download Excel** saves all groups, whatever the filters show, in two sheets: `WATCHLIST` (one row per group) and `DETAILS` (one row per entry, linked by Cluster ID).

| Score | Meaning |
|---|---|
| Mean similarity | Average similarity over all pairs of entries in the group |
| TopK similarity | Average similarity of the central entry to its 3 closest members |
| Quality | High from 40% mean similarity, Med from 30%, Low below that |

A **Low** label is about wording, not correctness: groups made by a rule often score low because their entries are written so differently.

## Settings

The **Threshold Config** tab changes the main limits.

| Setting | Default | Effect of raising it |
|---|---|---|
| Coherence Radius | 0.40 | Tighter groups, fewer entries grouped |
| Min Mean Similarity | 0.20 | Drops the loosest groups |
| Min Cluster Size | 3 | Drops small groups |
| Min Unique Aircraft | 2 | Keeps only wider fleet repeats |

Coherence is the recommended engine. Average-Link, Ensemble, TF-IDF (DBSCAN) and Connected Components can be selected for comparison.

## Limits

- The program compares words; it does not understand meaning. An engineer should review the list.
- A group can pick up a stray entry, and one defect can split into two groups when the wording is very different.
- An entry filed under the wrong ATA chapter is compared with the wrong neighbours.
- A defect that repeats on a single aircraft is not listed.

## Project structure

```
lib/
  watchlist-analyzer.ts       Clustering, topic rules and acceptance checks
  text-processing.ts          Text clean-up, stemming, TF-IDF
  synonyms.ts                 Fleet-wide list of synonyms and typos
  routine-items.ts            Routine work that is set aside
  chapter-families.ts         Exception rules for specific ATA chapters
  excel-export.ts             Excel output
components/                   Upload, settings, results and details screens
analyzer/                     Source and build script of the analyzer page
site/                         Source and build script of the website
docs/                         Built files, served by GitHub Pages
```

Built with TypeScript, React, Tailwind CSS and SheetJS. The website uses the B612 typeface (SIL Open Font License, see `docs/fonts/LICENSE.txt`).

## Data

This repository contains no maintenance data and no aircraft registrations. Please keep it that way: do not commit workbooks, exports or screenshots with real entries.

## Contact

Questions or ideas? [Message me on LinkedIn](https://www.linkedin.com/in/murat-yigit/), or [open an issue on GitHub](https://github.com/pezetel/aircraft-technical-log-book-entries-clustering/issues). Issues are public, so please leave out real log book entries and aircraft registrations.
