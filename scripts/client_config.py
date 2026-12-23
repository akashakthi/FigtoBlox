"""Validated edits limited to one local stdio registration."""
import copy
import json
import re
import tomllib


def yaml_module():
    try:
        import yaml
    except ImportError as exc:
        raise ValueError("Hermes connector needs PyYAML. Run python -m pip install PyYAML") from exc
    return yaml


def unique(items):
    result = {}
    for name, value in items:
        if name in result:
            raise ValueError("Duplicate configuration key")
        result[name] = value
    return result


def parse(text, kind):
    if kind == "toml":
        config = tomllib.loads(text)
    elif kind == "yaml":
        yaml = yaml_module()

        class Loader(yaml.SafeLoader):
            def construct_mapping(self, node, deep=False):
                return unique((self.construct_object(k, deep), self.construct_object(v, deep))
                              for k, v in node.value)

        try:
            config = yaml.load(text, Loader=Loader) if text.strip() else {}
        except yaml.YAMLError:
            raise ValueError("Invalid YAML. Check syntax before setup.") from None
    else:
        config = json.loads(text, object_pairs_hook=unique) if text.strip() else {}
    if not isinstance(config, dict):
        raise ValueError("Expected a configuration object")
    return config


def key(kind):
    return "mcpServers" if kind == "json" else "mcp_servers"


def entry(config, kind):
    servers = config.get(key(kind), {})
    if not isinstance(servers, dict) or not isinstance(servers.get("figtoblox", {}), dict):
        raise ValueError("Expected MCP server mappings")
    return servers.get("figtoblox")


def edit(text, kind, values, remove_parent=False):
    """Keep comments outside the managed section. Reject ambiguous layouts."""
    normalized = text.replace("\r\n", "\n")
    expected = copy.deepcopy(parse(normalized, kind))
    servers = expected.setdefault(key(kind), {})
    if values is None:
        servers.pop("figtoblox", None)
        if not servers and remove_parent:
            expected.pop(key(kind))
    else:
        servers["figtoblox"] = values
    if kind == "json":
        result = json.dumps(expected, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    elif kind == "toml":
        start = re.search(r"(?m)^\[mcp_servers\.figtoblox\][ \t]*(?:#.*)?$", normalized)
        block = ""
        if values is not None:
            block = "[mcp_servers.figtoblox]\n" + "".join(
                k + " = " + json.dumps(v, ensure_ascii=False) + "\n" for k, v in values.items())
        if start:
            tail = re.search(r"(?m)^\s*\[", normalized[start.end():])
            end = start.end() + tail.start() if tail else len(normalized)
            result = normalized[:start.start()] + block + normalized[end:]
        else:
            result = normalized + ("\n" if normalized else "") + block
    else:
        yaml = yaml_module()
        header = re.search(r"(?m)^mcp_servers:[ \t]*(?:\{\})?[ \t]*(?:#.*)?$", normalized)
        body = ""
        if values is not None:
            data = yaml.safe_dump({"figtoblox": values}, sort_keys=False, allow_unicode=True)
            body = "".join("  " + ln for ln in data.splitlines(keepends=True))
        if not header:
            result = normalized + ("\n" if normalized else "") + "mcp_servers:\n" + body
        else:
            tail = re.search(r"(?m)^[^\s#]", normalized[header.end():])
            end = header.end() + tail.start() if tail else len(normalized)
            section = normalized[header.end():end]
            match = re.search(r"(?m)^  figtoblox:[ \t]*(?:#.*)?$", section)
            if match:
                after = re.search(r"(?m)^  [^\s#]", section[match.end():])
                stop = match.end() + after.start() if after else len(section)
                section = section[:match.start()] + body + section[stop:]
            else:
                section = section.rstrip() + "\n" + body
            title = header[0].replace("{}", "").rstrip()
            if not servers:
                title = "mcp_servers: {}" if not remove_parent else ""
            result = normalized[:header.start()] + title + section + normalized[end:]
    if parse(result, kind) != expected:
        raise ValueError("Cannot preserve all configuration fields. Use the manual merge path.")
    return result.replace("\n", "\r\n") if "\r\n" in text else result


def command(kind, node, server):
    values = {"command": str(node), "args": [str(server)]}
    if kind == "toml":
        values.update(startup_timeout_sec=20, tool_timeout_sec=240)
    if kind == "yaml":
        values.update(enabled=True, connect_timeout=20, timeout=240)
    return values
