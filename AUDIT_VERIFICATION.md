# Air Stream verification

## Python Challenge review fixes — 2026-12-23

An independent review found that the take-home kit handed the student program the whole game object, so a program could call `capture(None)` and return `oracle._target` and win without the reuse idea. The kit now uses the shared runner (the program gets only `capture`, values are copied as on the page, and a caught error still ends the game) and decides every tested answer as the page does. The page itself was not affected: eighteen cheating programs (constant answers, returning given fields, guessing, a caught second or malformed call, private attributes, replacing `finish`, memory and closure searches, `import js`, a `bytes` subclass with its own `==`, a list and an oversized answer) won no game there. In the kit, a program that searches the Python process's memory for the game can still find it, because the kit runs the program and the game in one process; the kit README says so.

| Gate | Passed / total | Skipped |
| --- | --- | --- |
| Vitest | 31 / 31 | 0 |
| Native TypeScript controls | 3 / 3 | 0 |
| Native Python kit | 11 / 11 | 0 |
| Mutations | **18 of 18 killed** | 0 cases omitted |

The eight new mutations cover the default crypto randomness, the target ciphertext in the capture, a target plaintext added to the capture or to the game record, a capture that is never recorded or never required, and the bearer and direction draws. The complete run used baseline artifact SHA-256 `7282d5fbf0e7b036fb523e7f4147f8f006b9c7400138864f125d79f34b00dca5`; `mutation-evidence.json` holds its record. The downloadable kit is now 44,610 bytes.

## Python Challenge and Further reading rollout — 2026-12-13

Clean implementation commit: `618e852`. The rollout adds the shared Python-only Recover panel, a Worker-isolated repeated-tuple game over the lab's existing SNOW 3G, AES-EEA2 and ZUC-EEA3 implementations, a matching native kit, and one data-owned Further reading section outside `<main>`. It also makes the source-supported constant-time boundary visible: KAT agreement checks outputs, while the hand-written SNOW/ZUC table access has not been side-channel audited. The separate Release 20/withdrawal-history accuracy finding remains blocked under the five-source cap. No `.github/workflows/*` file changed.

| Gate | Passed / total | Skipped |
| --- | --- | --- |
| Vitest | 28 / 28 | 0 |
| Native TypeScript controls | 3 / 3 | 0 |
| Native Python kit | 5 / 5 | 0 |
| Production browser | 54 / 54 | 0 |
| Full accessibility traversals, desktop and 380px | 2 / 2 | 0 |
| Mutations | **10 of 10 killed** | 0 cases omitted |

The published Python recovery measured 20/20 exact 32-byte targets; the browser random-return control measured 0/12. Every game sampled a fresh family, key, COUNT, bearer, direction, known message and target. One capture is allowed, the return must be strict `bytes` of length 32, and success requires byte-for-byte equality with the hidden target.

The ten Tier A mutations cover unbiased family reachability, fresh target sampling, both known and target ciphertext mask paths, the capture argument and budget, strict return type and width, capture completeness and exact last-byte comparison. `mutation-evidence.json` records each concrete source diff, named owning failure, different mutant artifact hash, exact restored hash and restored-green result. The complete run used baseline artifact SHA-256 `608e331cf048486bba6423fd6034d48985c00fe358f492b3fff9a961fa4878d7`.

The production build pins shared component release `2026.12.10.1`, package commit `b70969fc88ded0ca8c983a9d1874f720072fbbd8`, and self-hosted Pyodide 314.0.8. Initial HTML plus directly referenced JS and CSS measured 136,597 bytes raw / 44,664 bytes gzip, versus 64,445 / 21,185 before the rollout. The Challenge module and style are deferred until the section is reached; the 13,411,533-byte Pyodide asset set (6,316,582 gzip) is deferred until first Run. The downloadable kit is 26,518 bytes.
