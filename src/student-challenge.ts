import 'crypto-lab-hidden-bit/experiments/style.css'
import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments'
import { createStreamChallenge } from './stream-challenge'
import { withReading } from './reading'

export const PYTHON_STARTER = `def recover(oracle) -> bytes:
    capture = oracle.capture(None)
    known_plaintext = capture["known_plaintext"]
    known_ciphertext = capture["known_ciphertext"]
    target_ciphertext = capture["target_ciphertext"]
    # TODO: cancel the repeated keystream and return all 32 target bytes.
    _ = known_plaintext, known_ciphertext, target_ciphertext
    return bytes(32)
`

export const PYTHON_REUSE_ATTACK = `def recover(oracle) -> bytes:
    capture = oracle.capture(None)
    keystream = xor(capture["known_plaintext"], capture["known_ciphertext"])
    return xor(capture["target_ciphertext"], keystream)
`

const exercise: StudentExercise<Uint8Array> = {
  id: 'air-stream-reuse',
  label: 'Recover a reused-tuple plaintext',
  description: 'Recover a 32-byte target after the challenger reuses one cellular keystream for a known message and a hidden message.',
  inputHint: 'Return exactly 32 bytes. One capture(None) call reveals the family label, one known plaintext/ciphertext pair, and the target ciphertext.',
  apiHint: 'async function recover(oracle) returns Uint8Array(32); await oracle.capture(null) exactly once.',
  metric: {
    kind: 'recovery',
    explanation: 'Independent trials report exact 32-byte recoveries and a Wilson success interval.',
  },
  card: withReading('challenge', {
    construction: 'SNOW 3G, AES-EEA2 or ZUC-EEA3 with one complete cellular tuple deliberately reused',
    game: 'Recover the exact hidden 32-byte target plaintext from one known pair and its target ciphertext.',
    budget: 'One capture call per trial.',
    predict: 'The XOR cancellation program succeeds exactly in this toy reuse game; a uniform random return succeeds with probability 2^−256.',
  }),
  starter: 'async function recover(_oracle) { return new Uint8Array(32); }',
  python: {
    starter: PYTHON_STARTER,
    apiHint: 'def recover(oracle) -> bytes returns exactly 32 bytes. capture(None) returns family, known_plaintext, known_ciphertext, target_ciphertext, count, bearer and direction; call it exactly once.',
  },
  worked: {
    source: 'async function recover(_oracle) { return new Uint8Array(32); }',
    pythonSource: PYTHON_REUSE_ATTACK,
    title: 'Cancel the known mask and apply it to the target',
    prediction: 'Exact target recovery for all three freshly sampled cellular families.',
    explanation: 'Known plaintext XOR known ciphertext is the repeated keystream. XORing that mask with the target ciphertext returns the target. This demonstrates catastrophic tuple reuse, not a cryptanalytic break of fault-free SNOW 3G, AES or ZUC.',
  },
  createGame: () => createStreamChallenge(),
}

export function mountAirStreamChallenge(panel: HTMLElement): void {
  panel.classList.add('student-workspace')
  panel.setAttribute('aria-label', 'Challenge')
  mountStudentWorkspace(panel, {
    exercises: [exercise],
    kind: 'Recover',
    level: 'Intermediate',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Write a Python reuse attack and measure exact plaintext recovery across all three cellular families.',
    intro: 'A stream cipher hides a message with a one-time mask derived from its key and public tuple. Your program receives one known capture and a second ciphertext made with the same mask, then returns the hidden message. Repeating the game across freshly sampled families shows that the failure comes from reuse rather than one family’s internal design.',
    rules: 'Every trial samples a fresh family, key, COUNT, bearer, direction, known message and target. A malformed call, second capture, wrong return type, exception or timeout fails closed. Success applies only to the deliberately reused-tuple game; it does not say that the underlying ciphers are broken under unique inputs.',
    runtimeHint: 'Every trial receives a fresh Python namespace and game. Python runs in an isolated worker with an external deadline; a timeout terminates it and a later Run starts clean.',
    traceHint: 'The transcript contains only the public family, tuple and capture bytes. It never exports the sampled key or hidden target plaintext.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Predict the mask obtained from the known plaintext and ciphertext.',
        'Recover the target without branching on the sampled family.',
        'Rerun unchanged code and compare fresh run identifiers and family labels.',
        'Explain why unique tuples, not algorithm secrecy, prevent this exact cancellation.',
      ],
      handIn: 'Submit your Python program, prediction, completed run identifier, successes and Wilson interval, plus one paragraph naming every reused tuple field.',
    },
    defaultTrials: 20,
    maxTrials: 100,
    pythonKit: { href: 'air-stream-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'air-stream-reuse-experiment.json',
  })
}
