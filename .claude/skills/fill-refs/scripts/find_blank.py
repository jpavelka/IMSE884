#!/usr/bin/env python3
"""List <Ref>/<Cite> tags whose id is missing or blank.

Usage: find_blank.py file.mdx ...
"""
import re
import sys
from pathlib import Path

# A tag, allowing ">" inside quoted or braced prop values (altLabel="$x>0$").
TAG = re.compile(r'''<(Ref|Cite)(?![\w-])(?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^<>"'{])*>''')
FILLED = re.compile(r'''(?<![\w-])id\s*=\s*(?:\{\s*)?["'`]\s*[^\s"'`]''')

found = 0
for arg in sys.argv[1:]:
    text = Path(arg).read_text()
    for m in TAG.finditer(text):
        if FILLED.search(m[0]):
            continue
        line = text.count('\n', 0, m.start()) + 1
        col = m.start() - text.rfind('\n', 0, m.start())
        print(f'{arg}:{line}:{col}: {m[0]}')
        found += 1
print(f'{found} blank tag(s).')
