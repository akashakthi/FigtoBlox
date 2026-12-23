"""Optional offline triage for short English/Indonesian UI briefs. Never calls tools."""
import argparse
import json
import re

MODES = {
    "Review": r"audit|review|critique|evaluasi|ulas|croscek",
    "Full Workflow": r"full workflow|end.to.end|dari nol sampai|dari ide sampai|from (?:an? )?idea to",
    "Verify": r"verify|validate|qa|verifikasi|cek hasil|test in play|uji",
    "Export": r"setup|set up|install|connect|reconnect|bridge|preview|export|kirim|send to|upload",
    "Design System": r"design system|tokens?|palette|palet|atomic|components? kit|component library",
    "Prototype": r"prototyp\w*|prototip\w*|clickable|click.through",
    "Improve": r"improve|fix|repair|polish|redesign|perbaiki|benerin|rapi\w*|samakan|seragamkan|tambah\w*|add (?:motion|hover|press|animations?|feedback|juice)|animate|animasikan|kasih animasi",
    "Explore": r"concepts?|konsep|explore|directions?|alternatives?|variasi|moodboard|contoh|ide gaya",
    "Plan": r"plan|prd|gdd|requirements|wireframes?|lo.fi|user flow|rencana|petakan",
    "Discover": r"understand|discover|inspect|research|analys\w+|analisis|pahami|pelajari",
    "Design": r"design|create|build|buat\w*|bikin\w*|mockup|hi.fi|compose",
}
SURFACE = (r"ui|ux|figma|figtoblox|inventory|shop|hud|interface|screen\w*|menu|layout|buttons?|"
           r"tombol|panel|overlays?|dialogs?|modals?|pop[ -]?ups?|close (?:icon|size)|size close|"
           r"wireframes?|palette|component library|design system|prototype|prototipe|"
           r"art direction|game brief|game design|gdd|prd|user flow")
CREATIVE = {"Design", "Design System", "Full Workflow", "Explore"}


def suggest(prompt, *, style=False, layout=False, unsure=False, images=False, stale=False):
    text = prompt.casefold().replace("’", "'")
    has = lambda pat: bool(re.search(r"\b(?:" + pat + r")\b", text))
    if not has(SURFACE) or has(r"backend only|server only|tanpa ui|no ui|server logic only"):
        return {"mode": None, "next": "out-of-scope"}
    # Ignore negated actions for suggestions. Never use this parser as permission.
    clean = re.sub(r"\b(?:do not|don't|no|jangan|tanpa)\s+(?:edit|upload|export|send|kirim|build|generate|prototype)\b",
                   "", text)
    mode = next((name for name, pattern in MODES.items()
                 if re.search(r"\b(?:" + pattern + r")\b", clean)), None)
    if mode is None and re.search(r"\b(?:animasi|animation|motion|juice|juicy|hover|press)\b", clean):
        mode = "Improve"
    step = "clarify-task" if mode is None else "follow-mode"
    if mode in CREATIVE:
        if stale:
            step = "reconcile-brief"
        elif not style:
            undecided = unsure or has(r"unsure|not sure|belum tahu|bingung|show styles|pilihkan contoh")
            step = ("style-images" if images else "style-sketches") if undecided else "ask-style"
        elif not layout and mode != "Design System":
            step = "layout-images" if images else "layout-sketches"
        elif mode == "Design System":
            step = "specimen"
    elif mode == "Export":
        step = "check-connection"
    elif mode == "Review":
        step = "findings-only"
    return {"mode": mode, "next": step}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt")
    for flag in ("style", "layout", "unsure", "images", "stale"):
        parser.add_argument("--" + flag, action="store_true")
    print(json.dumps(suggest(**vars(parser.parse_args()))))
