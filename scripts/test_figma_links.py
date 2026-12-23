from pathlib import Path
import unittest
from link_figma_example import linked


class PublicExampleTests(unittest.TestCase):
    def test_local_to_public_keeps_other_links(self):
        source = (Path(__file__).resolve().parents[1] / "README.md").read_text(encoding="utf8")
        design = "https://www.figma.com/design/Ab3/City?node-id=3-4&t=discard"
        proto = "https://www.figma.com/proto/Ab3/City?starting-point-node-id=3-4"
        result = linked(source, design, proto)
        self.assertEqual(linked(result, design, proto), result)
        self.assertIn("node-id=3-4", result)
        self.assertIn("city-watch-hud.png", result)
        self.assertNotIn("&t=discard", result)
        self.assertIn(proto, result)
        for wrong in ["https://example.com/design/123", proto, "file:///example"]:
            with self.assertRaises(ValueError):
                linked(source, wrong)
