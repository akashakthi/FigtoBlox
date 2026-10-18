"""Configuration isolation and idempotency checks; no personal config writes."""
import tempfile
from pathlib import Path
import tomllib
import unittest
import yaml
from install_mcp import update_codex, update_hermes


class InstallerTests(unittest.TestCase):
    def test_codex_preserves_other_servers_and_is_idempotent(self):
        with tempfile.TemporaryDirectory(prefix="figtoblox-installer-") as folder:
            config = Path(folder) / "config.toml"
            config.write_text('# keep comment\nmodel = "existing"\n[mcp_servers.other]\ncommand = "existing-tool"\n[mcp_servers.other.env]\nEXAMPLE = "preserve"\n', encoding="utf-8")
            update_codex(config, "C:\\Program Files\\node.exe", "C:\\Repo Folder\\server.mjs")
            first = config.read_bytes()
            parsed = tomllib.loads(first.decode())
            self.assertEqual(parsed["mcp_servers"]["other"]["env"]["EXAMPLE"], "preserve")
            self.assertTrue(first.startswith(b"# keep comment"))
            update_codex(config, "C:\\Program Files\\node.exe", "C:\\Repo Folder\\server.mjs")
            self.assertEqual(first, config.read_bytes())

    def test_hermes_preserves_other_servers_and_is_idempotent(self):
        with tempfile.TemporaryDirectory(prefix="figtoblox-installer-") as folder:
            config = Path(folder) / "config.yaml"
            config.write_text('# keep comment\nmodel: existing\nmcp_servers:\n  other:\n    command: existing-tool\n    env:\n      EXAMPLE: preserve\nplatforms:\n  discord:\n    enabled: true\n', encoding="utf-8")
            update_hermes(config, "C:\\Program Files\\node.exe", "C:\\Repo Folder\\server.mjs")
            first = config.read_bytes()
            parsed = yaml.safe_load(first)
            self.assertEqual(parsed["mcp_servers"]["other"]["env"]["EXAMPLE"], "preserve")
            self.assertTrue(parsed["platforms"]["discord"]["enabled"])
            self.assertTrue(first.startswith(b"# keep comment"))
            update_hermes(config, "C:\\Program Files\\node.exe", "C:\\Repo Folder\\server.mjs")
            self.assertEqual(first, config.read_bytes())


if __name__ == "__main__":
    unittest.main()
