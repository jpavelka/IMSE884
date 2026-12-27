---
name: review-manuscript
description: Proofread and critically review chapters of the book (book/content/*.mdx) for typos, grammar, math and logic errors, ambiguities, notation drift and broken references. Fixes the mechanical issues the author picks and lists the judgment calls for the author. Use whenever the user asks to review, proofread, copyedit, check or "look over" a chapter, section, appendix, draft or manuscript, even if they only mention typos.
argument-hint: "[chapter file, number or section]"
---

# Review manuscript

The author wants the same two-stage review every time: first the easy fixes,
which they can hand off to you in whole or in part, then the items that need
their judgment, which they will work through themselves.

## 1. Settle the scope

Use whatever chapters or sections `$ARGUMENTS` or the request names (`5` means
`book/content/05-*.mdx`). If nothing is named, review the chapters with
uncommitted changes and say which ones you picked. If there are none, ask.

Review the whole of each chosen file or section, not only the diff: many errors
are a mismatch between new text and old.

## 2. Review (no edits yet)

Run the reference check first:

    python3 .claude/skills/review-manuscript/scripts/check_refs.py <files>

Besides broken and duplicate targets, it reports every chapter without a
`chapterId` and every heading, at any depth, without a `{/* sec:... */}` id.
All of them need one so they can be `<Ref>`'d. Report each as an A item tagged
`[ref]`, proposing an unused `sec:camelCaseName` id that follows its neighbors.

Then read the text in full, in order, as a sharp student meeting it for the
first time. Look for:

- **Language:** typos, doubled or missing words, agreement, punctuation,
  inconsistent spelling or hyphenation.
- **Math:** redo the arithmetic and algebra in examples. Check inequality
  directions, indices, dimensions, quantifiers, domains and edge cases
  (empty set, unbounded, zero).
- **Logic:** proof steps that don't follow, missing hypotheses, claims stronger
  than what was shown, circular or forward dependencies.
- **Consistency:** terms or symbols used before definition or in two senses;
  definitions that disagree with later use; macros from `book/katex-macros.ts`
  bypassed in a way that changes how things render.
- **Prose against its surroundings:** do numbers and descriptions in the text
  and captions match the equations and the figure component
  (`book/src/components/`)? Does each `<Ref>` point at the thing the sentence
  is talking about, and read correctly once rendered?
- **Clarity:** sentences with two readings, unclear "this"/"it", missing steps
  a student would stumble on.
- **Unfinished material:** stubs and TODOs. Note them once; don't critique
  an outline as if it were finished prose.

The book has an informal, first-person voice. Contractions, asides and jokes
are intentional, so don't flag or smooth them.

Before reporting a math or logic problem, reread the surrounding text and
confirm it really is one. If you can't settle it, say that you're unsure.

## 3. Sort into two lists

The test for **A (easy fix)**: there is one obviously right correction, and the
author would have nothing to weigh. Typos, grammar slips, a broken ref with an
unambiguous target, an arithmetic slip that can be verified. Tag any that
change math, code or a reference target with `[math]` or `[ref]` so the author
can look harder at those.

Everything else is **B (author's call)**: rewording, anything with more than
one reasonable fix, a change to what is claimed, gaps in proofs, structure,
pedagogy, style preferences. When in doubt, choose B. A wrong item in A can be
applied without ever being read closely.

## 4. Report

Number items so they can be picked by ID. Give the file and line, and enough
quoted text to judge the item without opening the file.

    ## A. Easy fixes (N)
    A1. 05-easyOpt.mdx:42: "the the polytope" → "the polytope"
    A2. 05-easyOpt.mdx:97 [math]: "≤ 30" → "≤ 15" (restates the constraint above)

    ## B. Your call (M)
    ### Errors (wrong as written)
    B1. file:line: "quote"
        Problem: what is wrong or confusing, and for whom.
        Options: one or two concrete fixes.
    ### Ambiguities and gaps
    ### Suggestions (optional)

List every A item individually, grouping only identical repeats. Order B by how
much it matters, and keep optional suggestions few. Don't pad either list; an
empty section is a fine result.

Always save the findings for the interactive review page (below). If B has more
than about ten items, also save the full report to
`local/reviews/<chapter>-<YYYY-MM-DD>.md` (ignored by git) and give the path.

End by offering both ways to proceed, then stop and wait:

- **Interactively** (any item): suggest committing the working changes first, so
  that `git diff` shows only what the review changed, then run
  `python3 .claude/skills/review-manuscript/scripts/review_ui.py` in a separate
  terminal and open the link it prints.
- **In chat** (A items): reply `all`, `none`, a selection such as `A1-A5, A8`,
  or `all except A3`. Ask in plain text, since the choice can span dozens of
  items.

### Review data file

Write `local/reviews/<chapter>-<YYYY-MM-DD>.json`, with every A and B item:

    {
      "title": "Chapter 5, 2026-12-25",
      "items": [{
        "id": "B1",
        "file": "book/content/05-easyOpt.mdx",
        "group": "Errors",
        "title": "one line",
        "tags": ["math"],
        "problem": "what is wrong and why; `backticks` show as code",
        "line": 821,
        "anchors": ["exact text to show, if no option quotes it"],
        "options": [{
          "label": "what this fix does",
          "changes": [{"old": "exact text in the file", "new": "replacement"}]
        }]
      }]
    }

- `group` is `Easy fixes`, `Errors`, `Ambiguities and gaps` or `Suggestions`.
- Each `old` and anchor must occur exactly once in the file. Quote enough to be
  unique, but no more, so that applying one item doesn't break another.
- To insert or delete, include neighboring text in `old`.
- One option can hold several changes (say, both halves of a renamed tag). Give
  each reasonable fix its own option. If there is no concrete fix, give only
  `anchors` and the author will edit by hand.
- Replacement text must be ready to publish, in the author's voice.

Then run `review_ui.py --check <file>.json` and fix whatever it reports.

## 5. Apply the selection

Items closed in the review
page carry a `status` in the JSON file; don't apply them again.

Edit only the chosen A items. Match on the quoted text rather than line
numbers, which may have moved, and change nothing else nearby. If an item no
longer matches because the author edited the file, skip it and say so.

Rerun the reference check if any `[ref]` item was applied. Report what was
applied and what was skipped, then point back to list B. Leave B to the author
unless they ask for help with a specific item. Don't commit.
