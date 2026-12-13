import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import fixture from '../python/fixtures/capture.json'
import { bytesToHex, hexToBytes } from './core/bytes'
import { createStreamChallenge, type StreamChallengePlatform } from './stream-challenge'
import { PYTHON_REUSE_ATTACK, PYTHON_STARTER } from './student-challenge'

function xor(left: Uint8Array, right: Uint8Array): Uint8Array {
  return left.map((byte, index) => byte ^ right[index]!)
}

function fixturePlatform(familyIndex: number): StreamChallengePlatform {
  const values = [
    Uint8Array.of(familyIndex),
    hexToBytes(fixture.key),
    Uint8Array.from([0x12, 0x34, 0x56, 0x78]),
    Uint8Array.of(fixture.bearer),
    Uint8Array.of(fixture.direction),
    hexToBytes(fixture.known_plaintext),
    hexToBytes(fixture.target_plaintext),
  ]
  return {
    randomBytes(length) {
      const next = values.shift()
      if (!next || next.length !== length) throw new Error('Unexpected deterministic random request.')
      return next
    },
  }
}

describe('Air Stream reuse Challenge', () => {
  it('keeps the browser starter and solution identical to the downloadable kit', () => {
    expect(PYTHON_STARTER).toBe(readFileSync(new URL('../python/starters/recover.py', import.meta.url), 'utf8'))
    expect(PYTHON_REUSE_ATTACK).toBe(readFileSync(new URL('../python/solutions/recover_reuse.py', import.meta.url), 'utf8'))
  })

  for (const [familyIndex, family] of ['snow', 'aes', 'zuc'].entries()) {
    it(`reproduces the independent ${family} fixture and recovers the exact target`, async () => {
      const game = await createStreamChallenge(fixturePlatform(familyIndex))
      const capture = await game.oracles.capture!(null) as unknown as {
        family: string
        known_plaintext: Uint8Array
        known_ciphertext: Uint8Array
        target_ciphertext: Uint8Array
      }
      const expected = fixture.families[family as keyof typeof fixture.families]
      expect(capture.family).toBe(family)
      expect(bytesToHex(capture.known_ciphertext)).toBe(expected.known_ciphertext)
      expect(bytesToHex(capture.target_ciphertext)).toBe(expected.target_ciphertext)
      expect(bytesToHex(xor(capture.known_plaintext, capture.known_ciphertext))).toBe(expected.stream)
      const recovered = xor(capture.target_ciphertext, xor(capture.known_plaintext, capture.known_ciphertext))
      let parsed: Uint8Array | undefined
      expect(() => { parsed = game.parseResult(recovered) }).not.toThrow()
      await expect(game.finish(parsed!)).resolves.toMatchObject({
        won: true,
        title: 'Target plaintext recovered',
        record: { family, captured: true },
      })
    })
  }

  it('rejects invalid calls, wrong return schemas and a second capture by actual cause', async () => {
    const invalidArgument = await createStreamChallenge(fixturePlatform(0))
    await expect(invalidArgument.oracles.capture!(0)).rejects.toThrow('Call capture(None)')

    const duplicate = await createStreamChallenge(fixturePlatform(1))
    await duplicate.oracles.capture!(null)
    await expect(duplicate.oracles.capture!(null)).rejects.toThrow('Over budget')

    const game = await createStreamChallenge(fixturePlatform(2))
    expect(() => game.parseResult('text')).toThrow('must return bytes')
    expect(() => game.parseResult(new Uint8Array(31))).toThrow('exactly 32 bytes')
    expect(() => game.parseResult(Array(32).fill(0))).toThrow('must return bytes')
  })

  it('does not award a missing capture or a random 32-byte return', async () => {
    const missing = await createStreamChallenge(fixturePlatform(0))
    await expect(missing.finish(new Uint8Array(32))).resolves.toMatchObject({ won: false, title: 'Capture not requested' })

    const random = await createStreamChallenge(fixturePlatform(0))
    await random.oracles.capture!(null)
    await expect(random.finish(new Uint8Array(32))).resolves.toMatchObject({ won: false, title: 'Recovered bytes rejected' })

    const nearMiss = await createStreamChallenge(fixturePlatform(2))
    const capture = await nearMiss.oracles.capture!(null) as unknown as {
      known_plaintext: Uint8Array
      known_ciphertext: Uint8Array
      target_ciphertext: Uint8Array
    }
    const candidate = xor(capture.target_ciphertext, xor(capture.known_plaintext, capture.known_ciphertext))
    candidate[candidate.length - 1] ^= 1
    await expect(nearMiss.finish(candidate)).resolves.toMatchObject({ won: false, title: 'Recovered bytes rejected' })
  })

  it('samples a family, key, full tuple, known message and target separately', async () => {
    const sizes = [1, 16, 4, 1, 1, 32, 32]
    const randomBytes = vi.fn((length: number) => {
      const expected = sizes[randomBytes.mock.calls.length - 1]
      expect(length).toBe(expected)
      return new Uint8Array(length)
    })
    await createStreamChallenge({ randomBytes })
    expect(randomBytes.mock.calls.map(([length]) => length)).toEqual(sizes)
  })
})
