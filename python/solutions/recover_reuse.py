def recover(oracle) -> bytes:
    capture = oracle.capture(None)
    keystream = xor(capture["known_plaintext"], capture["known_ciphertext"])
    return xor(capture["target_ciphertext"], keystream)
