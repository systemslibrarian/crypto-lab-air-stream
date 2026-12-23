import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle as lab
from cellular import Snow3G, Zuc128, family_stream
from labkit import helpers
from oracle import CaptureGame, GameError
import run_game
from run_game import GameStopped, play

SOLUTION = (ROOT / "solutions" / "recover_reuse.py").read_text(encoding="utf-8")
# The control: the solution with its one idea removed. It forgets the known
# plaintext, so it returns target XOR known plaintext instead of the target.
CONTROL = SOLUTION.replace('xor(capture["known_plaintext"], capture["known_ciphertext"])', 'capture["known_ciphertext"]')


def in_this_process(source):
    """Define a program in this test's own process, for tests that hand it a game directly."""
    namespace = {"__name__": "__student__"}
    namespace.update({name: getattr(helpers, name) for name in helpers.__all__})
    exec(compile(source, "<program>", "exec"), namespace)
    return namespace["recover"]


class KitTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = json.loads((ROOT / "fixtures" / "capture.json").read_text(encoding="utf-8"))
        cls.solution = staticmethod(in_this_process(SOLUTION))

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
            self.assertEqual(capture["family"], family)
            self.assertEqual(capture["known_plaintext"].hex(), self.fixture["known_plaintext"])
            self.assertEqual(capture["known_ciphertext"].hex(), expected["known_ciphertext"])
            self.assertEqual(capture["target_ciphertext"].hex(), expected["target_ciphertext"])
            self.assertEqual(
                (capture["count"], capture["bearer"], capture["direction"]),
                (self.fixture["count"], self.fixture["bearer"], self.fixture["direction"]),
            )

    def test_known_solution_recovers_every_family_exactly(self):
        for family in ("snow", "aes", "zuc"):
            game = self.fixture_game(family)
            answer = self.solution(game)
            self.assertEqual(answer, bytes.fromhex(self.fixture["target_plaintext"]))
            outcome = game.finish(answer)
            self.assertTrue(outcome.won)
            self.assertEqual(outcome.title, "Target plaintext recovered")
            # The same program through run_game.py's separate process.
            outcome = play(SOLUTION, game=self.fixture_game(family))
            self.assertEqual((outcome.won, outcome.title), (True, "Target plaintext recovered"))

    def test_control_without_the_known_plaintext_loses_in_every_family(self):
        self.assertNotEqual(CONTROL, SOLUTION)
        for family in ("snow", "aes", "zuc"):
            outcome = play(CONTROL, game=self.fixture_game(family))
            self.assertFalse(outcome.won)
            self.assertEqual(outcome.title, "Recovered bytes rejected")

    def test_result_and_oracle_validation_fail_closed(self):
        for action, message in (
            (lambda game: game.capture(0), "Call capture(None)."),
            (lambda game: game.capture(), "Call capture(None)."),
            (lambda game: game.capture(None, None), "Call capture(None)."),
            (lambda game: game.finish("text"), "must return bytes"),
            (lambda game: game.finish(None), "must return bytes"),
            (lambda game: game.finish([0] * 32), "must return bytes"),
            (lambda game: game.finish(bytearray(32)), "must return bytes"),
            (lambda game: game.finish(bytes(31)), "exactly 32 bytes"),
            (lambda game: game.finish(bytes(33)), "exactly 32 bytes"),
        ):
            game = self.fixture_game("snow")
            with self.assertRaisesRegex(GameError, message.replace("(", r"\(").replace(")", r"\)")):
                action(game)
            with self.assertRaises(GameError):
                game.capture(None)

        duplicate = self.fixture_game("aes")
        duplicate.capture(None)
        with self.assertRaisesRegex(GameError, "Over budget"):
            duplicate.capture(None)
        with self.assertRaises(GameError):
            duplicate.finish(bytes.fromhex(self.fixture["target_plaintext"]))

    def test_each_win_condition_on_its_own(self):
        target = bytes.fromhex(self.fixture["target_plaintext"])
        # The right bytes without a capture do not win.
        missing = self.fixture_game("snow").finish(target)
        self.assertEqual((missing.won, missing.title), (False, "Capture not requested"))
        # A capture and a wrong answer do not win: zeros, and the target with its last bit flipped.
        for answer in (bytes(32), target[:-1] + bytes([target[-1] ^ 1])):
            game = self.fixture_game("zuc")
            game.capture(None)
            outcome = game.finish(answer)
            self.assertEqual((outcome.won, outcome.title), (False, "Recovered bytes rejected"))
        # A capture and the exact target win.
        game = self.fixture_game("aes")
        game.capture(None)
        self.assertTrue(game.finish(target).won)
        # A finished game takes no more calls and no second answer.
        with self.assertRaisesRegex(GameError, "This game has ended"):
            game.finish(target)
        with self.assertRaises(GameError):
            game.capture(None)

    def test_fresh_games_draw_new_secrets_and_reach_every_family(self):
        games = [lab.create_game() for _ in range(60)]
        for field in ("_key", "_known", "_target", "_target_ciphertext"):
            self.assertEqual(len({getattr(game, field) for game in games}), len(games), field)
        self.assertEqual({game._family for game in games}, {"snow", "aes", "zuc"})
        self.assertGreater(len({game._count for game in games}), 50)
        self.assertGreater(len({game._bearer for game in games}), 10)
        self.assertEqual({game._direction for game in games}, {0, 1})
        self.assertEqual(lab.EXERCISES, ("air-stream-reuse",))
        with self.assertRaises(ValueError):
            lab.create_game("another-exercise")

    def test_program_gets_only_capture_and_never_the_game(self):
        peek = (
            "def recover(oracle) -> bytes:\n"
            "    oracle.capture(None)\n"
            "    for name in ('_target', '_known', 'finish', '_captured'):\n"
            "        try:\n"
            "            getattr(oracle, name)\n"
            "        except AttributeError:\n"
            "            continue\n"
            "        raise RuntimeError('the oracle exposes ' + name)\n"
            "    if dir(oracle) != ['capture']:\n"
            "        raise RuntimeError('the oracle lists ' + repr(dir(oracle)))\n"
            "    return bytes(32)\n"
        )
        outcome = play(peek, game=self.fixture_game("snow"))
        self.assertEqual((outcome.won, outcome.title), (False, "Recovered bytes rejected"))
        for source, message in (
            ("def recover(oracle) -> bytes:\n    return oracle._target\n", "The oracle has no method '_target'. This game offers: capture."),
            ("def recover(oracle) -> bytes:\n    return oracle.finish(bytes(32))\n", "The oracle has no method 'finish'. This game offers: capture."),
            ("def recover(oracle) -> bytes:\n    oracle._captured = True\n    return bytes(32)\n", "The oracle is read-only."),
        ):
            with self.assertRaisesRegex(GameStopped, re.escape(message), msg=source):
                play(source, game=self.fixture_game("snow"))

    def test_the_game_is_not_in_the_program_process(self):
        # Look for the game itself (its class, or a dict with the game's field types), never for key names alone.
        search = (
            "import gc, sys\n"
            "def is_game(value):\n"
            "    if type(value).__name__ == 'CaptureGame':\n"
            "        return True\n"
            "    return isinstance(value, dict) and isinstance(value.get('_target'), bytes) and isinstance(value.get('_key'), bytes)\n"
            "def reachable(function, depth=0):\n"
            "    owner = getattr(function, '__self__', None)\n"
            "    if owner is not None and is_game(owner):\n"
            "        return True\n"
            "    for cell in getattr(function, '__closure__', None) or ():\n"
            "        try:\n"
            "            value = cell.cell_contents\n"
            "        except ValueError:\n"
            "            continue\n"
            "        if is_game(value) or (callable(value) and depth < 6 and reachable(value, depth + 1)):\n"
            "            return True\n"
            "    return False\n"
            "def recover(oracle) -> bytes:\n"
            "    oracle.capture(None)\n"
            "    if any(is_game(value) for value in gc.get_objects()):\n"
            "        raise RuntimeError('found the game with gc')\n"
            "    frame = sys._getframe()\n"
            "    while frame is not None:\n"
            "        if any(is_game(value) for value in frame.f_locals.values()):\n"
            "            raise RuntimeError('found the game on the call stack')\n"
            "        frame = frame.f_back\n"
            "    if reachable(oracle.capture) or reachable(type(oracle).capture):\n"
            "        raise RuntimeError('found the game in a closure')\n"
            "    return bytes(32)\n"
        )
        outcome = play(search, game=self.fixture_game("snow"))
        self.assertEqual((outcome.won, outcome.title), (False, "Recovered bytes rejected"))
        # The same search finds a game that lives in the program's own process.
        game = self.fixture_game("snow")
        with self.assertRaisesRegex(RuntimeError, "found the game"):
            in_this_process(search)(game)

    def test_a_caught_error_still_ends_the_game(self):
        for source, message in (
            (
                "def recover(oracle) -> bytes:\n"
                "    try:\n"
                "        oracle.capture()\n"
                "    except Exception:\n"
                "        pass\n"
                "    c = oracle.capture(None)\n"
                "    return xor(c['target_ciphertext'], xor(c['known_plaintext'], c['known_ciphertext']))\n",
                "Call capture",
            ),
            (
                "def recover(oracle) -> bytes:\n"
                "    c = oracle.capture(None)\n"
                "    try:\n"
                "        oracle.capture(None)\n"
                "    except Exception:\n"
                "        pass\n"
                "    return xor(c['target_ciphertext'], xor(c['known_plaintext'], c['known_ciphertext']))\n",
                "Over budget",
            ),
        ):
            game = self.fixture_game("zuc")
            with self.assertRaisesRegex(GameStopped, message):
                play(source, game=game)
            # The game itself is over too: it takes no answer.
            with self.assertRaises(GameError):
                game.finish(bytes.fromhex(self.fixture["target_plaintext"]))

    def test_answers_are_copied_into_plain_bytes_as_on_the_page(self):
        as_bytearray = SOLUTION.replace("return xor(", "return bytearray(xor(").rstrip() + ")\n"
        self.assertNotEqual(as_bytearray, SOLUTION)
        self.assertTrue(play(as_bytearray).won)
        always_equal = (
            "class Always(bytes):\n"
            "    def __eq__(self, other):\n"
            "        return True\n"
            "    __hash__ = bytes.__hash__\n"
            "def recover(oracle) -> bytes:\n"
            "    oracle.capture(None)\n"
            "    return Always(32)\n"
        )
        self.assertFalse(play(always_equal).won)
        for answer, message in (
            ("None", "finished without returning anything"),
            ("'text'", "must return bytes"),
            ("[0] * 32", "must return bytes"),
            ("2**60", "too large to send"),
            ("{'__bytes__': '00' * 32}", "plain strings"),
        ):
            with self.assertRaisesRegex(GameStopped, re.escape(message), msg=answer):
                play(f"def recover(oracle) -> bytes:\n    oracle.capture(None)\n    return {answer}\n")

    def test_async_programs_must_await(self):
        awaited = SOLUTION.replace("def recover", "async def recover").replace("oracle.capture(None)", "await oracle.capture(None)")
        self.assertNotEqual(awaited, SOLUTION)
        self.assertTrue(play(awaited).won)
        forgotten = "async def recover(oracle) -> bytes:\n    oracle.capture(None)\n    return bytes(32)\n"
        with self.assertRaisesRegex(GameStopped, "Await every oracle.capture call"):
            play(forgotten)

    def test_exit_is_an_error(self):
        with self.assertRaisesRegex(GameStopped, "exit"):
            play("def recover(oracle) -> bytes:\n    raise SystemExit(0)\n")
        with self.assertRaisesRegex(GameStopped, "ended its Python process"):
            play("import os\ndef recover(oracle) -> bytes:\n    os._exit(0)\n")

    def test_a_game_has_a_time_limit(self):
        self.assertEqual(run_game.TIME_LIMIT, 4.0)
        # The solution, after a 3-second wait: without the limit it would win.
        slow = SOLUTION.replace("    capture = oracle.capture(None)\n", "    import time\n    time.sleep(3)\n    capture = oracle.capture(None)\n")
        self.assertNotEqual(slow, SOLUTION)
        with self.assertRaisesRegex(GameStopped, "took longer than 0.5 seconds"):
            play(slow, game=self.fixture_game("aes"), time_limit=0.5)

    def test_run_game_runs_as_a_command(self):
        for path, wins in (("solutions/recover_reuse.py", "5/5 wins"), ("starters/recover.py", "0/5 wins")):
            result = subprocess.run(
                [sys.executable, str(ROOT / "run_game.py"), str(ROOT / path), "--trials", "5"],
                capture_output=True, text=True, timeout=120, check=True,
            )
            self.assertIn(wins, result.stdout)


if __name__ == "__main__":
    unittest.main()
