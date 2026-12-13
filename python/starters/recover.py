def recover(oracle) -> bytes:
    capture = oracle.capture(None)
    known_plaintext = capture["known_plaintext"]
    known_ciphertext = capture["known_ciphertext"]
    target_ciphertext = capture["target_ciphertext"]
    # TODO: cancel the repeated keystream and return all 32 target bytes.
    _ = known_plaintext, known_ciphertext, target_ciphertext
    return bytes(32)
