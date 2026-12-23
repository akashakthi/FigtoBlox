"""Validate the Phase 1 checkout without loading personal configs or installing plugins."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ("figma-plugin/dist/code.js", "figma-plugin/dist/ui.html", "dist/FigtoBlox.rbxm")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def run(folder, *args):
    print("+", *args, flush=True)
    env = {k: v for k, v in os.environ.items() if not k.startswith(("ROBLOX_", "FIGTOBLOX_"))}
    subprocess.run(args, cwd=folder, env=env, check=True)


def check_links(root, tracked):
    files = [root / "README.md", *root.glob("skills/**/*.md"), *root.glob("templates/figma-starter/*.md")]
    files.extend(root / "docs" / name for name in (
        "MCP_CONNECTOR.md", "FIGTOBLOX_UI_MASTER_PLAN.md", "MAINTAINED_PATHS.md",
        "DISTRIBUTION_REVIEW.md", "START_HERE.md", "RELEASE_INVENTORY.md", "PHASE6.md", "PHASE7.md", "PHASE8.md", "QUALITY_REVIEW_GUIDE.md"))
    files.extend(root.glob("docs/clients/*.md"))
    files.extend(root.glob("docs/examples/*.md"))
    count = 0
    for doc in files:
        for url in re.findall(r"\]\(([^)]+)\)", doc.read_text(encoding="utf8")):
            if url.startswith(("https://", "http://", "#")):
                continue
            target = (doc.parent / url.split("#")[0]).resolve().relative_to(root).as_posix()
            require(target in tracked, f"Unresolved local link in {doc.name}: {url}")
            count += 1
    print(f"Checked {count} file links in {len(files)} maintained Markdown files")


def copy_runtime(root, dest):
    manifest = json.loads((root / "docs/phase1-runtime.json").read_text(encoding="utf8"))
    require(set(manifest) == {"bridge", "connector", "contracts", "example"}, "Unexpected groups")
    for group, entries in manifest.items():
        for name in entries:
            file = root / name
            require(file.is_file() and file.resolve().is_relative_to(root)
                    and file.resolve().relative_to(root).as_posix() == name
                    and (file.suffix in {".mjs", ".cjs", ".json"} or name == "bridge-local/AdvancedRuntime.luau")
                    and file.parts[len(root.parts)] in {"bridge-local", "mcp-server", "schema", "shared", "fixtures"}
                    and not (dest / name).exists(), f"Unexpected runtime path: {name}")
            require(not re.search(r"(?i)[a-z]:[\\/]users[\\/]|/(?:home|Users)/", file.read_text(encoding="utf8")),
                    f"Personal path in {name}")
            (dest / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(file, dest / name)
            print(group, digest(file), name)


def smoke(root, recipe, configured=False):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    env = dict(os.environ, PORT=str(port), ROBLOX_API_KEY="fixture-only" if configured else "",
               ROBLOX_CREATOR_TYPE="User", ROBLOX_CREATOR_ID="123" if configured else "",
               FIGTOBLOX_DATA_DIR=str(root / "test-data"), FIGTOBLOX_CACHE_DIR=str(root / "test-cache"))
    with subprocess.Popen(["node", "bridge-local/server.mjs"], cwd=root, env=env,
                          stdout=subprocess.DEVNULL) as proc:
        try:
            for _ in range(150):
                require(proc.poll() is None, "Bridge exited early")
                try:
                    with urlopen(base + "/api/mcp/status", timeout=3) as response:
                        status = json.load(response)
                    break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("Bridge did not respond")
            require(status["openCloudConfigured"] is configured, "Unexpected credential status")
            with urlopen(base + "/import/SHOP01", timeout=5) as response:
                bp = json.load(response)
            require(bp["root"]["name"] == "ShopModal" and bp["canvas"] == {"w": 640, "h": 440},
                    "SHOP01 changed")
            for method, route in [("GET", "/api/restyle-hud-script"), ("POST", "/api/restyle-hud")]:
                if recipe and method == "POST":
                    continue  # Never execute a recipe during validation.
                try:
                    with urlopen(Request(base + route, method=method), timeout=5) as response:
                        require(recipe and json.load(response)["code"], "Unexpected HUD response")
                except HTTPError as err:
                    require(not recipe and err.code == 404 and "Optional HUD" in json.load(err)["error"],
                            "Missing recipe was not handled")
            print(f"SHOP01 OK, recipe={recipe}, synthetic configuration={configured}")
        finally:
            proc.terminate()


def validate(worktree):
    git = lambda *args: subprocess.check_output(["git", *args], cwd=ROOT, encoding="utf8").splitlines()
    revision = git("rev-parse", "HEAD")[0]
    print("Base commit", revision, "overlay" if worktree else "committed files only", flush=True)
    artifacts = {name: digest(ROOT / name) for name in ARTIFACTS}
    tracked = set(git("ls-tree", "-r", "--name-only", revision))
    # Keep npm's deep package tree out of redirected Windows Temp paths.
    scratch = ROOT / "tmp"
    scratch.mkdir(exist_ok=True)
    require(scratch.resolve().parent == ROOT, "Unexpected validation directory")
    with tempfile.TemporaryDirectory(prefix="ftb-", dir=scratch) as tmp:
        temp = Path(tmp).resolve()
        root, runtime = temp / "checkout", temp / "runtime"
        paths = ["README.md", "docs", "skills", "shared", "fixtures/sample_shop_modal.json",
                 "mcp-server", "bridge-local", "scripts", "schema", "studio-plugin", "figma-plugin", "dist"]
        if any(p.startswith("templates/figma-starter/") for p in tracked):
            paths.append("templates/figma-starter")
        archive = temp / "source.zip"
        run(ROOT, "git", "archive", "--format=zip", "-o", str(archive), revision, "--", *paths)
        with ZipFile(archive) as bundle:
            bundle.extractall(root)
        if worktree:
            changes = git("diff", "--name-only", revision, "--", *paths)
            changes += git("ls-files", "--others", "--exclude-standard", "--", "docs", "skills", "templates/figma-starter",
                           "scripts/*.py", "figma-plugin/src/*.js", "shared/*.cjs", "mcp-server/*.mjs", "mcp-server/test/*.mjs",
                           "bridge-local/*.mjs", "bridge-local/AdvancedRuntime.luau")
            for name in changes:
                src = ROOT / name
                require(src.is_file() and not src.is_symlink() and src.resolve().is_relative_to(ROOT)
                        and (name == "dist/FigtoBlox.rbxm" or src.suffix in {".luau", ".md", ".json", ".txt", ".py", ".mjs", ".yaml", ".cjs", ".js", ".html", ".csv", ".png"}),
                        f"Review overlay manually: {name}")
                print("Overlay", name)
                tracked.add(name)
                (root / name).parent.mkdir(parents=True, exist_ok=True)
                (root / name).write_bytes(src.read_bytes() if src.suffix in {".png", ".rbxm"} else src.read_bytes().replace(b"\r\n", b"\n"))
        check_links(root, tracked)
        if (root / "templates/figma-starter/test.mjs").is_file():
            run(root, "node", "--test", "templates/figma-starter/test.mjs")
        copy_runtime(root, runtime)
        npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
        require(npm, "npm is required")
        print("Python", sys.version)
        for command in ("node", npm, "rojo"):
            run(root, command, "--version")
        for package in ("bridge-local", "mcp-server"):
            run(runtime, npm, "ci", "--prefix", package, "--ignore-scripts", "--no-audit", "--no-fund",
                "--prefer-offline", "--fetch-retries=1")
        run(runtime, "node", "--input-type=module", "-e",
            "import {toolDefinitions} from './mcp-server/tools.mjs'; console.log('MCP tools', toolDefinitions.length)")
        smoke(runtime, False)
        smoke(runtime, False, True)
        for package in ("bridge-local", "mcp-server"):
            modules = runtime / package / "node_modules"
            destination = root / package / "node_modules"
            try:
                modules.rename(destination)
            except PermissionError:
                # Windows may still hold a directory handle after the runtime smoke test.
                if os.name != "nt" or destination.exists():
                    raise
                shutil.copytree(modules, destination)
        smoke(root, True)
        run(root, sys.executable, "-m", "unittest", "discover", "-s", "scripts", "-p", "test_*.py")
        before = {name: (root / name).read_bytes() for name in ARTIFACTS}
        run(root, "node", "figma-plugin/build.mjs")
        tests = sorted((root / "mcp-server/test").glob("*.test.mjs"))
        require(tests, "No MCP tests found")
        run(root, "node", "--test", "--test-concurrency=1", *(str(p) for p in tests))
        run(root, "rojo", "build", "studio-plugin/default.project.json", "-o", str(temp / "check.rbxm"))
        for name, data in before.items():
            output = temp / "check.rbxm" if name.endswith(".rbxm") else root / name
            if name.endswith(".rbxm"):
                require(data == output.read_bytes(), f"Studio build differs: {name}")
            else:
                require(data.replace(b"\r\n", b"\n") == output.read_bytes().replace(b"\r\n", b"\n"),
                        f"Exporter build differs: {name}")
            require(digest(ROOT / name) == artifacts[name], f"Working artifact changed: {name}")
            print("Verified", name, digest(output))
    print("Phase 1 validation passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worktree", action="store_true", help="Overlay pending Phase 1 source and docs")
    validate(parser.parse_args().worktree)
