"""Build and check a self-contained, credential-free starter archive."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
import json
import subprocess

root = Path(__file__).resolve().parents[1]
source = root / "templates/figma-starter"
out = root / "output/figtoblox-starter"
if __name__ == "__main__":
    subprocess.run(["node", "--test", str(source / "test.mjs")], cwd=root, check=True)
    subprocess.run(["node", str(source / "build.mjs")], cwd=root, check=True)
    archive = out.with_suffix(".zip")
    files = ["manifest.json", "code.js", "preview.html", "equipment.html", "README.md", "PRD.md", "SYSTEM.md", "WORKFLOW.md"]
    with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
        for name in files:
            bundle.write(out / name, "figtoblox-starter/" + name)
    with TemporaryDirectory() as scratch, ZipFile(archive) as bundle:
        bundle.extractall(scratch)
        duplicate = Path(scratch) / "figtoblox-starter"
        for name in files:
            if (duplicate / name).read_bytes() != (out / name).read_bytes():
                raise RuntimeError("Archive mismatch " + name)
        config = json.loads((duplicate / "manifest.json").read_text(encoding="utf8"))
        subprocess.run(["node", "--check", config["main"]], cwd=duplicate, check=True)
    print("Isolated starter archive verified", archive)
