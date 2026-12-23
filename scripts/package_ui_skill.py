"""Build reproducible skill archives, an unpacked folder and a standalone prompt pack."""
import hashlib
import posixpath
import tempfile
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills" / "figtoblox-ui"
VERSION = "1.0.0"
REVIEWED = frozenset("""
SKILL.md scripts/route.py references/sources.md references/records.md references/modes.md
references/licenses/taste-skill.txt references/licenses/ui-ux-pro-max.txt
references/figma/authoring.md references/figma/atomic-design.md references/figma/overlays.md
references/knowledge/visual-direction.md references/platforms/interaction.md
references/workflow/discovery.md references/workflow/cookbook.md
references/roblox/motion.md references/roblox/motion.json references/roblox/connection.md
assets/templates/verification.md assets/templates/screens.md assets/templates/decisions.md assets/templates/brief.md
""".split())


def contents(source=SKILL):
    files = {}
    queue = ["SKILL.md"]
    while queue:
        name = queue.pop()
        if name in files:
            continue
        if name not in REVIEWED:
            raise ValueError(f"Unreviewed skill resource: {name}")
        path = source / name
        if (not path.is_file() or path.resolve() != path or not path.is_relative_to(source)
                or path.suffix not in {".md", ".txt", ".json", ".py"}):
            raise ValueError(f"Missing or invalid reference: {name}")
        text = path.read_text(encoding="utf-8-sig")
        if re.search(r"(?i)library[/\\]ui-resources|BEGIN [A-Z ]*PRIVATE KEY|(?:api_key|token|password)\s*[:=]\s*\S{8,}|\x00", text):
            raise ValueError(f"Private or binary content in {name}")
        if re.search(r"(?i)[a-z]:[\\/]users[\\/]|/(users|home)/", text):
            raise ValueError(f"Personal path: {name}")
        files[name] = text.encode("utf8")
        if path.suffix == ".md":
            for url in re.findall(r"\]\(([^)]+)\)", text):
                if url.startswith(("https://", "#")):
                    continue
                target = Path(posixpath.normpath((path.parent / url.split("#")[0]).as_posix()))
                if not target.is_relative_to(source):
                    raise ValueError(f"External dependency: {url}")
                queue.append(target.relative_to(source).as_posix())
    if files.keys() != REVIEWED:
        raise ValueError(f"Unreachable resources: {sorted(REVIEWED - files.keys())}")
    return files


def write_zip(output, files, prefix="figtoblox-ui/"):
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w") as archive:
        for name, data in sorted(files.items()):
            archive.writestr(zipfile.ZipInfo(prefix + name), data,
                             compress_type=zipfile.ZIP_DEFLATED)


def build(output, source=SKILL):
    files = contents(source)
    write_zip(output, files)
    return len(files)


def prompts(files):
    """Inline local resources so a text-only client can follow every reference."""
    sections = [f"# FigtoBlox UI {VERSION} · Offline prompts",
                "Start with one request from the cookbook. Use the bundled instructions for guidance. "
                "Describe any unavailable tools and stop at the requested boundary."]
    first = ["references/workflow/cookbook.md", "SKILL.md"]
    for name in first + sorted(files.keys() - set(first) - {"scripts/route.py"}):
        body = files[name].decode()
        if name.endswith(".md"):
            def inline(match):
                dest = match[2].split("#")[0]
                if dest.startswith("https://") or not dest:
                    return match[0]
                ref = posixpath.normpath(posixpath.join(posixpath.dirname(name), dest))
                if ref not in files:
                    raise ValueError(ref)
                return f"{match[1]} (`{ref}`)"
            body = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", inline, body)
        else:
            body = "```\n" + body.rstrip() + "\n```"
        sections.append(f"## {name}\n\n{body.rstrip()}")
    return ("\n\n".join(sections) + "\n").encode()


def package(parent, source=SKILL):
    files = contents(source)
    parent.mkdir(parents=True, exist_ok=True)
    dest = parent / f"figtoblox-ui-{VERSION}"
    with tempfile.TemporaryDirectory(dir=parent) as temp:
        stage = Path(temp)
        for name, data in files.items():
            path = stage / "figtoblox-ui" / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        write_zip(stage / "figtoblox-ui.zip", files)
        write_zip(stage / "skill-root.zip", files, "")
        (stage / "prompts.md").write_bytes(prompts(files))
        hashes = "".join(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.relative_to(stage).as_posix()}\n"
                         for p in sorted(stage.rglob("*")) if p.is_file())
        (stage / "SHA256SUMS").write_bytes(hashes.encode())
        if dest.exists():
            if dest.is_symlink() or any(p.is_symlink() for p in dest.rglob("*")):
                raise ValueError("Refusing a linked package directory")
            if any(not (stage / p.relative_to(dest)).is_file() for p in dest.rglob("*") if p.is_file()):
                raise ValueError("Unexpected files in output. Move the previous build aside.")
            for p in stage.rglob("*"):
                if p.is_file():
                    path = dest / p.relative_to(stage)
                    path.parent.mkdir(parents=True, exist_ok=True)
                    p.replace(path)
        else:
            stage.rename(dest)
    return dest


if __name__ == "__main__":
    bundle = package(ROOT / "output")
    (bundle.parent / "figtoblox-ui.zip").write_bytes((bundle / "figtoblox-ui.zip").read_bytes())
    print(f"Built skill {VERSION} in {bundle}")
