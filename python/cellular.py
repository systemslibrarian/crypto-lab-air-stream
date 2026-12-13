"""Independent Python mirrors of the three browser confidentiality generators.

AES block encryption uses ``cryptography``.  SNOW 3G and ZUC are transparent
translations of their published state machines so the take-home oracle can
reproduce the browser contract without invoking JavaScript.
"""

from __future__ import annotations

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

MASK32 = 0xFFFFFFFF
MOD31 = 0x7FFFFFFF

SNOW_SQ = bytes.fromhex(
    "25247367d7ae5c30a4ee6ecb7db582dbe48e48494f5d6a787088e85f5e8465e2"
    "d8e9cced402f112857d2ace34a151bb9b28085a62e024729074b0ec151aa89d4"
    "ca0146b3efdd447bc27fbec39f204c6483a2684213b441cdbac6bb6d4d7121f4"
    "8db0e593fe8fe6cf43453122373696fabc0f08521d551ac54e23697a92ff5b5a"
    "eb9a1ca9d17e0dfc508ab662f50af8dc033c0c39f1b8f33df2d597668132a000"
    "06cef6eab717f78c79d6a7bf8b3f1f536375352c60fd27d394a57ca105582dbd"
    "d9c7af6b540be03804c89de714b1879cdf6ff9da2ac459167491ab266176342b"
    "ad99fb72ec3312de983bc09b3e18103a56e177c91e9e95a39019a86c09d0f086"
)
ZUC_S0 = bytes.fromhex(
    "3e725b47cae0003304d1549809b96dcb7b1bf932af9d6aa5b82dfc1d08530390"
    "4d4e8499e4ced991ddb685488b296eaccdc1f81e734369c6b5bdfd396320d438"
    "767db2a7cfed57c5f32cbb142106559be3ef5e314f7f5aa40d8251495fba581c"
    "4a16d517a892241f8cffd8ae2e01d3ad3b4bda46ebc9de9a8f87d73a806f2fc8"
    "b1b437f70a2213287ccc3c89c7c3965607bf7ef00b2b975235417961a64c10fe"
    "bc2695888ab0a3fbc01894f2e1e5e95dd0dc1166645cec59427512f5749caa23"
    "0e86abbe2a02e767e644a26cc2939ff1f6fa36d250689e6271153dd640c4e20f"
    "8e83776b25053f0c30ea70b7a1e8a9658d271adb81b3a0f4457a19dfee783460"
)
ZUC_S1 = bytes.fromhex(
    "55c263713bc847869f3cda5b29aafd778cc5940ca61a1300e3a8167240f9f842"
    "4426689681d9453e1076c6a78b3943e13ab5562ac06db3052266bfdc0bfa6248"
    "dd20110636c9c1cff62752bb69f5d4877f844cd29c57a4bc4f9adffed68d7aeb"
    "2b53d85ca11417fb23d57d3067730809eeb7703f61b2198e4ee54b938f5ddba9"
    "adf1ae2ecb0dfcf42d466e1d97e8d1e94d37a5755e839eab829db91ce0cd4989"
    "01b6bd5824a25f387899159050b895e4d091c7ceed0fb46fa0ccf0024a79c3de"
    "a3efea51e66b18ec1b2c80f774e7ff215a6a541e41319235c433070aba7e0e34"
    "88b1987cf33d606c7bcad31f3265042864be859b2f598ad7b025acaf1203e2f2"
)
ZUC_D = (
    0x44D7, 0x26BC, 0x626B, 0x135E, 0x5789, 0x35E2, 0x7135, 0x09AF,
    0x4D78, 0x2F13, 0x6BC4, 0x1AF1, 0x5E26, 0x3C4D, 0x789A, 0x47AC,
)


def _words_to_bytes(words: list[int], length: int) -> bytes:
    return b"".join((word & MASK32).to_bytes(4, "big") for word in words)[:length]


def _mul_x(value: int, polynomial: int) -> int:
    return ((value << 1) ^ (polynomial if value & 0x80 else 0)) & 0xFF


def _mul_x_power(value: int, exponent: int, polynomial: int) -> int:
    for _ in range(exponent):
        value = _mul_x(value, polynomial)
    return value


def _mul_byte(left: int, right: int) -> int:
    result = 0
    while right:
        if right & 1:
            result ^= left
        left = _mul_x(left, 0x1B)
        right >>= 1
    return result


def _rot_byte(value: int, distance: int) -> int:
    return ((value << distance) | (value >> (8 - distance))) & 0xFF


def _rijndael_sbox() -> bytes:
    table = []
    for value in range(256):
        inverse = 0
        if value:
            inverse = 1
            for _ in range(254):
                inverse = _mul_byte(inverse, value)
        table.append(
            inverse ^ _rot_byte(inverse, 1) ^ _rot_byte(inverse, 2)
            ^ _rot_byte(inverse, 3) ^ _rot_byte(inverse, 4) ^ 0x63
        )
    return bytes(table)


RIJNDAEL_SBOX = _rijndael_sbox()


def _transform_word(word: int, sbox: bytes, polynomial: int) -> int:
    values = [sbox[(word >> shift) & 0xFF] for shift in (24, 16, 8, 0)]
    doubled = [_mul_x(value, polynomial) for value in values]
    output = (
        doubled[0] ^ values[1] ^ values[2] ^ doubled[3] ^ values[3],
        doubled[0] ^ values[0] ^ doubled[1] ^ values[2] ^ values[3],
        values[0] ^ doubled[1] ^ values[1] ^ doubled[2] ^ values[3],
        values[0] ^ values[1] ^ doubled[2] ^ values[2] ^ doubled[3],
    )
    return int.from_bytes(bytes(output), "big")


def _multiply_alpha(value: int) -> int:
    return (
        (_mul_x_power(value, 23, 0xA9) << 24)
        | (_mul_x_power(value, 245, 0xA9) << 16)
        | (_mul_x_power(value, 48, 0xA9) << 8)
        | _mul_x_power(value, 239, 0xA9)
    ) & MASK32


def _divide_alpha(value: int) -> int:
    return (
        (_mul_x_power(value, 16, 0xA9) << 24)
        | (_mul_x_power(value, 39, 0xA9) << 16)
        | (_mul_x_power(value, 6, 0xA9) << 8)
        | _mul_x_power(value, 64, 0xA9)
    ) & MASK32


class Snow3G:
    def __init__(self, key: bytes, iv: bytes):
        if len(key) != 16 or len(iv) != 16:
            raise ValueError("SNOW 3G requires a 16-byte key and IV")
        k = [int.from_bytes(key[i:i + 4], "big") for i in range(0, 16, 4)]
        v = [int.from_bytes(iv[i:i + 4], "big") for i in range(0, 16, 4)]
        self.lfsr = [0] * 16
        self.r1 = self.r2 = self.r3 = 0
        self.lfsr[15] = k[3] ^ v[0]
        self.lfsr[14] = k[2]
        self.lfsr[13] = k[1]
        self.lfsr[12] = k[0] ^ v[1]
        self.lfsr[11] = k[3] ^ MASK32
        self.lfsr[10] = k[2] ^ MASK32 ^ v[2]
        self.lfsr[9] = k[1] ^ MASK32 ^ v[3]
        self.lfsr[8] = k[0] ^ MASK32
        self.lfsr[7:3:-1] = [k[3], k[2], k[1], k[0]]
        self.lfsr[3:0:-1] = [k[3] ^ MASK32, k[2] ^ MASK32, k[1] ^ MASK32]
        self.lfsr[0] = k[0] ^ MASK32
        self.lfsr = [value & MASK32 for value in self.lfsr]
        for _ in range(32):
            self._clock_lfsr(self._clock_fsm())
        self._clock_fsm()
        self._clock_lfsr()

    def _clock_fsm(self) -> int:
        output = ((self.lfsr[15] + self.r1) & MASK32) ^ self.r2
        next_r1 = (self.r2 + (self.r3 ^ self.lfsr[5])) & MASK32
        self.r3 = _transform_word(self.r2, SNOW_SQ, 0x69)
        self.r2 = _transform_word(self.r1, RIJNDAEL_SBOX, 0x1B)
        self.r1 = next_r1
        return output & MASK32

    def _clock_lfsr(self, initialization_input: int = 0) -> None:
        feedback = (
            ((self.lfsr[0] << 8) & 0xFFFFFF00)
            ^ _multiply_alpha(self.lfsr[0] >> 24)
            ^ self.lfsr[2]
            ^ (self.lfsr[11] >> 8)
            ^ _divide_alpha(self.lfsr[11] & 0xFF)
            ^ initialization_input
        ) & MASK32
        self.lfsr = self.lfsr[1:] + [feedback]

    def next_word(self) -> int:
        output = self._clock_fsm() ^ self.lfsr[0]
        self._clock_lfsr()
        return output & MASK32

    def keystream(self, length: int) -> bytes:
        return _words_to_bytes([self.next_word() for _ in range((length + 3) // 4)], length)


def snow_eea1(key: bytes, count: int, bearer: int, direction: int, length: int) -> bytes:
    words = [int.from_bytes(key[i:i + 4], "big") for i in range(0, 16, 4)]
    reversed_key = b"".join(word.to_bytes(4, "big") for word in reversed(words))
    bd = ((bearer << 27) | (direction << 26)) & MASK32
    iv = _words_to_bytes([bd, count, bd, count], 16)
    return Snow3G(reversed_key, iv).keystream(length)


def _rot31(value: int, distance: int) -> int:
    return ((value << distance) | (value >> (31 - distance))) & MOD31


def _rot32(value: int, distance: int) -> int:
    return ((value << distance) | (value >> (32 - distance))) & MASK32


def _add31(left: int, right: int) -> int:
    total = left + right
    return ((total & MOD31) + (total >> 31)) & MASK32


def _linear1(value: int) -> int:
    return value ^ _rot32(value, 2) ^ _rot32(value, 10) ^ _rot32(value, 18) ^ _rot32(value, 24)


def _linear2(value: int) -> int:
    return value ^ _rot32(value, 8) ^ _rot32(value, 14) ^ _rot32(value, 22) ^ _rot32(value, 30)


def _substitute(value: int) -> int:
    return (
        (ZUC_S0[(value >> 24) & 0xFF] << 24)
        | (ZUC_S1[(value >> 16) & 0xFF] << 16)
        | (ZUC_S0[(value >> 8) & 0xFF] << 8)
        | ZUC_S1[value & 0xFF]
    ) & MASK32


class Zuc128:
    def __init__(self, key: bytes, iv: bytes):
        if len(key) != 16 or len(iv) != 16:
            raise ValueError("ZUC-128 requires a 16-byte key and IV")
        self.lfsr = [(key[i] << 23) | (ZUC_D[i] << 8) | iv[i] for i in range(16)]
        self.x = [0] * 4
        self.r1 = self.r2 = 0
        for _ in range(32):
            self._reconstruct()
            self._clock_lfsr(self._clock_fsm() >> 1)
        self._reconstruct()
        self._clock_fsm()
        self._clock_lfsr()

    def _reconstruct(self) -> None:
        self.x[0] = (((self.lfsr[15] & 0x7FFF8000) << 1) | (self.lfsr[14] & 0xFFFF)) & MASK32
        self.x[1] = (((self.lfsr[11] & 0xFFFF) << 16) | (self.lfsr[9] >> 15)) & MASK32
        self.x[2] = (((self.lfsr[7] & 0xFFFF) << 16) | (self.lfsr[5] >> 15)) & MASK32
        self.x[3] = (((self.lfsr[2] & 0xFFFF) << 16) | (self.lfsr[0] >> 15)) & MASK32

    def _clock_fsm(self) -> int:
        output = ((self.x[0] ^ self.r1) + self.r2) & MASK32
        w1 = (self.r1 + self.x[1]) & MASK32
        w2 = (self.r2 ^ self.x[2]) & MASK32
        self.r1 = _substitute(_linear1(((w1 << 16) | (w2 >> 16)) & MASK32))
        self.r2 = _substitute(_linear2(((w2 << 16) | (w1 >> 16)) & MASK32))
        return output

    def _clock_lfsr(self, initialization_input: int | None = None) -> None:
        feedback = self.lfsr[0]
        for value in (
            _rot31(self.lfsr[0], 8),
            _rot31(self.lfsr[4], 20),
            _rot31(self.lfsr[10], 21),
            _rot31(self.lfsr[13], 17),
            _rot31(self.lfsr[15], 15),
        ):
            feedback = _add31(feedback, value)
        if initialization_input is not None:
            feedback = _add31(feedback, initialization_input)
        if feedback == 0:
            feedback = MOD31
        self.lfsr = self.lfsr[1:] + [feedback]

    def next_word(self) -> int:
        self._reconstruct()
        output = self._clock_fsm() ^ self.x[3]
        self._clock_lfsr()
        return output & MASK32

    def keystream(self, length: int) -> bytes:
        return _words_to_bytes([self.next_word() for _ in range((length + 3) // 4)], length)


def zuc_eea3(key: bytes, count: int, bearer: int, direction: int, length: int) -> bytes:
    iv = bytearray(16)
    iv[0:4] = count.to_bytes(4, "big")
    iv[4] = (bearer << 3) | (direction << 2)
    iv[8:16] = iv[0:8]
    return Zuc128(key, bytes(iv)).keystream(length)


def aes_eea2(key: bytes, count: int, bearer: int, direction: int, length: int) -> bytes:
    counter = bytearray(16)
    counter[0:4] = count.to_bytes(4, "big")
    counter[4] = (bearer << 3) | (direction << 2)
    encryptor = Cipher(algorithms.AES(key), modes.ECB()).encryptor()
    output = bytearray()
    while len(output) < length:
        output.extend(encryptor.update(bytes(counter)))
        low = (int.from_bytes(counter[8:16], "big") + 1) & ((1 << 64) - 1)
        counter[8:16] = low.to_bytes(8, "big")
    encryptor.finalize()
    return bytes(output[:length])


def family_stream(family: str, key: bytes, count: int, bearer: int, direction: int, length: int) -> bytes:
    if family == "snow":
        return snow_eea1(key, count, bearer, direction, length)
    if family == "aes":
        return aes_eea2(key, count, bearer, direction, length)
    if family == "zuc":
        return zuc_eea3(key, count, bearer, direction, length)
    raise ValueError(f"unknown family: {family}")
