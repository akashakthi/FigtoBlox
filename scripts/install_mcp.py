"""Install the local MCP and skill in existing Codex/Hermes configs, preserving other entries."""
import argparse
import copy
import datetime
import json
import os
from pathlib import Path
import re
import shutil
import tomllib
import yaml
from package_ui_skill import contents


def backup_write(path, content):
    previous = path.read_text(encoding="utf-8-sig") if path.exists() else None
    if previous == content:
        return
    if path.exists():
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        shutil.copy2(path, path.with_name(path.name + ".figtoblox-backup-" + stamp))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8", newline="\n")


def update_codex(path, node, server):
    text = path.read_text(encoding="utf-8-sig")
    original = tomllib.loads(text)
    values = {"command": node, "args": [server], "startup_timeout_sec": 20, "tool_timeout_sec": 240}
    match = re.search(r"(?m)^\[mcp_servers\.figtoblox\][ \t]*$", text)
    if match:
        following = re.search(r"(?m)^\[", text[match.end():])
        end = match.end() + following.start() if following else len(text)
        block = text[match.start():end].rstrip() + "\n"
        for key, value in values.items():
            line = key + " = " + json.dumps(value, ensure_ascii=False)
            pattern = r"(?m)^" + key + r"\s*=.*$"
            block = re.sub(pattern, lambda _: line, block) if re.search(pattern, block) else block + line + "\n"
        updated = text[:match.start()] + block + ("\n" + text[end:] if text[end:] else "")
    else:
        block = "[mcp_servers.figtoblox]\n" + "".join(key + " = " + json.dumps(value, ensure_ascii=False) + "\n" for key, value in values.items())
        updated = text.rstrip() + "\n\n" + block
    expected = copy.deepcopy(original)
    expected.setdefault("mcp_servers", {}).setdefault("figtoblox", {}).update(values)
    if tomllib.loads(updated) != expected:
        raise RuntimeError("Codex config preservation check failed")
    backup_write(path, updated)


def update_hermes(path, node, server):
    text = path.read_text(encoding="utf-8-sig")
    original = yaml.safe_load(text) or {}
    expected = copy.deepcopy(original)
    entry = expected.setdefault("mcp_servers", {}).setdefault("figtoblox", {})
    entry.update({"command": node, "args": [server], "enabled": True, "connect_timeout": 20, "timeout": 240})
    serialized = yaml.safe_dump({"figtoblox": entry}, sort_keys=False, allow_unicode=True)
    block = "".join("  " + line if line.strip() else line for line in serialized.splitlines(keepends=True))
    parent = re.search(r"(?m)^mcp_servers:[ \t]*(?:#.*)?$", text)
    if not parent:
        updated = text.rstrip() + "\n\nmcp_servers:\n" + block
    else:
        following = re.search(r"(?m)^[^\s#]", text[parent.end():])
        end = parent.end() + following.start() if following else len(text)
        section = text[parent.end():end]
        match = re.search(r"(?m)^  figtoblox:[ \t]*$", section)
        if match:
            next_entry = re.search(r"(?m)^  [^\s#]", section[match.end():])
            entry_end = match.end() + next_entry.start() if next_entry else len(section)
            section = section[:match.start()] + block + section[entry_end:]
        else:
            section = section.rstrip() + "\n" + block
        updated = text[:parent.end()] + section + text[end:]
    if yaml.safe_load(updated) != expected:
        raise RuntimeError("Hermes config preservation check failed")
    backup_write(path, updated)


def install_skill(repo, home):
    for path, data in contents((repo / "skills" / "figtoblox-ui").resolve()).items():
        backup_write(home / "skills" / "figtoblox-ui" / path, data.decode("utf-8"))
    for name in ("figtoblox", "juice-animation", "game-ui-ux", "figtoblox-design-system", "figtoblox-figma-authoring"):
        source = repo / "skills" / name
        destination = home / "skills" / name
        for file in source.rglob("*"):
            if file.is_file() and "__pycache__" not in file.parts:
                backup_write(destination / file.relative_to(source), file.read_text(encoding="utf-8"))
    destination = home / "skills" / "figtoblox"
    backup_write(destination / "references" / "local-install.md", "# Local installation\n\nRepository: `" + str(repo) + "`\n\nMCP server: `" + str(repo / "mcp-server" / "server.mjs") + "`\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--node", default=shutil.which("node"))
    parser.add_argument("--codex-home", type=Path, default=Path(os.environ.get("CODEX_HOME", str(Path.home() / ".codex"))))
    hermes_default = Path(os.environ.get("HERMES_HOME", str(Path.home() / ".hermes")))
    if not hermes_default.exists() and os.environ.get("LOCALAPPDATA"):
        hermes_default = Path(os.environ["LOCALAPPDATA"]) / "hermes"
    parser.add_argument("--hermes-home", type=Path, default=hermes_default)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    node = str(Path(args.node).resolve())
    server = str(repo / "mcp-server" / "server.mjs")
    configs = [(args.codex_home / "config.toml", update_codex, args.codex_home), (args.hermes_home / "config.yaml", update_hermes, args.hermes_home)]
    for config, _, _ in configs:
        if not config.is_file():
            raise FileNotFoundError("Existing client config required: " + str(config))
    for config, update, home in configs:
        update(config, node, server)
        install_skill(repo, home)
        print("Installed figtoblox MCP and skills (figtoblox-ui, figtoblox, juice-animation, game-ui-ux, figtoblox-design-system, figtoblox-figma-authoring): " + str(config))


if __name__ == "__main__":
    main()
