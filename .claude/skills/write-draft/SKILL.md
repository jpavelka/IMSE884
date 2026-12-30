---
name: write-draft
description: Draft a section of the book (book/content/*.mdx) from an existing outline or from notes the author types, following the book's conventions for definitions, refs, citations, environments and voice. Use when the user asks to draft, write, flesh out, expand or "turn into prose" a section, subsection, chapter, proof, example or outline, even if they don't say "draft".
argument-hint: "[section id, heading or chapter, and/or notes]"
---

# Write a draft

## 1. Find the source and the target

The source is whatever `$ARGUMENTS` or the request gives: notes typed in the
message, or an outline already in a chapter (bullets under a heading, and
`{/* ... */}` notes). `5` means `book/content/05-*.mdx`. If both are given, the
typed notes win. If you can't tell which section or where new text should go,
ask.

Draft only what was asked for. Leave neighboring outlines alone.

## 2. Read before writing

- The whole target chapter, including outlines of later sections, so you don't
  use up their material or contradict it.
- Every existing definition, problem, theorem, algorithm and figure the section
  touches. Read the statement itself, not just its id. Find them by searching
  `book/content/*.mdx` for `id="..."`, `id: "..."`, `{#...}` and `{/* sec:`.
- Before defining a term, search for it (`title=` and `alt=` included). If it is
  already defined, `<Ref>` it instead. Check the appendices too.
- `book/katex-macros.ts`, and `packages/astro-math-book/README.md` for any
  component you aren't sure about.

## 3. Conventions

### Definitions

- Every new term gets its own `<Definition>`, the first time it is needed.
- **One term per block.** Paired terms (primal bound and dual bound) get two
  blocks, even if the sequencing is a bit awkward. If two terms depend on each
  other, each may `<Ref>` the other.
- `id="def:camelCase"`, `title` in Title Case, synonyms in `alt="A|B"`.
- The term need not appear in the body, since the title already names it. If
  the sentence would otherwise open with the term, drop it: "A method of ...",
  not "**Branch and bound** is a method of ...". Where the term does appear in
  the body, bold it: "Given a graph $G=(V,E)$, a **matching** is ...".
- State the setting inside the box ("Given a graph $G=(V,E)$, ..."), so it
  makes sense on its own in a tooltip or the glossary.
- Motivate it in the prose first, and follow with what it means or an example.
- Never drop a definition in without a transition. The sentence or two before it
  should say what it will give us: the question it answers or the gap it fills.
  Don't shy away from naming the term there, in italics, just before the box:
  "How do we select the variable to branch on? A process for making this
  decision is known as a _branching rule_."

### Cross-references

- Use `<Ref>` when talking about anything already defined or stated: terms,
  problems, theorems, algorithms, figures, tables, equations, sections. That
  includes uses inside definitions, theorems, proofs and captions. Ref the
  first mention in each paragraph or environment, not every repeat.
- **Exception: `<Problem>`s are `<Ref>`ed every time** they are mentioned, even
  twice in one sentence. This includes short names ("knapsack", "TSP", "LP",
  "IP"): write `<Ref id="prob:..."/>`, with `altLabel` if the sentence needs
  other wording. Where the name is part of a longer defined term ("LP
  relaxation"), ref the term instead.
- Never type a number or name by hand ("Chapter 5", "the TSP problem"). Use
  `<Ref id="sec:..."/>` or `<Ref id="prob:tsp"/>`.
- A definition ref renders its title. Mid-sentence, add
  `textTransform="lowercase"`. For plurals or other forms, use
  `altLabel="trees"`.
- The rendered text of a theorem, figure or section ref already includes its
  type, so don't write "Theorem <Ref .../>".
- Ref only ids that exist, or that this draft creates. If something needs a
  target that doesn't exist, say so in the report.

### Anchors for lines

- Feel free to add ids to individual algorithm lines and equation lines, in new
  text and in existing blocks the draft talks about, even if only some future
  draft might ref them. An unused anchor costs nothing.
  - Algorithm lines: `id="algoStep:camelCase"` on `<AlgoStep>`, `<AlgoWhile>`,
    `<AlgoFor>`, `<AlgoIf>`, `<AlgoElse>` and so on.
  - Equation lines: `id: "eq:camelCase"` on a row of `<AnnotatedAlign>` or
    `<SubEquations>`. A `$$` block only takes one id, for the whole block
    (`$${#eq:...}`).
- If a sentence should point at one line of a `$$` block, rewrite the block as
  an `<AnnotatedAlign>`, following the conversion rules in
  `.claude/commands/to-annotated-align.md`. This applies to existing blocks
  too. Keep the block's `{#eq:...}` id as the component's `id` prop so refs to
  it still work, leave the math itself unchanged, and mention the conversion in
  the report.
- When a sentence is about a particular line (a step of an algorithm, one
  constraint of a formulation), ref that line, not just the whole thing.
- A line ref renders as "<Algorithm name>, line N". Add `short` ("line N") if
  the algorithm is named in the same paragraph or proof, or sits directly
  above. Leave it off otherwise.
- On a line that opens a block, `showChildren` covers the whole block (renders
  as "lines M-N"). An `<AlgoElse>` isn't part of its `<AlgoIf>`, so ref both
  if you mean both.

### Citations

- `<Cite>` goes in the surrounding prose, **never inside** a Definition,
  Theorem, Lemma, Proposition or Corollary.
- If working a citation into a sentence feels forced, such as a sentence that
  exists mostly to hold its sources, keep the prose plain and put the citation
  in a footnote: `<Footnote/>` in the sentence, then a `<FootnoteBody>` like
  "See <Cite .../> and <Cite .../>." The rules here (`<Revisit>`, no cites
  inside theorem environments) apply in footnotes too.
- Prefer keys already in `book/references.bib`. You may add a new source, on
  these conditions:
  - Look it up online. Never write an entry from memory. If you can't confirm
    it, don't add it, and say so in the report.
  - Give the entry a `url` or `doi` the author can check, preferably `url`,
    which the bibliography shows.
  - Wrap every `<Cite>` of it in an inline `<Revisit>` until the author approves
    it. The `reason` says what it is cited for, and whether you read the work
    itself or only confirmed that it exists:
    `<Revisit reason="New source. ..."><Cite id="key"/></Revisit>`
- Never invent a page number or attribution.
- Let the citation itself be the noun, without naming the authors first. Write
  "as shown in <Cite .../>", not "as shown by Land and Doig in <Cite .../>" or
  "due to Land and Doig <Cite .../>". It renders in parentheses, "as shown in
  (Land and Doig, 1960)", which is fine.

### Checking against textbooks

`local/sources/` (ignored by git) holds the author's copies of textbooks. When
one covers the topic, check the draft against it, especially who is credited
for what.

- Extract the text once, beside the PDF, and search that:
  `pdftotext -layout local/sources/<book>.pdf local/sources/<book>.txt`
- Read only the chapter's Notes and the references they cite. Read more of a
  chapter only if asked.
- For each historical attribution, give the location in the `<Revisit>` reason:
  book, chapter, Notes, reference number and page as printed in the book, e.g.
  "Wolsey ch. N, Notes, ref. [n], p. X". Only quote numbers you found in the
  file.
- If the book doesn't support the claim, or credits someone else, say so.
- Never copy its wording or figures into the book.

### Results, problems and floats

- Claims worth citing go in `<Theorem>`, `<Lemma>`, `<Proposition>` or
  `<Corollary>` with a `title`, followed by `<Proof>`. Use `<Proof sketch>`
  when steps are skipped, and say so in the text when we don't prove it at all.
- New problems use `<Problem>` with `<ProblemInstance>` and
  `<ProblemQuestion>`. Algorithms use `<Algorithm>` and the `Algo*` components.
- Every environment, figure, table and heading gets an id with the usual prefix
  (`def:`, `thm:`, `lem:`, `prop:`, `cor:`, `prob:`, `algo:`, `fig:`, `tab:`,
  `eq:`, `sec:`). Keep the ids an outline already has: others may ref them.
- Headings are sentence case with `{/* sec:camelCase */}`. Label an equation
  block (`$${#eq:...}`) if it is referred to or likely to be later. See
  "Anchors for lines" for single lines.
- Put opening and closing tags of numbered environments on their own lines, or
  they get no registry entry.
- Add any new component to the file's import line.

### Parentheticals and footnotes

- A short parenthetical inside the exposition is good. As one gets longer, lean
  toward a footnote instead, so the aside doesn't distract from the main thread.
- A full-sentence aside is usually a footnote. For example, after "so $s_1$
  enters", the remark "With more than one candidate, a ratio test would pick the
  one that keeps the objective row dual feasible." is a footnote, not a
  parenthetical.
- Write them as `<Footnote>short</Footnote>`, or `<Footnote/>` with a
  `<FootnoteBody>` for longer ones.

### Voice and pedagogy

- Informal and first person: "we", "let's", contractions, the odd joke.
  Write like the neighboring sections. Avoid em dashes and stiff textbook
  phrasing.
- Open a section by connecting it to what came before and saying why we care.
  End by setting up what's next.
- Intuition and a concrete case first, then the formal statement, then what it
  buys us.
- Reuse the book's running instances (the independent set, knapsack and other
  examples already in earlier chapters) over inventing new ones.
- Stick to the book's notation and macros.

### Figures

Reuse an existing figure when one fits, and write simple tables and `<Graph>`
figures inline. Don't build a new React component unless asked. Instead leave a
TODO (below) where the figure belongs, and don't write prose that depends on
seeing it.

### TODOs

Anything left for the author to do goes in a `<Revisit>` block where it belongs,
so it shows on the site. Never use a `{/* ... */}` comment for this: the author
won't see it.

    <Revisit reason="TODO figure">

    What it should show.

    </Revisit>

## 4. Write

Edit the chapter in place. The outline bullets become the prose. Follow their
order and content; they are the author's decisions. A bullet you can't use, or
that looks wrong, gets reported rather than silently dropped or changed, and
stays in the file in a `<Revisit>` block whose reason says why.

Wrap the new text, below its heading, in

    <Revisit reason="Drafted section, needs review">

    ...

    </Revisit>

with blank lines inside the tags. Leave `draft` frontmatter as it is.

Verify every number, example and proof step. Compute examples with a script
rather than by hand, and check that definitions match how later outlines and
chapters use the term.

Don't run a build. Don't commit. Do run:

    python3 .claude/skills/review-manuscript/scripts/check_refs.py <file>

## 5. Report

Briefly:

- what was drafted, and the new definitions and results by id;
- anything you added that the source didn't ask for, and any judgment call;
- anything left out, unverified or missing (figures, sources, ref targets).

Don't paste the draft into the chat.
