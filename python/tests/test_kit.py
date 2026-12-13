import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from cellular import Snow3G, Zuc128, family_stream
from oracle import CaptureGame, GameError
from run_game import load_program


class KitTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = json.loads((ROOT / "fixtures" / "capture.json").read_text(encoding="utf-8"))
        cls.solution = staticmethod(load_program(ROOT / "solutions" / "recover_reuse.py"))

    def fixture_game(self, family):
        return CaptureGame(
            family,
            bytes.fromhex(self.fixture["key"]),
            self.fixture["count"],
            self.fixture["bearer"],
            self.fixture["direction"],
            bytes.fromhex(self.fixture["known_plaintext"]),
            bytes.fromhex(self.fixture["target_plaintext"]),
        )

    def test_published_primitive_vectors_still_match(self):
        snow = Snow3G(
            bytes.fromhex("2bd6459f82c5b300952c49104881ff48"),
            bytes.fromhex("ea024714ad5c4d84df1f9b251c0bf45f"),
        )
        self.assertEqual(snow.keystream(8).hex(), "abee97047ac31373")
        zuc = Zuc128(bytes(16), bytes(16))
        self.assertEqual(zuc.keystream(8).hex(), "27bede74018082da")

    def test_native_generators_independently_reproduce_every_browser_fixture(self):
        for family, expected in self.fixture["families"].items():
            stream = family_stream(
                family,
                bytes.fromhex(self.fixture["key"]),
                self.fixture["count"],
                self.fixture["bearer"],
                self.fixture["direction"],
                32,
            )
            self.assertEqual(stream.hex(), expected["stream"])
            game = self.fixture_game(family)
            capture = game.capture(None)
            self.assertEqual(capture["known_ciphertext"].hex(), expected["known_ciphertext"])
            self.assertEqual(capture["target_ciphertext"].hex(), expected["target_ciphertext"])

    def test_known_solution_recovers_every_family_exactly(self):
        for family in ("snow", "aes", "zuc"):
            game = self.fixture_game(family)
            answer = self.solution()(game)
            self.assertEqual(answer, bytes.fromhex(self.fixture["target_plaintext"]))
            self.assertTrue(game.finish(answer))

    def test_result_and_oracle_validation_fail_closed(self):
        for action in (
            lambda game: game.capture(0),
            lambda game: game.finish("text"),
            lambda game: game.finish(bytearray(32)),
            lambda game: game.finish(bytes(31)),
        ):
            game = self.fixture_game("snow")
            with self.assertRaises(GameError):
                action(game)
            with self.assertRaises(GameError):
                game.capture(None)

        duplicate = self.fixture_game("aes")
        duplicate.capture(None)
        with self.assertRaises(GameError):
            duplicate.capture(None)

    def test_missing_capture_and_random_return_lose(self):
        self.assertFalse(self.fixture_game("snow").finish(bytes(32)))
        random = self.fixture_game("zuc")
        random.capture(None)
        self.assertFalse(random.finish(bytes(32)))


if __name__ == "__main__":
    unittest.main()
