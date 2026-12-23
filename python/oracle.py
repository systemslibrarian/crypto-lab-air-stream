"""The take-home version of Air Stream's reused-keystream game.

Each game draws a fresh family, key, COUNT, bearer, direction, known message
and target message, then encrypts both messages with the SAME keystream.
The rules, limits and messages are the same as on the page.
"""

import secrets
from dataclasses import dataclass

from cellular import family_stream

EXERCISES = ("air-stream-reuse",)
FAMILIES = ("snow", "aes", "zuc")
TARGET_BYTES = 32
CAPTURE_BUDGET = 1


class GameError(Exception):
    pass


@dataclass(frozen=True)
class Outcome:
    won: bool
    title: str
    detail: str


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
        self._captured = False
        self._closed = False
        self._failure = None

    def _check(self):
        if self._failure is not None:
            raise GameError(str(self._failure))
        if self._closed:
            raise GameError("This game has ended. Start a fresh game.")

    def _fail(self, message):
        self._failure = GameError(message)
        raise self._failure

    def capture(self, *arguments):
        """capture(None) -> dict: the family, the public tuple, the known pair and the target ciphertext. Once per game."""
        self._check()
        # As on the page: one argument arrives as itself, none or several arrive as a list.
        argument = arguments[0] if len(arguments) == 1 else list(arguments)
        # Same order as the page: the call is counted first, then its argument is checked.
        self._capture_calls += 1
        if self._capture_calls > CAPTURE_BUDGET:
            self._fail(
                f"Over budget: this game allows {CAPTURE_BUDGET} oracle call, and your program made call number "
                f"{self._capture_calls} (oracle.capture). The game ends as an error, never a win."
            )
        if argument is not None:
            self._fail("Call capture(None).")
        self._captured = True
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
            self._fail("recover(oracle) must return bytes, not text, a number or a list.")
        if len(answer) != TARGET_BYTES:
            self._fail(
                f"Wrong length: recover(oracle) must be exactly {TARGET_BYTES} bytes "
                f"({TARGET_BYTES // 16} blocks), but you sent {len(answer)}."
            )
        self._closed = True
        if not self._captured:
            return Outcome(False, "Capture not requested", "Call capture(None) once before returning the target plaintext.")
        if answer == self._target:
            return Outcome(
                True,
                "Target plaintext recovered",
                "The 32 returned bytes exactly match the hidden target encrypted under the reused cellular tuple.",
            )
        return Outcome(False, "Recovered bytes rejected", "The returned bytes do not match the hidden 32-byte target plaintext.")


def create_game(exercise=EXERCISES[0]):
    if exercise not in EXERCISES:
        raise ValueError(f"unknown exercise {exercise!r}; this kit has: {', '.join(EXERCISES)}")
    return CaptureGame()
