import {
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments'
import readingList from './reading.json'

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). */
export interface ReadingRecord {
  readonly label: string
  readonly citation: string
  readonly doi: string | null
  readonly catalogId: string | null
  readonly checkedUtc: string
  readonly officialSource?: string
  readonly linkLabel?: string
  readonly noDoiReason?: string
  readonly note: string
}

export const READING_LIST: readonly ReadingRecord[] = readingList

/** The two entries that the Challenge card also cites, found by DOI, with the short name each card link shows. */
const SOURCES = {
  ctr: { doi: '10.6028/NIST.SP.800-38A', short: 'Dworkin (2001)' },
  snow3g: { doi: '10.1007/978-3-319-01854-6_51', short: 'Molina-Gil et al. (2014)' },
} as const

function paperFromList({ doi, short }: { readonly doi: string; readonly short: string }): ReadingPaper {
  const record = READING_LIST.find((entry) => entry.doi === doi)
  if (!record) throw new Error(`The Challenge cites ${doi}, which is not in src/reading.json.`)
  return {
    doi,
    cite: record.citation.replace(/\.$/, ''),
    short,
    library: record.catalogId ?? doi,
    checkedUtc: record.checkedUtc,
  }
}

/** The Challenge card's own sentences. Each is also the "Challenge:" part of that entry's note in src/reading.json. */
export const CARD_NOTES = {
  challenge: [
    { paper: 'ctr', why: 'Appendix B explains why a counter must never be reused under one key: a reused counter repeats the keystream, as in this game.' },
    { paper: 'snow3g', why: 'Describes the SNOW 3G generator, one of the three keystream generators that this game uses.' },
  ],
} as const

const CARD_READING: ReadingData = {
  papers: { ctr: paperFromList(SOURCES.ctr), snow3g: paperFromList(SOURCES.snow3g) },
  exhibits: CARD_NOTES,
  labels: {},
}

export function withReading(id: keyof typeof CARD_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(CARD_READING, id, card)
}
