import {
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments'

/** Relevant sections were read from the catalog copies before these notes were
 * written. DOI metadata was verified with Crossref on 13 December 2026. */
export const READING_DATA = {
  papers: {
    snow3g: {
      doi: '10.1007/978-3-319-01854-6_51',
      cite: 'J. Molina-Gil, P. Caballero-Gil, C. Caballero-Gil and Amparo Fúster-Sabater, “Analysis and Implementation of the SNOW 3G Generator Used in 4G/LTE Systems,” Advances in Intelligent Systems and Computing, 2014, pp. 499–508',
      short: 'Molina-Gil et al. (2014)',
      library: 'ARX-2208.06593v1',
      checkedUtc: '2026-12-13',
    },
    ctr: {
      doi: '10.6028/NIST.SP.800-38A',
      cite: 'M J Dworkin, “Recommendation for Block Cipher Modes of Operation: Methods and Techniques,” NIST Special Publication 800-38A, 2001',
      short: 'Dworkin (2001)',
      library: 'CL11473',
      checkedUtc: '2026-12-13',
    },
    zucTiming: {
      doi: '10.1007/978-3-642-34704-7_20',
      cite: 'Gautham Sekar, “The Stream Cipher Core of the 3GPP Encryption Standard 128-EEA3: Timing Attacks and Countermeasures,” Lecture Notes in Computer Science, 2012, pp. 269–288',
      short: 'Sekar (2012)',
      library: 'EP2012-0425',
      checkedUtc: '2026-12-13',
    },
    snowV: {
      doi: '10.46586/tosc.v2019.i3.1-42',
      cite: 'Patrik Ekdahl, Thomas Johansson, Alexander Maximov and Jing Yang, “A new SNOW stream cipher called SNOW-V,” IACR Transactions on Symmetric Cryptology, 2019, pp. 1–42',
      short: 'Ekdahl et al. (2019)',
      library: 'CL2081',
      checkedUtc: '2026-12-13',
    },
    zuc256: {
      url: 'https://eprint.iacr.org/2021/1439',
      cite: 'ZUC Design Team, “An Addendum to the ZUC-256 Stream Cipher,” IACR Cryptology ePrint Archive, Report 2021/1439, 2021',
      short: 'ZUC Design Team (2021)',
      library: 'EP2021-1439',
      checkedUtc: '2026-12-13',
    },
  },
  exhibits: {
    families: [
      { paper: 'snow3g', why: 'Sections 2–3 give the 16-stage LFSR, three-register FSM and implementation structure shown in the SNOW 3G family card.' },
      { paper: 'ctr', why: 'The counter-mode section and Appendix B define counter-block encryption and the uniqueness condition illustrated by the AES-EEA2 path.' },
      { paper: 'zucTiming', why: 'The paper analyzes the ZUC core and explains why table-indexed code needs a side-channel review beyond known-answer agreement.' },
    ],
    mechanism: [
      { paper: 'snow3g', why: 'The generator description identifies the exact LFSR/FSM state and word operation exposed by the live clock.' },
      { paper: 'zucTiming', why: 'The implementation analysis supplies the timing boundary attached to the hand-written ZUC mechanism.' },
    ],
    evolution: [
      { paper: 'snowV', why: 'The design paper defines SNOW-V and its implementation goals; this lab cites it only in the fenced, non-executable successor panel.' },
      { paper: 'zuc256', why: 'Sections 2–3 specify the revised ZUC-256 initialization and its analysis; the lab does not claim to execute or conformance-test it.' },
    ],
    challenge: [
      { paper: 'ctr', why: 'Appendix B explains why reusing a counter under one key repeats a mask, the same XOR mechanism measured by this recovery game.' },
      { paper: 'snow3g', why: 'The SNOW 3G generator structure identifies the family whose repeated tuple supplies one of the Challenge’s three real keystream paths.' },
    ],
  },
  labels: {
    families: 'Pane 1 — the three families',
    mechanism: 'Pane 2 — the mechanism',
    evolution: 'Pane 3 — reuse and evolution',
    challenge: 'Challenge',
  },
} as const satisfies ReadingData

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card)
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA)
}
