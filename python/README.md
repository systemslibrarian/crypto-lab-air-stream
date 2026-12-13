# Air Stream Python kit

Write `def recover(oracle) -> bytes:` and return the exact 32-byte target
plaintext. One `oracle.capture(None)` call returns:

- `family`: `snow`, `aes`, or `zuc`;
- `known_plaintext` and `known_ciphertext` (32 bytes each);
- `target_ciphertext` (32 bytes);
- the public `count`, `bearer`, and `direction` tuple.

Every trial samples a fresh family, 128-bit key, tuple, known message, and
target. The same generated keystream protects both messages. The checker
accepts only a strict 32-byte return that exactly equals the hidden target.

Install the sole cryptographic dependency and run the included solution:

```bash
python3 -m pip install cryptography
python3 run_game.py solutions/recover_reuse.py --trials 20
python3 -m unittest discover -s tests -v
```

`cellular.py` mirrors the browser SNOW 3G and ZUC state machines and delegates
every AES block encryption to `cryptography`; it does not hand-roll AES. The
fixture pins all three family streams against the browser. This is a teaching
game for catastrophic tuple reuse, not production cellular cryptography or a
claim that any underlying cipher is broken when its inputs are unique.
