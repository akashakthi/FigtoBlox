"""Insert owner-supplied public Figma links into the README. Does not change sharing."""
from pathlib import Path
import argparse
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def public_url(raw, kinds):
    url = urlsplit(raw)
    if url.scheme != "https" or url.netloc not in {"www.figma.com", "figma.com"}:
        raise ValueError("Use a Figma HTTPS share link")
    path = url.path.split("/")
    if len(path) < 3 or path[1] not in kinds or not re.fullmatch(r"[a-zA-Z0-9]+", path[2]):
        raise ValueError("Check the Figma link type and file key")
    if re.search(r"[()<>\s\\]", url.path):
        raise ValueError("Use an encoded Figma link")
    keep = {"node-id", "page-id", "starting-point-node-id", "scaling", "content-scaling"}
    query = urlencode([(k,v) for k,v in parse_qsl(url.query) if k in keep])
    return urlunsplit((url.scheme, url.netloc, url.path, query, ""))


def linked(text, design, prototype=None):
    links = ["[Explore the design file](" + public_url(design, {"design", "file"}) + ")"]
    if prototype:
        links.append("[Play the prototype](" + public_url(prototype, {"proto"}) + ")")
    start, end = "<!-- city-watch-links -->", "<!-- /city-watch-links -->"
    if text.count(start) != 1 or text.count(end) != 1 or text.index(end) < text.index(start):
        raise ValueError("Missing or ambiguous README markers")
    return text.split(start)[0] + start + "\n" + " · ".join(links) + "\n" + end + text.split(end)[1]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("design")
    parser.add_argument("--prototype")
    args = parser.parse_args()
    readme = Path(__file__).resolve().parents[1] / "README.md"
    result = linked(readme.read_text(encoding="utf8"), args.design, args.prototype)
    readme.write_text(result, encoding="utf8", newline="\n")
