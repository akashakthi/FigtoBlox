"""Exercise setup on a single disposable profile at a time."""
import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import install_mcp as setup
from client_config import entry, parse


class ProfileTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="FigtoBlox test ")
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name).resolve()
        self.skill = self.home / ".agents/skills/figtoblox-ui"
        self.config = self.home / ".codex/config.toml"

    def call(self, *options, client="codex", repo=setup.ROOT):
        with redirect_stdout(io.StringIO()):
            return setup.main(["--home", str(self.home), "--project", str(self.home / "My Project"),
                               "--client", client, *options], repo)

    def snapshot(self):
        return {p: p.read_bytes() for p in self.home.rglob("*") if p.is_file()}

    def test_isolated_profiles_and_repeat_install(self):
        for client, kind, path in [
                ("codex", "toml", ".codex/config.toml"), ("hermes", "yaml", ".hermes/config.yaml"),
                ("claude-code", "json", "My Project/.mcp.json"), ("antigravity", "json", "ag/config.json"),
                ("custom", "json", "client/config.json"), ("claude-desktop", "json", "desktop/config.json")]:
            with self.subTest(client=client):
                config = self.home / path
                args = ["--config", str(config)] if client in ["antigravity", "custom", "claude-desktop"] else []
                if client == "claude-desktop":
                    args += ["--mode", "connector"]
                self.call(*args, client=client)
                server = entry(parse(config.read_text(), kind), kind)
                self.assertEqual(Path(server["args"][0]), setup.ROOT / "mcp-server/server.mjs")
                before = self.snapshot()
                self.call(*args, client=client)
                self.assertEqual(before, self.snapshot())
                self.call("uninstall", *args, client=client)
                self.assertFalse(config.exists())
                self.assertFalse(list(self.home.rglob("SKILL.md")))

    def test_dry_run_missing_dependencies_and_skill_only(self):
        self.call("--dry-run")
        self.assertFalse(self.snapshot())
        with self.assertRaisesRegex(ValueError, "Node.js"):
            self.call("--node", "missing")
        with self.assertRaisesRegex(ValueError, "Missing"):
            self.call("--mode", "connector", repo=self.home)
        self.assertFalse(self.snapshot())
        self.call("--mode", "skill", "--node", "missing")
        self.assertFalse(self.config.exists())
        self.assertTrue((self.skill / "SKILL.md").is_file())
        with patch.object(setup, "urlopen", side_effect=OSError):
            self.assertEqual(self.call("doctor", "--mode", "skill"), 0)

    def test_preservation_and_backups(self):
        for client, kind, path, contents in [
                ("codex", "toml", ".codex/config.toml", 'model="keep"\n[mcp_servers.other]\ncommand="keep"\n'),
                ("hermes", "yaml", ".hermes/config.yaml", "mcp_servers:\n  other:\n    command: keep\nother: 3\n"),
                ("custom", "json", "test.json", '{"mcpServers":{"other":{"command":"keep"}},"theme":"light"}')]:
            config = self.home / path
            config.parent.mkdir(exist_ok=True)
            config.write_bytes(contents.encode())
            args = ["--mode", "connector"]
            if client == "custom":
                args += ["--config", str(config)]
            self.call(*args, client=client)
            self.assertIn(contents.encode(), [p.read_bytes() for p in self.home.rglob("0")])
            self.assertFalse(list(self.home.rglob("SKILL.md")))
            later = config.read_text().replace("keep", "new")
            config.write_text(later)
            self.call("uninstall", *args, client=client)
            self.assertEqual(parse(config.read_text(), kind), parse(contents.replace("keep", "new"), kind))

    def test_identical_manual_files_remain_unmanaged_after_uninstall(self):
        self.call()
        config = self.config.read_bytes()
        source = self.skill / "SKILL.md"
        original = source.read_bytes()
        self.call("uninstall")
        self.config.write_bytes(config)
        source.write_bytes(original)
        self.call()
        self.assertTrue((self.skill / "references/modes.md").is_file())
        self.call("upgrade")
        self.call("uninstall")
        self.assertEqual(self.config.read_bytes(), config)
        self.assertEqual(source.read_bytes(), original)
        self.assertFalse((self.skill / "references/modes.md").exists())

    def test_duplicate_and_malformed_config_block_all_writes(self):
        self.config.parent.mkdir()
        self.config.write_text("bad = [")
        with self.assertRaises(ValueError):
            self.call()
        self.assertFalse(self.skill.exists())
        copy = self.config.parent / "skills/duplicate"
        copy.mkdir(parents=True)
        (copy / "SKILL.md").write_text("---\nname: figtoblox-ui\n---\n")
        with self.assertRaisesRegex(ValueError, "Choose one"):
            self.call("--mode", "skill")

    def test_rollback_interrupted_install_and_upgrade(self):
        original = setup.put

        def interrupted(path, data):
            original(path, data)
            if path == self.config and data:
                raise KeyboardInterrupt

        with patch.object(setup, "put", interrupted), self.assertRaises(KeyboardInterrupt):
            self.call()
        self.assertFalse(self.snapshot())
        self.call()
        before = self.snapshot()
        script = self.skill / "SKILL.md"
        script.write_bytes(b"custom")
        with self.assertRaisesRegex(ValueError, "modified"):
            self.call("uninstall")
        self.call("repair")
        self.assertEqual(before[script], script.read_bytes())
        self.config.unlink()
        self.call("repair")
        self.assertEqual(before[self.config], self.config.read_bytes())
        with patch.object(setup, "VERSION", "1.1.0"), patch.object(setup, "put", interrupted):
            # Simulate a connector relocation during upgrade after the skill record changed.
            self.config.unlink()
            with self.assertRaises(KeyboardInterrupt):
                self.call("upgrade")
        self.assertFalse(self.config.exists())
        for p in before:
            if p != self.config:
                self.assertEqual(before[p], p.read_bytes())
        self.call("upgrade")
        self.assertTrue(self.config.is_file())

    def test_auto_detection_hermes_override_and_ambiguous_client(self):
        home = self.home / "Hermes Profile"
        with patch.dict(setup.os.environ, {"HERMES_SESSION_ID": "test"}, clear=True):
            self.call("--mode", "skill", "--hermes-home", str(home), client="auto")
            self.assertTrue((home / "skills/figtoblox-ui/SKILL.md").is_file())
        with patch.dict(setup.os.environ, {}, clear=True), self.assertRaisesRegex(ValueError, "unique"):
            self.call(client="auto")


if __name__ == "__main__":
    unittest.main()
