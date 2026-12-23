"""Install or remove one FigtoBlox UI skill and/or local MCP connector."""
import argparse
import hashlib
import json
import os
import platform
import shutil
import subprocess
import tempfile
from pathlib import Path
from urllib.request import urlopen

from client_config import command, edit, entry, key, parse
from package_ui_skill import ROOT, VERSION, REVIEWED, contents

NAME = "figtoblox-ui"
CLIENTS = ("codex", "hermes", "claude-code", "claude-desktop", "antigravity", "custom")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    if path.is_symlink() or path.resolve() != path.absolute():
        raise ValueError(f"Choose a direct, unlinked path: {path}")
    if path.exists() and not path.is_file():
        raise ValueError(f"Expected file: {path}")
    return path.read_bytes() if path.exists() else None


def put(path, data):
    if data is None:
        path.unlink(missing_ok=True)
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
            f.flush()
        except BaseException:
            f.close()
            tmp.unlink(missing_ok=True)
            raise
    try:
        if path.exists():
            shutil.copymode(path, tmp)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


class Changes:
    def __init__(self):
        self.changes = {}

    def add(self, path, data):
        old = read(path)
        if path in self.changes:
            raise ValueError(f"Conflicting destinations: {path}")
        if old != data:
            self.changes[path] = (old, data)

    def apply(self, backup_root, dry=False):
        for path, (_, data) in self.changes.items():
            print("REMOVE" if data is None else "WRITE", path)
        if dry or not self.changes:
            print("Dry run" if dry else "No changes")
            return
        originals = [(i, old) for i, (old, _) in enumerate(self.changes.values()) if old is not None]
        if originals:
            backup_root.mkdir(parents=True, exist_ok=True)
            backup = Path(tempfile.mkdtemp(dir=backup_root, prefix="before-"))
            paths = list(self.changes)
            index = {}
            for i, old in originals:
                put(backup / str(i), old)
                index[str(i)] = str(paths[i])
            put(backup / "index.json", json.dumps(index, indent=2).encode())
            print("Private backup:", backup)
        done = []
        try:
            for path, (old, data) in self.changes.items():
                if read(path) != old:
                    raise ValueError(f"Changed during setup: {path}")
                done.append((path, old))
                put(path, data)
                if read(path) != data:
                    raise OSError(f"Failed write verification: {path}")
        except BaseException:
            for path, old in reversed(done):
                if read(path) != old:
                    put(path, old)
            raise


def install_skill(repo, home):
    changes = Changes()
    for name, data in contents((repo / "skills" / NAME).resolve()).items():
        changes.add(home / "skills" / NAME / name, data)
    changes.apply(home / ".figtoblox/backups")


def update_config(path, kind, node, server):
    text = (read(path) or b"").decode("utf-8-sig")
    values = {**(entry(parse(text, kind), kind) or {}), **command(kind, node, server)}
    changes = Changes()
    changes.add(path, edit(text, kind, values).encode())
    changes.apply(path.parent / ".figtoblox/backups")


def update_codex(path, node, server):
    update_config(path, "toml", node, server)


def update_hermes(path, node, server):
    update_config(path, "yaml", node, server)


def paths(a):
    # --home isolates tests and custom profiles from environment-based destinations.
    base = (a.home or Path.home()).expanduser().resolve()
    project = (a.project or Path.cwd()).resolve()
    codex = a.codex_home or (not a.home and os.getenv("CODEX_HOME")) or base / ".codex"
    hermes = a.hermes_home or (not a.home and os.getenv("HERMES_HOME")) or base / ".hermes"
    if not a.home and not a.hermes_home and not os.getenv("HERMES_HOME") and not hermes.exists():
        local = os.environ.get("LOCALAPPDATA")
        if local and (Path(local) / "hermes").is_dir():
            hermes = Path(local) / "hermes"
    codex, hermes = Path(codex).expanduser().resolve(), Path(hermes).expanduser().resolve()
    if a.client == "auto":
        matches = [client for client, keys in {
            "codex": ["CODEX_THREAD_ID", "CODEX_SANDBOX"], "hermes": ["HERMES_SESSION_ID"],
            "claude-code": ["CLAUDECODE"], "antigravity": ["ANTIGRAVITY_AGENT"]}.items()
                   if any(os.getenv(k) for k in keys)]
        if len(matches) != 1:
            raise ValueError("No unique active client. Specify --client " + " | ".join(CLIENTS))
        a.client = matches[0]
    if a.client == "claude-code" and not a.project:
        raise ValueError("Pass --project with your Claude Code project directory")
    if a.client in ("antigravity", "custom", "claude-desktop") and a.mode != "skill" and not a.config:
        raise ValueError("Pass --config pointing to the active JSON MCP settings file")
    if a.client == "claude-desktop" and a.mode != "connector":
        raise ValueError("Use --mode connector and upload the skill via Claude")
    if a.config and a.client not in ("antigravity", "custom", "claude-desktop"):
        raise ValueError("Use the documented client home or project for this client")
    locations = {
        "codex": (base / ".agents/skills", codex / "config.toml", "toml"),
        "hermes": (hermes / "skills", hermes / "config.yaml", "yaml"),
        "claude-code": (project / ".claude/skills", project / ".mcp.json", "json"),
        "antigravity": (base / ".gemini/config/skills", a.config, "json"),
        "custom": (base / "skills", a.config, "json"),
        "claude-desktop": (None, a.config, "json"),
    }
    root, config, kind = locations[a.client]
    if a.client == "codex" and a.codex_home and not a.home:
        root = codex / "skills"  # support explicitly selected legacy Codex homes
    if config:
        config = config.expanduser().absolute()
    skill = root / NAME if root else None
    candidates = {root} if root else set()
    if a.client in ("codex", "antigravity"):
        candidates.update([base / ".agents/skills", project / ".agents/skills"])
        if a.client == "codex":
            candidates.add(codex / "skills")
        else:
            candidates.add(project / ".agent/skills")
    if a.client == "claude-code":
        candidates.add(base / ".claude/skills")
    duplicates = []
    for folder in sorted(candidates):
        for p in folder.glob("*/SKILL.md"):
            if p.parent == skill:
                continue
            header = p.read_bytes()[:2048].decode("utf8", errors="replace").split("---")
            if p.parent.name == NAME or (len(header) > 2 and any(
                    line.strip().strip("'\"") == "name: " + NAME for line in header[1].splitlines())):
                duplicates.append(p)
    state = base / ".figtoblox/setup" / a.client
    return skill, config, kind, duplicates, state


def dependencies(repo, node):
    if not node or not Path(node).is_file():
        raise ValueError("Node.js 20+ missing. Set --node to its executable")
    version = subprocess.check_output([node, "--version"], text=True, timeout=10).strip()
    if int(version.lstrip("v").split(".")[0]) < 20:
        raise ValueError("Node.js 20+ required")
    print("Node", version)
    for file in ["mcp-server/server.mjs", "bridge-local/server.mjs",
                 "bridge-local/node_modules/fflate/package.json", "bridge-local/node_modules/pngjs/package.json",
                 "mcp-server/node_modules/@modelcontextprotocol/sdk/package.json",
                 "mcp-server/node_modules/ajv/package.json"]:
        if not (repo / file).is_file():
            raise ValueError(f"Missing {file}. Follow docs/START_HERE.md to prepare this checkout")


def diagnostics(repo, a):
    for name in ["figma-plugin/manifest.json", "figma-plugin/dist/ui.html",
                 "figma-plugin/dist/code.js", "dist/FigtoBlox.rbxm"]:
        print("Found" if (repo / name).is_file() else "Missing", repo / name)
    print("npm", shutil.which("npm") or "missing")
    try:
        with urlopen("http://127.0.0.1:8790/api/mcp/status", timeout=2) as response:
            status = json.load(response)
        if (not isinstance(status, dict) or status.get("service") != "figtoblox-bridge-local"
                or not isinstance(status.get("figmaDocuments"), list)):
            raise ValueError("Unexpected service on bridge port")
        print("Bridge online. Reuse it. Figma sessions:", len(status["figmaDocuments"]))
        print("Online Studio receivers:", sum(bool(r.get("online")) for r in status["receivers"]),
              "Ready:", sum(bool(r.get("ready")) for r in status["receivers"]))
        print("Run node mcp-server/probe.mjs for exact receiver and session IDs")
    except (ValueError, OSError, KeyError) as exc:
        print("Bridge unverified. Inspect port 8790 before startup.", type(exc).__name__)

def plan_skill(changes, a, repo, skill, record):
    files = {} if a.action == "uninstall" else contents((repo / "skills" / NAME).resolve())
    stored = json.loads(read(record) or b"{}")
    if not stored and not files:
        print("No managed skill at", skill)
        return
    previous = stored.get("files", {})
    if not set(previous) <= REVIEWED:
        raise ValueError("Unexpected files in installation record")
    managed = {}
    for name in sorted(previous.keys() | files.keys()):
        path = skill / name
        old, new = read(path), files.get(name)
        if name not in previous and old is not None and old == new:
            print("Keeping existing unmanaged file:", path)
            continue
        if old is not None and old != new and digest(old) != previous.get(name):
            if not (a.action == "repair" and name in previous):
                raise ValueError(f"Unmanaged or modified file: {path}. Review before repair.")
        changes.add(path, new)
        if new is not None:
            managed[name] = digest(new)
    data = {"version": VERSION, "files": managed}
    changes.add(record, json.dumps(data, sort_keys=True).encode() if managed else None)


def plan_config(changes, a, config, record, kind, desired):
    raw = read(config)
    text = (raw or b"").decode("utf-8-sig")
    current = parse(text, kind)
    old = entry(current, kind)
    stored = json.loads(read(record) or b"{}")
    if not stored and a.action == "uninstall":
        print("No managed connector at", config)
        return
    if old is not None and not stored:
        if old == desired:
            print("Keeping existing unmanaged connector:", config)
            return
        raise ValueError("Existing unmanaged figtoblox entry differs. Review it manually before installing.")
    if stored and old is not None and digest(json.dumps(old, sort_keys=True).encode()) != stored["hash"]:
        if a.action != "repair":
            raise ValueError("Modified figtoblox entry. Check the config before repair.")
    if a.action == "uninstall":
        desired = None
    if desired != old:
        updated = edit(text, kind, desired, remove_parent=not stored.get("parent"))
        data = updated.encode("utf-8-sig" if raw and raw.startswith(b"\xef\xbb\xbf") else "utf-8")
        if desired is None and not stored.get("existed") and not parse(updated, kind) and "#" not in updated:
            data = None
        changes.add(config, data)
    info = {"version": VERSION, "hash": digest(json.dumps(desired, sort_keys=True).encode()),
            "existed": stored.get("existed", raw is not None), "parent": stored.get("parent", key(kind) in current)}
    changes.add(record, json.dumps(info, sort_keys=True).encode() if desired else None)


def main(argv=None, repo=ROOT):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", nargs="?", default="install",
                        choices=["install", "doctor", "repair", "upgrade", "uninstall"])
    parser.add_argument("--version", action="version", version=f"FigtoBlox setup {VERSION}")
    parser.add_argument("--client", choices=("auto", *CLIENTS), default="auto")
    parser.add_argument("--mode", choices=("both", "skill", "connector"), default="both")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--node", default=shutil.which("node"))
    for arg in ("home", "codex-home", "hermes-home", "project", "config"):
        parser.add_argument("--" + arg, type=Path)
    a = parser.parse_args(argv)
    skill, config, kind, duplicates, state = paths(a)
    print(f"FigtoBlox {VERSION} | {platform.system()} | {a.client} | {a.mode} | {a.action}")
    if a.action == "doctor":
        diagnostics(repo, a)
    changes = Changes()

    def record(target, part):
        name = digest(os.path.normcase(str(target)).encode())[:20]
        path = state / f"{part}-{name}.json"
        old = json.loads(read(path) or b"{}")
        print(part, target, "managed version:", old.get("version", "none"))
        return path

    if a.mode != "connector":
        for duplicate in duplicates:
            print("Duplicate skill:", duplicate)
        if duplicates and a.action != "uninstall":
            raise ValueError("Choose one skill location. Move other copies outside discovery before installing.")
        plan_skill(changes, a, repo, skill, record(skill, "skill"))
    if a.mode != "skill":
        desired = None
        if a.action != "uninstall":
            dependencies(repo, a.node)
            desired = command(kind, Path(a.node).resolve(), repo / "mcp-server/server.mjs")
        plan_config(changes, a, config, record(config, "connector"), kind, desired)
    changes.apply(state / "backups", a.dry_run or a.action == "doctor")
    if a.action == "doctor" and changes.changes:
        print("Setup incomplete or outdated. Review the plan above.")
        return 1
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        raise SystemExit(f"Setup stopped. {exc}") from None
