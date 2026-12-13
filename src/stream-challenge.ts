import {
  createBudgetedGame,
  readBytes,
  type StudentGame,
} from 'crypto-lab-hidden-bit/experiments'
import { runFamilies, type CellularInputs, type FamilyId } from './core/families'

export const TARGET_BYTES = 32
export const CAPTURE_BUDGET = 1
const FAMILIES: readonly FamilyId[] = ['snow', 'aes', 'zuc']

export interface StreamChallengePlatform {
  randomBytes(length: number): Uint8Array
}

const webPlatform: StreamChallengePlatform = {
  randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
}

function fresh(platform: StreamChallengePlatform, length: number): Uint8Array {
  const value = platform.randomBytes(length)
  if (!(value instanceof Uint8Array) || value.length !== length) {
    throw new Error('Random source returned an invalid byte string.')
  }
  return value.slice()
}

function chooseFamily(platform: StreamChallengePlatform): FamilyId {
  for (let attempt = 0; attempt < 1_024; attempt += 1) {
    const value = fresh(platform, 1)[0]!
    if (value < 255) return FAMILIES[value % FAMILIES.length]!
  }
  throw new Error('Random source did not produce an unbiased family choice.')
}

function uint32(bytes: Uint8Array): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0)
}

function xor(left: Uint8Array, right: Uint8Array): Uint8Array {
  if (left.length !== right.length) throw new Error('XOR inputs must have the same length.')
  return left.map((byte, index) => byte ^ right[index]!)
}

/**
 * One fresh two-time-pad recovery game over the lab's authoritative SNOW 3G,
 * AES-EEA2 or ZUC-EEA3 implementation. Only copied public capture fields cross
 * the Worker boundary; the target plaintext remains private until judgement.
 */
export async function createStreamChallenge(
  platform: StreamChallengePlatform = webPlatform,
): Promise<StudentGame<Uint8Array>> {
  const family = chooseFamily(platform)
  const key = fresh(platform, 16)
  const count = uint32(fresh(platform, 4))
  const bearer = fresh(platform, 1)[0]! & 31
  const direction = (fresh(platform, 1)[0]! & 1) as 0 | 1
  const knownPlaintext = fresh(platform, TARGET_BYTES)
  const targetPlaintext = fresh(platform, TARGET_BYTES)
  const inputs: CellularInputs = { key, count, bearer, direction, byteLength: TARGET_BYTES }
  const run = await runFamilies(inputs)
  if (!run.ok) throw new Error(`The cellular family could not initialize: ${run.error}`)
  const output = run.outputs.find((candidate) => candidate.id === family)
  if (!output) throw new Error('The selected cellular family produced no keystream.')
  const knownCiphertext = xor(knownPlaintext, output.bytes)
  const targetCiphertext = xor(targetPlaintext, output.bytes)
  let captured = false

  return createBudgetedGame({
    budget: CAPTURE_BUDGET,
    methods: {
      capture: {
        counted: true,
        run(argument) {
          if (argument !== null) throw new TypeError('Call capture(None).')
          captured = true
          return {
            family,
            known_plaintext: knownPlaintext.slice(),
            known_ciphertext: knownCiphertext.slice(),
            target_ciphertext: targetCiphertext.slice(),
            count,
            bearer,
            direction,
          }
        },
      },
    },
    parseResult(raw) {
      if (!(raw instanceof Uint8Array)) {
        throw new TypeError('recover(oracle) must return bytes, not text, a number or a list.')
      }
      return readBytes(raw, 'recover(oracle)', { exact: TARGET_BYTES })
    },
    judge(candidate) {
      if (!captured) {
        return {
          won: false,
          title: 'Capture not requested',
          detail: 'Call capture(None) once before returning the target plaintext.',
          record: { family, captured: false },
        }
      }
      const won = candidate.length === targetPlaintext.length && candidate.every((byte, index) => byte === targetPlaintext[index])
      return {
        won,
        title: won ? 'Target plaintext recovered' : 'Recovered bytes rejected',
        detail: won
          ? 'The 32 returned bytes exactly match the hidden target encrypted under the reused cellular tuple.'
          : 'The returned bytes do not match the hidden 32-byte target plaintext.',
        record: { family, captured: true },
      }
    },
  })
}
