def recover(oracle) -> bytes:
    capture = oracle.capture(None)
    # known_ciphertext = known_plaintext XOR keystream,
    # so XORing the known pair leaves only the keystream.
    keystream = xor(capture["known_plaintext"], capture["known_ciphertext"])
    # The target used the same keystream, so XOR removes it again.
    return xor(capture["target_ciphertext"], keystream)
