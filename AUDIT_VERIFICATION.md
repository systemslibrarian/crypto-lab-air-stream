# Air Stream verification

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
