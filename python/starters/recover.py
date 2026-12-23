def recover(oracle) -> bytes:
    capture = oracle.capture(None)  # one call per game
    known_plaintext = capture["known_plaintext"]      # 32 bytes you know
    known_ciphertext = capture["known_ciphertext"]    # those bytes, encrypted
    target_ciphertext = capture["target_ciphertext"]  # the hidden bytes, encrypted
    print("family:", capture["family"])
    # TODO: use these three values to find the 32-byte target plaintext.
    return bytes(32)  # placeholder: 32 zero bytes
