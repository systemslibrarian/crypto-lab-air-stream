import 'crypto-lab-hidden-bit/experiments/style.css'
import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments'
import { createStreamChallenge } from './stream-challenge'
import { withReading } from './reading'

export const PYTHON_STARTER = `def recover(oracle) -> bytes:
    capture = oracle.capture(None)  # one call per game
    known_plaintext = capture["known_plaintext"]      # 32 bytes you know
    known_ciphertext = capture["known_ciphertext"]    # those bytes, encrypted
    target_ciphertext = capture["target_ciphertext"]  # the hidden bytes, encrypted
    print("family:", capture["family"])
    # TODO: use these three values to find the 32-byte target plaintext.
    return bytes(32)  # placeholder: 32 zero bytes
`

export const PYTHON_REUSE_ATTACK = `def recover(oracle) -> bytes:
    capture = oracle.capture(None)
    # known_ciphertext = known_plaintext XOR keystream,
    # so XORing the known pair leaves only the keystream.
    keystream = xor(capture["known_plaintext"], capture["known_ciphertext"])
    # The target used the same keystream, so XOR removes it again.
    return xor(capture["target_ciphertext"], keystream)
`

const exercise: StudentExercise<Uint8Array> = {
  id: 'air-stream-reuse',
  label: 'Recover a message from a reused keystream',
  description: 'The game encrypts a known message and a hidden 32-byte target message with the same keystream. Return the target message.',
  inputHint: 'Return exactly 32 bytes. One capture(None) call gives the family, COUNT, bearer, direction, the known plaintext with its ciphertext, and the target ciphertext.',
  apiHint: 'async function recover(oracle) returns Uint8Array(32); await oracle.capture(null) exactly once.',
  metric: {
    kind: 'recovery',
    explanation: 'A game is a win only when all 32 returned bytes equal the hidden target plaintext. The success rate is the share of games that you win.',
  },
  card: withReading('challenge', {
    construction: 'SNOW 3G (128-EEA1), AES-CTR (128-EEA2) or ZUC (128-EEA3), with the same key, COUNT, bearer and direction used for two messages.',
    game: 'One capture(None) call gives a known 32-byte plaintext with its ciphertext, and the ciphertext of a hidden 32-byte target plaintext. Return the target plaintext.',
    budget: 'One capture(None) call per game.',
    predict: 'How often can a program that returns 32 random bytes win? How often can a program that uses the known plaintext win?',
  }),
  starter: 'async function recover(_oracle) { return new Uint8Array(32); }',
  python: {
    starter: PYTHON_STARTER,
    apiHint: 'def recover(oracle) -> bytes must return exactly 32 bytes. oracle.capture(None) returns a dict with family, known_plaintext, known_ciphertext, target_ciphertext (32 bytes each), count, bearer and direction. Call it once.',
  },
  worked: {
    source: 'async function recover(_oracle) { return new Uint8Array(32); }',
    pythonSource: PYTHON_REUSE_ATTACK,
    title: 'Find the keystream from the known pair, then remove it from the target',
    prediction: 'Every game is a win (100%), whatever family the game picks. A program that returns 32 random bytes wins with probability 2^-256, so in practice never.',
    explanation: 'The known ciphertext is the known plaintext XOR the keystream, so XORing the two gives the keystream. The target used the same keystream, so the target ciphertext XOR the keystream gives the target plaintext. The fix is to never use the same key, COUNT, bearer and direction twice: then every message gets a different keystream, and a known pair tells you nothing about another message. This shows that reuse is unsafe; it does not break SNOW 3G, AES or ZUC.',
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
    goal: 'Write a Python program that finds a hidden message when the same keystream encrypts two messages, and measure how often it works.',
    intro: 'A stream cipher encrypts a message by XORing it with a keystream. The keystream depends only on the key, COUNT, bearer and direction, so the same four values always give the same keystream. In this game the same four values encrypt a known message and a hidden target message, and your program must return the target. Each game picks SNOW 3G, AES-CTR or ZUC at random, so a program that always wins shows that the reuse is the problem, not one family.',
    rules: 'Each game draws a new family, key, COUNT, bearer, direction, known message and target message. Your program may call oracle.capture(None) once. A wrong argument, a second call, a wrong return type, an exception or a time-out after 4 seconds ends the batch as an error, never as a win. A win shows only that reusing these four values is unsafe; it does not show that SNOW 3G, AES-CTR or ZUC is broken when every message gets new values.',
    runtimeHint: 'Each game runs your program again from the start, with a new game. Python runs in a closed worker inside this page. If a game takes more than 4 seconds, Python is stopped, and the next Run starts it again.',
    traceHint: 'The record of the last game shows only what your program saw: the family, COUNT, bearer, direction and the capture bytes. It never shows the key or the target plaintext.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Before you write code, write down what the known plaintext XOR the known ciphertext gives.',
        'Write a program that returns the target plaintext and does not look at the family.',
        'Run it for 20 games. Then press Step one a few times: the family in the last game changes, and the program still wins.',
        'Explain why a new COUNT for every message stops this attack, although all three algorithms are public.',
      ],
      handIn: 'Hand in your program, your prediction, your wins out of the games with the 95% interval, the exported experiment JSON, and one paragraph that names the four values that were reused.',
    },
    defaultTrials: 20,
    maxTrials: 100,
    pythonKit: { href: 'air-stream-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'air-stream-reuse-experiment.json',
  })
}
