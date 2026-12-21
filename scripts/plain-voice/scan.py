#!/usr/bin/env python3
"""Plain Voice scanner: flags AI tells and house-style breaks in Markdown/MDX/text.

Usage: scan.py [--fix-titles] <file|dir>...
Exit 0 when clean, 1 when anything is flagged. --fix-titles first rewrites
headings and title/navTitle frontmatter to Title Case in place.

Skips fenced code, inline `code`, and non-prose frontmatter. End a line with
<!-- voice-ok --> to accept a deliberate exception. Banned words come from
banned-words.txt next to this file. See SKILL.md for the rules.
"""
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent


def load_banned() -> re.Pattern:
    words = [
        w.strip()
        for w in (HERE / "banned-words.txt").read_text(encoding="utf-8").splitlines()
        if w.strip() and not w.lstrip().startswith("#")
    ]
    return re.compile(rf"\b({'|'.join(words)})\b", re.I)


BANNED = load_banned()

# Common British spellings → American. Matched as whole words.
BRITISH = {
    "colour": "color", "colours": "colors", "coloured": "colored", "behaviour": "behavior",
    "behaviours": "behaviors", "favourite": "favorite", "honour": "honor", "labour": "labor",
    "organise": "organize", "organised": "organized", "organisation": "organization",
    "recognise": "recognize", "realise": "realize", "summarise": "summarize",
    "normalise": "normalize", "normalised": "normalized", "serialise": "serialize",
    "initialise": "initialize", "optimise": "optimize", "optimised": "optimized",
    "customise": "customize", "prioritise": "prioritize", "analyse": "analyze",
    "licence": "license", "catalogue": "catalog", "centre": "center", "metre": "meter",
    "cancelled": "canceled", "cancelling": "canceling", "modelling": "modeling",
    "travelled": "traveled", "labelled": "labeled", "labelling": "labeling",
    "grey": "gray", "defence": "defense", "offence": "offense", "whilst": "while",
    "amongst": "among", "towards": "toward", "artefact": "artifact",
}
BRITISH_RX = re.compile(rf"\b({'|'.join(BRITISH)})\b", re.I)

# Words kept lowercase in Title Case unless first or last.
MINOR = set(
    "a an the and but or nor for so yet as at by in of off on per to up via vs vs. from with into onto over than".split()
)

BENEFIT = re.compile(
    r"\b(fast|faster|fastest|simple|easy|reliable|secure|safe|typed|reproducible|everywhere|anywhere|flexible|lightweight|modern|zero|pinned|instant|scalable|portable|consistent|predictable)\b",
    re.I,
)

CHECKS = [
    ("filler opener", re.compile(r"\b(in today's|whether you're|it's worth noting|it is worth noting|simply|rest assured|don't worry|with ease|at the end of the day|let's dive|dive in)\b", re.I)),
    ("not-just pivot", re.compile(r"\bnot (just|only|merely) [^.]{1,40}\b(but|it's)\b|\bit's not [^.]{1,40}, it's\b", re.I)),
    ("negation tricolon", re.compile(r"\b[Nn]o [^,.;]{1,30}, no [^,.;]{1,30}, (and )?no\b")),
    ("bare 'Not X.' fragment", re.compile(r"^\s*([-*]\s+)?(\*\*)?Not (a|an|the|live|for)\b[^.]{0,40}\.(\*\*)?\s*$")),
    ("learn-more link", re.compile(r"\[(learn more|read more|click here|here|this)\]", re.I)),
]
BOLD_LABEL = re.compile(r"^\s*[-*]\s+\*\*([^*]{2,60})\*\*")
HEADING = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")
INLINE_CODE = re.compile(r"`[^`]*`")
LINK_URL = re.compile(r"\]\([^)]*\)")


def prose(line: str) -> str:
    """Line with inline code and link targets removed."""
    return LINK_URL.sub("]", INLINE_CODE.sub("`code`", line))


KEEP = re.compile(r"^(npm|pnpm|npx|bunx|macOS|iOS|iPadOS|e\.g\.|i\.e\.|vs\.?)$")


def codeish(w: str) -> bool:
    """Identifiers and other tokens whose case must not change."""
    core = w.rstrip(".:,;!?")
    return bool(
        KEEP.match(core)
        or re.search(r"[A-Z]", core[1:])  # camelCase, TCGError, iOS
        or re.search(r"[._/()\d@:]", core.strip("."))  # tcg.cards, bun:sqlite, v2, @scope
    )


def _words(text: str) -> list[re.Match]:
    return list(re.finditer(r"`[^`]*`|[A-Za-z][\w'’.:@/()-]*", text))


def title_case(text: str) -> str:
    """Rewrite text in Title Case (see SKILL.md), leaving code and identifiers alone."""
    ms = _words(text)
    out, last = [], 0
    for i, m in enumerate(ms):
        out.append(text[last : m.start()])
        w = m.group(0)
        prev = text[: m.start()].rstrip()
        edge = i == 0 or i == len(ms) - 1 or prev.endswith((":", "("))
        if w.startswith("`") or codeish(w):
            out.append(w)
        else:
            parts = w.split("-")
            fixed = []
            for j, part in enumerate(parts):
                low = part.lower().rstrip(".,;:!?")
                part_edge = edge and (j == 0 or j == len(parts) - 1)
                if low in MINOR and not part_edge and not (j == 0 and i == 0):
                    fixed.append(part.lower())
                else:
                    fixed.append(part[:1].upper() + part[1:])
            out.append("-".join(fixed))
        last = m.end()
    out.append(text[last:])
    return "".join(out)


def title_case_problems(text: str) -> list[str]:
    want = title_case(text)
    if want == text:
        return []
    a, b = _words(text), _words(want)
    return [x.group(0) for x, y in zip(a, b) if x.group(0) != y.group(0)]


def fix_titles(path: pathlib.Path) -> int:
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    fence, front, changed = False, False, 0
    for i, raw in enumerate(lines):
        line = raw.rstrip("\n")
        if i == 0 and line.strip() == "---":
            front = True
            continue
        if front:
            if line.strip() == "---":
                front = False
                continue
            m = re.match(r"^((?:title|navTitle)\s*:\s*)(.*)$", line)
            if m and not m.group(2).startswith(("@", '"@')):
                new = m.group(1) + title_case(m.group(2))
                if new != line:
                    lines[i], changed = new + "\n", changed + 1
            continue
        if line.lstrip().startswith("```"):
            fence = not fence
            continue
        h = None if fence else HEADING.match(line)
        if h:
            new = f"{h.group(1)} {title_case(h.group(2))}"
            if new != line:
                lines[i], changed = new + "\n", changed + 1
    if changed:
        path.write_text("".join(lines), encoding="utf-8")
        print(f"{path}: {changed} title(s) fixed")
    return changed


def scan(path: pathlib.Path) -> int:
    hits = 0
    lines = path.read_text(encoding="utf-8").splitlines()
    fence = False
    front = False
    in_cards = False
    is_faq = "faq" in path.name.lower()
    run: list[tuple[int, str, str]] = []  # consecutive bold-label bullets

    def report(n: int, rule: str, text: str) -> None:
        nonlocal hits
        hits += 1
        print(f"{path}:{n}  [{rule}]  {text.strip()[:110]}")

    def flush_run() -> None:
        benefit = [r for r in run if BENEFIT.search(r[1]) or BANNED.search(r[1])]
        if len(run) >= 3 and len(benefit) >= 2:
            for n, _, raw in run:
                report(n, "marketing grid", raw)
        run.clear()

    for n, raw in enumerate(lines, 1):
        line = raw
        if n == 1 and line.strip() == "---":
            front = True
            continue
        if front:
            if line.strip() == "---":
                front = False
                continue
            m = re.match(r"^(title|description|eyebrow|navTitle)\s*:\s*(.*)$", line)
            if not m:
                continue
            line = m.group(2)
            if m.group(1) in ("title", "navTitle") and not line.startswith("@"):
                bad = title_case_problems(line.strip("\"'"))
                if bad:
                    report(n, f"title case: {', '.join(bad)}", raw)
        if raw.lstrip().startswith("```"):
            fence = not fence
            continue
        if fence or raw.rstrip().endswith("<!-- voice-ok -->"):
            continue
        if raw.strip().startswith(":::cards"):
            in_cards = True
        elif raw.strip() == ":::":
            in_cards = False

        text = prose(line)
        if in_cards:
            # the " — " after an item's title is directive syntax, and "#152" a sprite
            text = re.sub(r"(\]|\*\*)\s+—\s+", r"\1 ", text, count=1)

        bl = BOLD_LABEL.match(raw)
        if bl and not in_cards:
            run.append((n, bl.group(1), raw))
        else:
            flush_run()
        if bl and in_cards and (BENEFIT.search(bl.group(1)) or BANNED.search(bl.group(1))):
            report(n, "marketing grid (cards)", raw)

        h = HEADING.match(raw)
        if h:
            heading = h.group(2)
            if heading.rstrip().endswith("?") and not is_faq:
                report(n, "rhetorical heading", raw)
            bad = title_case_problems(heading)
            if bad:
                report(n, f"title case: {', '.join(bad)}", raw)

        if "—" in text or re.search(r"\s--\s", text):
            report(n, "em dash", raw)
        if BANNED.search(text):
            report(n, f"banned word: {BANNED.search(text).group(0)}", raw)
        for m in BRITISH_RX.finditer(text):
            report(n, f"British spelling: {m.group(0)} → {BRITISH[m.group(0).lower()]}", raw)
        for name, rx in CHECKS:
            if rx.search(text):
                report(n, name, raw)
    flush_run()
    return hits


def main() -> None:
    args = sys.argv[1:]
    fix = "--fix-titles" in args
    targets = [a for a in args if a != "--fix-titles"] or ["."]
    total = 0
    for t in targets:
        p = pathlib.Path(t)
        files = [p] if p.is_file() else sorted(
            f
            for ext in ("*.md", "*.mdx", "*.txt")
            for f in p.rglob(ext)
            if "node_modules" not in f.parts and f.name not in ("banned-words.txt", "llms.txt", "llms-full.txt")
        )
        for f in files:
            if fix:
                fix_titles(f)
            total += scan(f)
    print(f"\n{total} flag(s)")
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
