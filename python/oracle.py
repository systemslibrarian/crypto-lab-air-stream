"""Native mirror of Air Stream's reused-cellular-tuple recovery game."""

import secrets

from cellular import family_stream

FAMILIES = ("snow", "aes", "zuc")
TARGET_BYTES = 32


class GameError(Exception):
    pass


def _xor(left, right):
    return bytes(a ^ b for a, b in zip(left, right, strict=True))


class CaptureGame:
    def __init__(self, family=None, key=None, count=None, bearer=None, direction=None, known=None, target=None):
        self._family = secrets.choice(FAMILIES) if family is None else family
        self._key = secrets.token_bytes(16) if key is None else key
        self._count = secrets.randbits(32) if count is None else count
        self._bearer = secrets.randbelow(32) if bearer is None else bearer
        self._direction = secrets.randbelow(2) if direction is None else direction
        self._known = secrets.token_bytes(TARGET_BYTES) if known is None else known
        self._target = secrets.token_bytes(TARGET_BYTES) if target is None else target
        if self._family not in FAMILIES:
            raise ValueError("family must be snow, aes or zuc")
        if type(self._key) is not bytes or len(self._key) != 16:
            raise ValueError("key must be exactly 16 bytes")
        if type(self._count) is not int or not 0 <= self._count <= 0xFFFFFFFF:
            raise ValueError("COUNT must be a 32-bit integer")
        if type(self._bearer) is not int or not 0 <= self._bearer <= 31:
            raise ValueError("bearer must be from 0 through 31")
        if type(self._direction) is not int or self._direction not in (0, 1):
            raise ValueError("direction must be 0 or 1")
        if any(type(value) is not bytes or len(value) != TARGET_BYTES for value in (self._known, self._target)):
            raise ValueError("known and target must be exactly 32 bytes")
        stream = family_stream(self._family, self._key, self._count, self._bearer, self._direction, TARGET_BYTES)
        self._known_ciphertext = _xor(self._known, stream)
        self._target_ciphertext = _xor(self._target, stream)
        self._capture_calls = 0
        self._closed = False
        self._failure = None

    def _check(self):
        if self._failure is not None:
            raise GameError(str(self._failure))
        if self._closed:
            raise GameError("This game has ended")

    def _fail(self, message):
        self._failure = GameError(message)
        raise self._failure

    def capture(self, argument):
        self._check()
        if argument is not None:
            self._fail("Call capture(None)")
        self._capture_calls += 1
        if self._capture_calls > 1:
            self._fail("capture may be called once")
        return {
            "family": self._family,
            "known_plaintext": self._known,
            "known_ciphertext": self._known_ciphertext,
            "target_ciphertext": self._target_ciphertext,
            "count": self._count,
            "bearer": self._bearer,
            "direction": self._direction,
        }

    def finish(self, answer):
        self._check()
        if type(answer) is not bytes:
            self._fail("recover(oracle) must return bytes")
        if len(answer) != TARGET_BYTES:
            self._fail("recover(oracle) must return exactly 32 bytes")
        self._closed = True
        return self._capture_calls == 1 and answer == self._target


def create_game():
    return CaptureGame()
