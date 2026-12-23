"""Build a portable internal skill ZIP from reachable, explicitly reviewed files."""
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills" / "figtoblox-ui"


def contents(source=SKILL):
    files = {}
    queue = ["SKILL.md"]
    while queue:
        name = queue.pop()
        if name in files:
            continue
        path = source / name
        if (not path.is_file() or path.resolve() != path or not path.is_relative_to(source)
                or path.suffix not in {".md", ".txt", ".json", ".py"}):
            raise ValueError(f"Missing or invalid reference: {name}")
        text = path.read_text(encoding="utf8")
        if re.search(r"(?i)[a-z]:[\\/]users[\\/]|/(users|home)/", text):
            raise ValueError(f"Personal path: {name}")
        files[name] = text.encode("utf8")
        if path.suffix == ".md":
            for url in re.findall(r"\]\(([^)]+)\)", text):
                if url.startswith(("https://", "#")):
                    continue
                target = (path.parent / url.split("#")[0]).resolve()
                if not target.is_relative_to(source):
                    raise ValueError(f"External dependency: {url}")
                queue.append(target.relative_to(source).as_posix())
    return files


def build(output, source=SKILL):
    files = contents(source)
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w") as archive:
        for name, data in sorted(files.items()):
            archive.writestr(zipfile.ZipInfo(f"figtoblox-ui/{name}"), data,
                             compress_type=zipfile.ZIP_DEFLATED)
    return len(files)


if __name__ == "__main__":
    output = ROOT / "output" / "figtoblox-ui.zip"
    print(f"Built {build(output)} files in {output}")
