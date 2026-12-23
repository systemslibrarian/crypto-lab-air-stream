import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CARD_NOTES, READING_LIST } from './reading'

const expected = [
  ['ARX-2208.06593v1', '10.1007/978-3-319-01854-6_51'],
  ['CL19860', '10.1007/978-3-642-17650-0_13'],
  ['CL11473', '10.6028/NIST.SP.800-38A'],
  ['CL24576', '10.1109/SP.2019.00006'],
  ['EP2012-0425', '10.1007/978-3-642-34704-7_20'],
  ['TP067', '10.1145/1180405.1180435'],
  ['CL2081', '10.46586/tosc.v2019.i3.1-42'],
  ['EP2021-1439', 'https://eprint.iacr.org/2021/1439'],
] as const

/** The check date of each entry, in the same order: 2026-12-13 for the five original sources, 2026-12-23 for the three papers added later. */
const checkedDates = ['2026-12-13', '2026-12-23', '2026-12-13', '2026-12-23', '2026-12-13', '2026-12-23', '2026-12-13', '2026-12-13']

/** How a note in src/reading.json names an exhibit, and that exhibit's id on the page. */
const exhibitIds: Readonly<Record<string, string>> = {
  'Pane 1 — the three families': 'families',
  'Pane 2 — the mechanism': 'mechanism',
  'Pane 3 — reuse and evolution': 'evolution',
  Challenge: 'challenge',
}

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const generatedSection = page.slice(
  page.indexOf('<!-- BEGIN GENERATED FURTHER READING -->'),
  page.indexOf('<!-- END GENERATED FURTHER READING -->'),
)

describe('Further reading data', () => {
  it('pins the eight reviewed sources and their verified identifiers in order', () => {
    expect(READING_LIST).toHaveLength(expected.length)
    expect(READING_LIST.map((record) => [record.catalogId, record.doi ?? record.officialSource])).toEqual(expected)
    expect(READING_LIST.map((record) => record.checkedUtc)).toEqual(checkedDates)
  })

  it('names only existing exhibits and keeps DOI fractions out of card-note prose', () => {
    const source = readFileSync(new URL('./main.ts', import.meta.url), 'utf8')
    const named = new Set<string>()
    for (const { note } of READING_LIST) {
      const labels = Array.from(note.matchAll(/(?:^|\. )(Pane \d[^:.]*|Challenge): /g), (match) => match[1])
      expect(labels.length).toBeGreaterThan(0)
      for (const label of labels) {
        expect(Object.keys(exhibitIds)).toContain(label)
        named.add(exhibitIds[label])
      }
      expect(note).not.toMatch(/\d+\.\d+/)
    }
    expect([...named].sort()).toEqual(Object.values(exhibitIds).sort())
    for (const id of named) expect(source).toContain(`id="${id}"`)
    // Each sentence on the Challenge card is also the "Challenge:" part of a Further reading note.
    for (const { why } of CARD_NOTES.challenge) {
      expect(why).not.toMatch(/\d+\.\d+/)
      expect(READING_LIST.filter((record) => record.note.endsWith(`Challenge: ${why}`))).toHaveLength(1)
    }
  })

  it('renders visible DOI text that exactly matches each DOI href', () => {
    expect(generatedSection).toContain('Further reading')
    for (const record of READING_LIST) {
      if (record.doi) expect(generatedSection).toContain(`href="https://doi.org/${record.doi}" target="_blank" rel="noopener noreferrer">doi:${record.doi}</a>`)
      else expect(generatedSection).toContain(`href="${record.officialSource}" target="_blank" rel="noopener noreferrer">Official source (no DOI)</a>`)
    }
  })
})
