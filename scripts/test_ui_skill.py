"""Exercise the portable skill in an empty workspace without network or client config."""
import runpy
import hashlib
import tempfile
import unittest
import zipfile
from pathlib import Path

from install_mcp import install_skill
from package_ui_skill import ROOT, build, contents, package, VERSION


class PortableSkillTests(unittest.TestCase):
    def test_portable_outputs(self):
        bundle = package(self.folder, self.skill)
        self.assertEqual(bundle.name, f"figtoblox-ui-{VERSION}")
        self.assertEqual(contents(bundle / "figtoblox-ui"), contents(self.skill))
        sums = (bundle / "SHA256SUMS").read_bytes()
        self.assertEqual((package(self.folder, self.skill) / "SHA256SUMS").read_bytes(), sums)
        for line in sums.decode().splitlines():
            sha, name = line.split("  ", 1)
            self.assertEqual(hashlib.sha256((bundle / name).read_bytes()).hexdigest(), sha)
        for archive, prefix in [("figtoblox-ui.zip", "figtoblox-ui/"), ("skill-root.zip", "")]:
            with zipfile.ZipFile(bundle / archive) as z:
                self.assertEqual({n: z.read(n) for n in z.namelist()},
                                 {prefix + k: v for k, v in contents(self.skill).items()})
        pack = (bundle / "prompts.md").read_text(encoding="utf8")
        self.assertIn("## assets/templates/brief.md", pack)
        self.assertNotRegex(pack, r"\]\((?!https://|#)")

    def test_private_resources_rejected(self):
        for extra in ["[Private](private.md)", "API_KEY=not-a-real-key", "library/ui-resources"]:
            (self.skill / "SKILL.md").write_bytes(contents()["SKILL.md"] + extra.encode())
            with self.assertRaises(ValueError):
                package(self.folder, self.skill)

    def test_atomic_guide_and_prompts_travel_with_the_skill(self):
        files = contents(self.skill)
        guide = files["references/figma/atomic-design.md"].decode()
        for word in ["Success", "Danger", "Pressed", "Focused", "Disabled", "Loading", "Click", "Present"]:
            self.assertIn(word, guide)
        self.assertEqual(files["references/workflow/cookbook.md"].count(b"## "), 9)

    def test_overlay_guide_and_dialog_requests_in_installed_skill(self):
        files = contents(self.skill)
        guide = "references/figma/overlays.md"
        self.assertIn(guide, files["SKILL.md"].decode())
        for term in ("Dissolve", "Navigation/Close", "hit frame", "gradient", "shadow",
                     "Reduced motion", "rapid", "Present"):
            self.assertIn(term, files[guide].decode())
        for prompt in ("Polish overlay fade in and out", "Samakan size Close",
                       "Benerin gradasi dan shadow dialog", "Fix the modal close icon"):
            with self.subTest(prompt=prompt):
                self.assertEqual(self.suggest(prompt), {"mode": "Improve", "next": "follow-mode"})
        self.assertEqual(self.suggest("Review dialog shadows, jangan edit")["next"], "findings-only")
        self.assertEqual(self.suggest("Buat dialog baru")["next"], "ask-style")
        self.assertIsNone(self.suggest("fix modal server logic only")["mode"])

    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="figtoblox-ui-")
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name).resolve()
        self.archive = self.folder / "skill.zip"
        build(self.archive)
        self.workspace = self.folder / "clean"
        with zipfile.ZipFile(self.archive) as package:
            package.extractall(self.workspace)
        self.skill = self.workspace / "figtoblox-ui"
        self.suggest = runpy.run_path(str(self.skill / "scripts/route.py"))["suggest"]

    def test_all_modes_and_scope(self):
        before = contents(self.skill)
        for mode, phrase in [
            ("Discover", "Pelajari UI game"), ("Plan", "Plan user flow"),
            ("Explore", "Konsep UI shop"), ("Design System", "Buat design system UI"),
            ("Design", "Buat UI inventory"), ("Prototype", "Prototype UI"),
            ("Review", "Review dulu, jangan export UI"), ("Improve", "Add hover to buttons"),
            ("Improve", "animasi UI press hover open panel"), ("Export", "Preview Figma for Roblox"),
            ("Export", "Export UI"), ("Verify", "Verify UI"),
            ("Full Workflow", "Full workflow UI"),
        ]:
            with self.subTest(phrase=phrase):
                self.assertEqual(self.suggest(phrase)["mode"], mode)
        for phrase in ("fix inventory server logic only", "commit a Git branch", "buat logo tanpa UI"):
            self.assertIsNone(self.suggest(phrase)["mode"])
        self.assertEqual(self.suggest("audit UI jangan edit")["next"], "findings-only")
        self.assertEqual(self.suggest("export UI")["next"], "check-connection")
        self.assertEqual(self.suggest("UI")["next"], "clarify-task")
        self.assertEqual(before, contents(self.skill))

    def test_style_and_layout_gates(self):
        for flags, step in [
            ({}, "ask-style"), ({"unsure": True}, "style-sketches"),
            ({"unsure": True, "images": True}, "style-images"),
            ({"style": True}, "layout-sketches"),
            ({"style": True, "images": True}, "layout-images"),
            ({"style": True, "layout": True}, "follow-mode"),
            ({"style": True, "layout": True, "stale": True}, "reconcile-brief"),
        ]:
            self.assertEqual(self.suggest("buat UI shop", **flags)["next"], step)
        self.assertEqual(self.suggest("buat design system UI")["next"], "ask-style")
        self.assertEqual(self.suggest("buat design system UI", style=True)["next"], "specimen")

    def test_package_is_reproducible_and_rejects_broken_references(self):
        self.assertEqual(contents(), contents(self.skill))
        (self.skill / "private.md").write_text("unlinked project notes", encoding="utf8")
        second = self.folder / "copy.zip"
        build(second, self.skill)
        self.assertEqual(self.archive.read_bytes(), second.read_bytes())
        (self.skill / "assets/templates/brief.md").unlink()
        with self.assertRaisesRegex(ValueError, "Missing or invalid"):
            build(second, self.skill)

    def test_installer_copies_the_same_skill_twice_without_backups(self):
        home = self.folder / "temporary-home"
        for _ in range(2):
            install_skill(ROOT, home)
        installed = home / "skills/figtoblox-ui"
        self.assertEqual(contents(installed), contents(self.skill))
        self.assertEqual({p.relative_to(installed).as_posix() for p in installed.rglob("*") if p.is_file()},
                         set(contents(self.skill)))


if __name__ == "__main__":
    unittest.main()
