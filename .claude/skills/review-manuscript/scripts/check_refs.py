#!/usr/bin/env python3
"""Report broken <Ref>/<Cite> targets and duplicate labels in book/content.

Usage (from the repo root): check_refs.py [chapter.mdx ...]
Labels are always collected from every chapter; arguments only limit which
files get reported on. Reads source files, so no build is needed.
"""
import re
import sys
from collections import defaultdict
from pathlib import Path

LABEL_PATTERNS = [
    r'(?<![\w-])id=["\']([^"\']+)["\']',        # <Theorem id="...">
    r'\bid:\s*["\']([^"\']+)["\']',             # AnnotatedAlign rows
    r'\{#([\w:.-]+)\}',                         # $${#eq:...}
    r'\{/\*\s*#?([\w:.-]+:[\w.-]+)\s*\*/\}',    # heading {/* sec:... */}
    r'^chapterId:\s*["\']?([\w:.-]+)',
]
USE = re.compile(r'<(Ref|Cite|Revisit)\b[^>]*?(?<![\w-])id=["\']([^"\']+)["\']')


def blank_comments(text):
    """Blank out {/* prose */} comments, keeping line numbers and labels."""
    def repl(m):
        if re.fullmatch(r'\{/\*\s*#?[\w:.-]+\s*\*/\}', m[0]):
            return m[0]
        return re.sub(r'[^\n]', ' ', m[0])
    return re.sub(r'\{/\*.*?\*/\}', repl, text, flags=re.S)


root = Path('book/content')
if not root.is_dir():
    sys.exit('Run from the repo root (book/content not found).')

bib = set(re.findall(r'@\w+\{\s*([^,\s]+)\s*,', Path('book/references.bib').read_text()))
wanted = {Path(a).name for a in sys.argv[1:]}
labels, uses = defaultdict(list), []

for path in sorted(root.glob('*.mdx')):
    text = blank_comments(path.read_text())
    used_spans = []
    for m in USE.finditer(text):
        line = text.count('\n', 0, m.start()) + 1
        uses.append((path.name, line, m[1], m[2]))
        used_spans.append(m.span())
    for pattern in LABEL_PATTERNS:
        for m in re.finditer(pattern, text, flags=re.M):
            if any(a <= m.start() < b for a, b in used_spans):
                continue
            line = text.count('\n', 0, m.start()) + 1
            labels[m[1]].append((path.name, line))

problems = []
for name, line, tag, target in uses:
    known = bib if tag == 'Cite' else labels
    if target not in known and (not wanted or name in wanted):
        problems.append(f'{name}:{line}: <{tag}> target "{target}" not found')
for label, places in labels.items():
    # unprefixed ids ("a", "1") are graph nodes inside figures, not labels
    if ':' in label and len(places) > 1 and (not wanted or wanted & {p[0] for p in places}):
        where = ', '.join(f'{n}:{l}' for n, l in places)
        problems.append(f'duplicate label "{label}": {where}')

print('\n'.join(problems) or 'No broken references or duplicate labels.')
