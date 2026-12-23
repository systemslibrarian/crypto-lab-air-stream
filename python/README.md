# Air Stream Python kit

The same game as the Challenge on the Air Stream page, to run on your own
computer.

## Start here

```bash
python3 -m pip install cryptography
python3 run_game.py starters/recover.py
```

`cryptography` gives the kit AES. SNOW 3G and ZUC are written in Python in
`cellular.py`. You need Python 3.10 or newer.

## The exercise

A stream cipher encrypts a message by XORing it with a keystream. The keystream
depends only on the key, COUNT, bearer and direction. In this game the same four
values encrypt two 32-byte messages: a known plaintext and a hidden target
plaintext. Each game picks SNOW 3G (128-EEA1), AES-CTR (128-EEA2) or ZUC
(128-EEA3) at random, with a new random key, COUNT, bearer, direction, known
plaintext and target plaintext.

Write `def recover(oracle) -> bytes:` and return the target plaintext.

`oracle.capture(None)` returns a dict:

- `family`: `"snow"`, `"aes"` or `"zuc"`;
- `known_plaintext` and `known_ciphertext`: 32 bytes each;
- `target_ciphertext`: 32 bytes, the target plaintext encrypted with the same keystream;
- `count`, `bearer` and `direction`: whole numbers (the key stays secret).

The helpers `xor`, `blocks`, `concat`, `equal`, `complement`, `fill` and `hex`
are already in scope, as on the page.

## How to win

- Call `oracle.capture(None)` once. A second call, or a call with another
  argument, ends the game as an error, even if your program catches the error.
- Each game may take at most 4 seconds, as on the page.
- Return exactly 32 bytes (`bytes` or `bytearray`). Text, a list or another
  length is an error.
- You win when all 32 bytes equal the target plaintext. If you return an answer
  without calling `capture(None)`, you lose.

A program that returns 32 random bytes wins with probability 2^-256.

## What is in the kit

- `starters/recover.py`: the starting program from the page.
- `solutions/recover_reuse.py`: a worked solution. Try the exercise first.
- `run_game.py`: plays fresh games and prints the result of each game (up to
  20 games) and the success rate with a 95% interval, for example
  `python3 run_game.py solutions/recover_reuse.py --trials 20`. As on the page,
  an error ends the whole run and gives no success rate.
- `oracle.py`: the game. `cellular.py`: the three keystream generators.
- `fixtures/capture.json`: fixed values that the page and the kit both reproduce.
- `tests/test_kit.py`: the kit's own tests: `python3 -m unittest discover -s tests -v`.

As on the page, your program runs in a separate Python process. It gets an
`oracle` with the method `capture` and nothing else: the key and the target
plaintext stay in the process of `run_game.py`. Your `print()` output appears
in the terminal.

This is a teaching game about reusing a keystream. It does not show that
SNOW 3G, AES or ZUC is broken when every message gets its own key, COUNT,
bearer and direction.
