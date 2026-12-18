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

End by asking which A items to apply: `all`, `none`, a selection such as
`A1-A5, A8`, or `all except A3`. Then stop and wait. Ask in plain text, since
the choice can span dozens of items.

If B has more than about ten items, also save the full report to
`local/reviews/<chapter>-<YYYY-MM-DD>.md` (ignored by git) and give the path,
so the author can work through it over time.

## 5. Apply the selection

Edit only the chosen A items. Match on the quoted text rather than line
numbers, which may have moved, and change nothing else nearby. If an item no
longer matches because the author edited the file, skip it and say so.

Rerun the reference check if any `[ref]` item was applied. Report what was
applied and what was skipped, then point back to list B. Leave B to the author
unless they ask for help with a specific item. Don't commit.
