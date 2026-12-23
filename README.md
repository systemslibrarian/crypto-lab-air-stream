# Air Stream

## What It Is

Air Stream is a browser lab for the three deployed 128-bit 3GPP confidentiality families: 128-EEA1 with SNOW 3G, 128-EEA2 with AES-CTR, and 128-EEA3 with ZUC. It computes each keystream from the same key, COUNT, bearer, direction, and length, then checks each family against published implementors' data. A Python Challenge measures exact plaintext recovery after deliberate tuple reuse. The demo isolates confidentiality generation and keystream reuse; it does not model cellular attachment, key derivation, or a complete NAS/AS protocol. It is not production crypto.

## Exhibits

1. **The Three Families** runs all three generators from one cellular input tuple and reports their independent known-answer test (KAT) verdicts. Short output prefixes can match even when every algorithm passes its own test.
2. **The Mechanism** steps through a captured SNOW 3G LFSR/FSM clock, an AES-CTR counter encryption, or a ZUC LFSR/FSM clock.
3. **Reuse + Evolution** performs a real two-time-pad recovery with any family, then separately maps the 256-bit successor names without claiming KAT verification.
4. **Challenge** runs a student-written Python program that recovers a hidden 32-byte message encrypted with a reused SNOW 3G, AES-CTR or ZUC keystream, and measures how often it succeeds.

The 256-bit panel lists the Release 20 identifiers from [TS 35.240 (SNOW 5G)](https://portal.3gpp.org/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=4220), [TS 35.243 (AES-256)](https://portal.3gpp.org/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=4221) and [TS 35.246 (ZUC-256)](https://portal.3gpp.org/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=4224). 3GPP records the Release 18 and 19 editions as withdrawn under SP-260664. The implementation and conformance fixtures in this lab cover the 128-bit confidentiality algorithms.

## When to Use It

Use this lab to study 3GPP confidentiality input packing, compare three different keystream constructions, or demonstrate why tuple reuse breaks every stream cipher family shown. Do not use it to secure traffic, assess relative algorithm strength, implement a cellular stack, or claim conformance for the 256-bit successor algorithms.

## Live Demo

[Open Air Stream](https://systemslibrarian.github.io/crypto-lab-air-stream/) to change the shared cellular tuple, inspect each first internal step, recover a second plaintext after deliberately reusing the tuple, and write the attack in Python.

## What Can Go Wrong

- Reusing a key, COUNT, bearer, and direction repeats the keystream and exposes the XOR of both plaintexts.
- Reversing key words or packing COUNT/bearer/direction in the wrong bit order breaks interoperability.
- Treating the fenced 256-bit panel as verified output would overstate what this repository tests.
- Passing a KAT proves agreement on that fixture, not production hardening, side-channel resistance, constant-time execution, or protocol security. The hand-written SNOW 3G and ZUC code uses secret-indexed tables and has not been side-channel audited.

## Real-World Usage

The EEA/NEA families are confidentiality algorithms for 3GPP radio and network security profiles. This lab shows only their keystream-generating core. Integrity siblings, negotiation, key hierarchy, replay handling, and deployment policy remain outside its boundary.

ZUC is standardised twice over: as 128-EEA3/128-EIA3 in 3GPP TS 35.221-223, the framing this lab uses throughout, and in China as GM/T 0001-2012, the Zu Chongzhi stream cipher it is named for. The KAT here is the ETSI/SAGE implementors' data; the Chinese standard is cited because it is the same algorithm under the designation a reader may meet it by, not because anything below is derived from it.

## Challenge

Students write `recover(oracle) -> bytes` in Python. Each game draws a new
family (SNOW 3G, AES-CTR or ZUC), key, COUNT, bearer, direction, 32-byte known
plaintext and 32-byte target plaintext, and encrypts both plaintexts with the
same keystream. One `oracle.capture(None)` call returns the family, COUNT,
bearer, direction, the known plaintext with its ciphertext, and the target
ciphertext; a second call, another argument, a wrong return type, an exception
or a time-out ends the batch as an error. A game is won only when the program
called `capture(None)` and returned exactly the 32 bytes of the target
plaintext.

Predicted results: the worked solution (known plaintext XOR known ciphertext
gives the keystream; target ciphertext XOR keystream gives the target) wins
every game. The control, the same program without the known plaintext, returns
target XOR known plaintext and loses every game, and so does the starter. A
program that returns 32 random bytes wins with probability 2^-256.

The downloadable `python/` kit plays the same game with the same rules and
messages. It uses `cryptography` for AES and its own Python versions of SNOW 3G
and ZUC, checked against published vectors and against a fixture that the page
reproduces too. Its `run_game.py` runs a program in a separate Python process
that reaches the game only through `capture`, with the page's 4-second limit
per game.

## How to Run Locally

```bash
npm ci
npm run dev
```

Vite prints the local development URL. All cryptographic operations remain client-side and no key material is persisted.

## Build & Verify

```bash
npm test
npm run build
python3 -m pip install cryptography
python3 -m unittest discover -s python/tests -v
python3 python/run_game.py python/solutions/recover_reuse.py --trials 20
npx playwright install chromium
npm run test:a11y
npm run test:e2e
npm run test:mutations
```

The production type-check uses the native TypeScript 7 compiler. The ZUC
package currently declares a TypeScript 5 JavaScript-API peer, so that API stays
installed side-by-side; `npm run check:typescript` guards both identities and
strict native-compiler rejection controls without bypassing peer validation.

Thirty-one Vitest cases plus three native-compiler controls cover the published KATs, family mechanisms, recovery contract, shared fixture, controls, fresh randomness and reading data. Fifteen native-Python cases independently reproduce every browser fixture, run the known solution and the control, pin the SNOW/ZUC primitive vectors, check fresh secrets in every game, check that a program gets only `capture` and that its separate process holds no game object (searched with `gc`, the call stack and closures), and exercise fail-closed validation, async programs, `exit()` and the 4-second limit. ZUC is additionally cross-checked against `@li0ard/zuc`, AES-CTR against an independent WebCrypto path, and the browser claims suite re-derives AES with Node/OpenSSL. The production Playwright gate runs 54 checks across desktop, mobile and two full accessibility traversals, including the Challenge lifecycle, named runtime errors, sharing, base-path assets and visible Further reading.

Eighteen source-condition mutations cover every Challenge win boundary, the fresh randomness and what the capture and the game record reveal. Each must build to a different production artifact, fail its named owning assertion with retries disabled, restore the exact baseline hash, and pass after restoration. `mutation-evidence.json` records the executed diffs and hashes; [AUDIT_VERIFICATION.md](AUDIT_VERIFICATION.md) records the gate summary.

## Performance

The teaching UI deliberately caps requests at 256 bytes so state inspection stays immediate and readable. No throughput claim or benchmark is made.

## Further Reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **SNOW 3G generator and its implementation.** J. Molina-Gil, P. Caballero-Gil, C. Caballero-Gil and Amparo Fúster-Sabater, “Analysis and Implementation of the SNOW 3G Generator Used in 4G/LTE Systems,” Advances in Intelligent Systems and Computing, 2014, pp. 499–508. [doi:10.1007/978-3-319-01854-6_51](https://doi.org/10.1007/978-3-319-01854-6_51). Pane 1 — the three families: Sections 2–3 give the 16-stage LFSR, three-register FSM and implementation structure shown in the SNOW 3G family card. Pane 2 — the mechanism: The generator description identifies the exact LFSR/FSM state and word operation exposed by the live clock. Challenge: Describes the SNOW 3G generator, one of the three keystream generators that this game uses.
- **Timing attack on SNOW 3G.** Billy Bob Brumley, Risto M. Hakala, Kaisa Nyberg and Sampo Sovio, “Consecutive S-box Lookups: A Timing Attack on SNOW 3G,” Lecture Notes in Computer Science (ICICS 2010), 2010, pp. 171–185. [doi:10.1007/978-3-642-17650-0_13](https://doi.org/10.1007/978-3-642-17650-0_13). Pane 1 — the three families: A timing attack on SNOW 3G through its consecutive S-box lookups, the SNOW 3G side of this pane’s scope note that known-answer agreement says nothing about timing in the hand-written, table-indexed SNOW 3G code.
- **Counter mode specification.** M J Dworkin, “Recommendation for Block Cipher Modes of Operation: Methods and Techniques,” NIST Special Publication 800-38A, 2001. [doi:10.6028/NIST.SP.800-38A](https://doi.org/10.6028/NIST.SP.800-38A). Pane 1 — the three families: The counter-mode section and Appendix B define counter-block encryption and the uniqueness condition illustrated by the AES-EEA2 path. Challenge: Appendix B explains why a counter must never be reused under one key: a reused counter repeats the keystream, as in this game.
- **Attack on unprotected AES-CTR in LTE.** David Rupprecht, Katharina Kohls, Thorsten Holz and Christina Pöpper, “Breaking LTE on Layer Two,” 2019 IEEE Symposium on Security and Privacy (SP), 2019, pp. 1121–1136. [doi:10.1109/SP.2019.00006](https://doi.org/10.1109/SP.2019.00006). Pane 1 — the three families: Its aLTEr attack exploits the fact that LTE user data is encrypted with AES in counter mode, the AES-CTR family shown here, but not integrity protected, so an active attacker can modify the payload and redirect DNS requests: confidentiality alone, the only service this lab computes, does not stop tampering.
- **Timing attacks on the ZUC cipher core.** Gautham Sekar, “The Stream Cipher Core of the 3GPP Encryption Standard 128-EEA3: Timing Attacks and Countermeasures,” Lecture Notes in Computer Science, 2012, pp. 269–288. [doi:10.1007/978-3-642-34704-7_20](https://doi.org/10.1007/978-3-642-34704-7_20). Pane 1 — the three families: The paper analyzes the ZUC core and explains why table-indexed code needs a side-channel review beyond known-answer agreement. Pane 2 — the mechanism: The implementation analysis supplies the timing boundary attached to the hand-written ZUC mechanism.
- **Two-time pad cryptanalysis.** Joshua Mason, Kathryn Watkins, Jason Eisner and Adam Stubblefield, “A Natural Language Approach to Automated Cryptanalysis of Two-time Pads,” Proceedings of the 13th ACM Conference on Computer and Communications Security (CCS), 2006, pp. 235–244. [doi:10.1145/1180405.1180435](https://doi.org/10.1145/1180405.1180435). Pane 3 — reuse and evolution: Recovers messages encrypted under the same keystream when only the type of each message is known, such as an HTML page in English, using a statistical language model, so a reused tuple leaks both messages even without the known message A used here. Challenge: Earlier attacks relied on guessing words in one of the plaintexts; the game gives you a whole known plaintext, so one XOR recovers the keystream.
- **SNOW-V design.** Patrik Ekdahl, Thomas Johansson, Alexander Maximov and Jing Yang, “A new SNOW stream cipher called SNOW-V,” IACR Transactions on Symmetric Cryptology, 2019, pp. 1–42. [doi:10.46586/tosc.v2019.i3.1-42](https://doi.org/10.46586/tosc.v2019.i3.1-42). Pane 3 — reuse and evolution: The design paper defines SNOW-V and its implementation goals; this lab cites it only in the fenced, non-executable successor panel.
- **ZUC-256 addendum.** ZUC Design Team, “An Addendum to the ZUC-256 Stream Cipher,” IACR Cryptology ePrint Archive, Report 2021/1439, 2021. [Official source (no DOI)](https://eprint.iacr.org/2021/1439). Pane 3 — reuse and evolution: Sections 2–3 specify the revised ZUC-256 initialization and its analysis; the lab does not claim to execute or conformance-test it.

<!-- END GENERATED FURTHER READING -->

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [AES Modes](https://systemslibrarian.github.io/crypto-lab-aes-modes/)
- [ChaCha20 Stream](https://systemslibrarian.github.io/crypto-lab-chacha20-stream/)
- [Nonce Guard](https://systemslibrarian.github.io/crypto-lab-nonce-guard/)
- [TLS Handshake](https://systemslibrarian.github.io/crypto-lab-tls-handshake/)
- [PQ TLS Handshake](https://systemslibrarian.github.io/crypto-lab-pq-tls-handshake/)

<!-- END GENERATED RELATED DEMOS -->

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
