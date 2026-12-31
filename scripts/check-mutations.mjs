// Run only from a committed, clean baseline. Each source mutation must build,
// change the production artifact, fail its named assertion, restore exactly,
// and pass its owner again before the next case starts.
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const build = ['npm', ['run', 'build']]
const unit = (title) => ['npx', ['vitest', 'run', '-t', title]]

function run([command, args]) {
  return spawnSync(command, args, { cwd: root, encoding: 'utf8', env: { ...process.env, CI: '1' } })
}

function pass(command, label) {
  if (command === build) rmSync('dist', { recursive: true, force: true })
  const result = run(command)
  if (result.status !== 0) throw new Error(`${label}\n${result.stdout}\n${result.stderr}`)
  return result
}

function artifactHash() {
  const hash = createHash('sha256')
  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) walk(path)
      else {
        hash.update(path)
        hash.update(readFileSync(path))
      }
    }
  }
  walk('dist')
  return hash.digest('hex')
}

const cases = [
  {
    name: 'family sampler is pinned to SNOW',
    before: 'return FAMILIES[value % FAMILIES.length]!',
    after: 'return FAMILIES[value % 1]!',
    command: unit('reproduces the independent aes fixture'),
    owningTests: ['reproduces the independent aes fixture and recovers the exact target'],
  },
  {
    name: 'target reuses the known plaintext',
    before: 'const targetPlaintext = fresh(platform, TARGET_BYTES)',
    after: 'const targetPlaintext = knownPlaintext.slice()',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'known ciphertext omits the keystream',
    before: 'const knownCiphertext = xor(knownPlaintext, output.bytes)',
    after: 'const knownCiphertext = knownPlaintext.slice()',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'target ciphertext uses the known ciphertext as its mask',
    before: 'const targetCiphertext = xor(targetPlaintext, output.bytes)',
    after: 'const targetCiphertext = xor(targetPlaintext, knownCiphertext)',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'capture accepts a numeric argument',
    before: "if (argument !== null) throw new TypeError('Call capture(None).')",
    after: "if (argument !== null && typeof argument !== 'number') throw new TypeError('Call capture(None).')",
    command: unit('rejects invalid calls'),
    owningTests: ['rejects invalid calls, wrong return schemas and a second capture by actual cause'],
  },
  {
    name: 'capture budget allows a second call',
    before: 'export const CAPTURE_BUDGET = 1',
    after: 'export const CAPTURE_BUDGET = 2',
    command: unit('rejects invalid calls'),
    owningTests: ['rejects invalid calls, wrong return schemas and a second capture by actual cause'],
  },
  {
    name: 'array results are accepted as Python bytes',
    before: 'if (!(raw instanceof Uint8Array)) {',
    after: 'if (!(raw instanceof Uint8Array) && !Array.isArray(raw)) {',
    command: unit('rejects invalid calls'),
    owningTests: ['rejects invalid calls, wrong return schemas and a second capture by actual cause'],
  },
  {
    name: 'checker requires thirty-one bytes',
    before: "return readBytes(raw, 'recover(oracle)', { exact: TARGET_BYTES })",
    after: "return readBytes(raw, 'recover(oracle)', { exact: TARGET_BYTES - 1 })",
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'complete captures are reported missing',
    before: 'if (!captured) {',
    after: 'if (captured) {',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'last target byte is ignored',
    before: 'candidate.every((byte, index) => byte === targetPlaintext[index])',
    after: 'candidate.subarray(0, candidate.length - 1).every((byte, index) => byte === targetPlaintext[index])',
    command: unit('does not award a missing capture'),
    owningTests: ['does not award a missing capture or a random 32-byte return'],
  },
  {
    name: 'web platform draws zero bytes',
    before: 'randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),',
    after: 'randomBytes: (length) => new Uint8Array(length),',
    command: unit('two default games draw different secrets'),
    owningTests: ['two default games draw different secrets'],
  },
  {
    name: 'capture sends zero bytes as the target ciphertext',
    before: 'target_ciphertext: targetCiphertext.slice(),',
    after: 'target_ciphertext: new Uint8Array(targetCiphertext.length),',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'capture also returns the target plaintext',
    before: '            count,\n            bearer,\n            direction,\n',
    after: '            count,\n            bearer,\n            direction,\n            target_plaintext: targetPlaintext.slice(),\n',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'a capture is never recorded',
    before: 'captured = true',
    after: 'captured = false',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'capture is not required',
    before: 'if (!captured) {',
    after: 'if (!captured && candidate.length < 0) {',
    command: unit('does not award a missing capture'),
    owningTests: ['does not award a missing capture or a random 32-byte return'],
  },
  {
    name: 'bearer keeps only four bits',
    before: 'fresh(platform, 1)[0]! & 31',
    after: 'fresh(platform, 1)[0]! & 15',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'direction is always zero',
    before: '(fresh(platform, 1)[0]! & 1) as 0 | 1',
    after: '(fresh(platform, 1)[0]! & 0) as 0 | 1',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
  {
    name: 'record also carries the target plaintext',
    before: 'record: { family, captured: true },',
    after: 'record: { family, captured: true, target: String(targetPlaintext) } as unknown as { family: FamilyId, captured: true },',
    command: unit('reproduces the independent snow fixture'),
    owningTests: ['reproduces the independent snow fixture and recovers the exact target'],
  },
]

const sourceFile = 'src/stream-challenge.ts'
if (spawnSync('git', ['diff', '--exit-code', 'HEAD', '--', sourceFile, 'src', 'e2e', 'scripts'], { encoding: 'utf8' }).status !== 0) {
  throw new Error('Commit source before mutation checks.')
}

pass(build, 'baseline build')
const baseline = artifactHash()
const evidence = []
mkdirSync('mutation-logs', { recursive: true })

for (const testCase of cases) {
  pass(testCase.command, `${testCase.name}: baseline test`)
  const original = readFileSync(sourceFile, 'utf8')
  let mutant
  try {
    if (original.split(testCase.before).length !== 2) throw new Error(`${testCase.name}: expected one source anchor`)
    writeFileSync(sourceFile, original.replace(testCase.before, testCase.after))
    const diff = spawnSync('git', ['diff', '--', sourceFile], { encoding: 'utf8' }).stdout
    if (!diff.trim()) throw new Error(`${testCase.name}: empty mutation`)
    pass(build, `${testCase.name}: mutant build`)
    mutant = artifactHash()
    if (mutant === baseline) throw new Error(`${testCase.name}: production artifact did not change`)
    const result = run(testCase.command)
    const output = (result.stdout + result.stderr).replace(/\x1b\[[0-9;]*m/g, '')
    writeFileSync(`mutation-logs/${testCase.name.replaceAll(' ', '-')}.log`, output)
    if (result.status === 0 || !/expect\(|AssertionError|Error: expect/.test(output)) {
      throw new Error(`${testCase.name}: no assertion kill\n${output}`)
    }
    evidence.push({
      name: testCase.name,
      sourceDiff: diff,
      baseline,
      mutant,
      owningTests: testCase.owningTests,
      failedTests: output.split('\n').filter((line) => /^\s*(?:FAIL\s|[✘×]\s)/.test(line)),
      assertionFailure: true,
      retries: 0,
    })
  } finally {
    writeFileSync(sourceFile, original)
    pass(build, `${testCase.name}: restore build`)
    if (artifactHash() !== baseline) throw new Error(`${testCase.name}: restored artifact differs`)
    pass(testCase.command, `${testCase.name}: restored test`)
  }
  evidence.at(-1).restoredGreen = true
  writeFileSync('mutation-evidence.json', JSON.stringify(evidence, null, 2) + '\n')
  console.log(`${testCase.name}: killed; exact artifact restored; owning test green`)
}

console.log(`${evidence.length} of ${cases.length} killed`)
