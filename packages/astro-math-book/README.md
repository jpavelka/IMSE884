# astro-math-book

An [Astro](https://astro.build) integration for building academic math textbook sites. Provides automatic equation numbering, cross-references, bibliography support, theorem/definition environments, and a responsive textbook layout.

## Quick start

```bash
npx create-astro-math-book
```

This scaffolds a minimal book directory (`book/` by default — you'll be prompted for an alternative name if that already exists) containing all the files needed to start writing. Then:

```bash
cd book
npm install
npm run dev
```

## Installation

To add `astro-math-book` to an existing Astro project (Astro 7+, Node ≥ 22.23.4):

```bash
npm install astro-math-book
```

Add the integration to your Astro config:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import { mathBook } from 'astro-math-book';

export default defineConfig({
  integrations: [
    mathBook({
      katexMacros: {
        '\\RR': '\\mathbb{R}',
        '\\NN': '\\mathbb{N}',
        '\\eps': '\\varepsilon',
      },
    }),
  ],
});
```

Set up your content collection using the provided schema:

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { chapterSchema } from 'astro-math-book';

const chapters = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './content' }),
  schema: chapterSchema,
});

export const collections = { chapters };
```

`chapterSchema` defines all the frontmatter fields consumed by the framework (`title`, `chapter`, `bookPart`, `order`, `section`, `pagefind`, etc.). Extend it with `chapterSchema.extend({...})` if your book needs additional fields.

## Features

- **Automatic numbering** — Equations, theorems, definitions, lemmas, figures, and tables are numbered sequentially per chapter (e.g. "2.3").
- **Cross-references** — `<Ref id="thm:main" />` renders a clickable link with a hover tooltip showing the referenced content. Sections can be labeled with `{/* sec:id */}` and referenced as `§1.2`.
- **Math environments** — Styled theorem, definition, lemma, corollary, and remark blocks with optional titles and proof links.
- **Bibliography** — Parse `.bib` files and render formatted citations with hover previews.
- **Sub-equations** — Multi-line aligned equations where each line can be independently labeled and referenced.
- **KaTeX macros** — Custom macros available everywhere in your content.
- **Textbook layout** — Responsive three-column layout with sidebar navigation, an "On this page" table of contents headed by the chapter number and title, scroll-spy, theme toggle, and font-size controls.
- **Deep links** — A page that will open partway down (a `#fragment` link, or a reload or back/forward to a scrolled position) shows a loading spinner in the main column (sidebars stay visible) until it has scrolled there, so long pages don't show the top and then jump.
- **Unified search** — ⌘K command palette combining instant registry search (theorems, definitions, equations) with full-text Pagefind prose search.
- **Print styles** — Dedicated print stylesheet that replaces interactive tooltips with inline content.
- **PWA / offline** — `BookLayout` registers `/sw.js` on load if the browser supports service workers. Pair with a `workbox-build` post-build step and a `public/manifest.json` to make the site installable and fully readable offline.

---

## Configuration

```ts
mathBook({
  // Custom KaTeX macros available in all math blocks
  katexMacros?: Record<string, string>;

  // Environment types to auto-number (default: Theorem, Definition, Lemma,
  // Proposition, Corollary, Remark, Figure, Table). Replaces the default list entirely.
  numberedEnvironments?: string[];

  // Additional numbered, referenceable environments. Merged with the defaults —
  // existing built-in environments are unaffected.
  environments?: EnvDescriptor[];
})
```

### Defining custom environments

Each entry in `environments` describes a new numbered, referenceable JSX component:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import { mathBook } from 'astro-math-book';

export default defineConfig({
  integrations: [
    mathBook({
      environments: [
        {
          // Name of the JSX component used in MDX (required)
          name: 'Example',

          // Registry type string used in Ref labels, e.g. "Example 2.3" (defaults to name)
          type: 'Example',

          // Optional: control what HTML is stored in the registry for Ref tooltips.
          // Receives the raw MDX AST node and serialisation helpers.
          // Defaults to serialising the component's children.
          collectContent: (node, { getAttrString, nodesToHtml }) => ({
            title: getAttrString(node.attributes, 'title') ?? undefined,
            contentHTML: nodesToHtml(node.children),
          }),
        },
        { name: 'Exercise' },
      ],
    }),
  ],
});
```

Once registered, the integration automatically:
- Assigns chapter-prefixed numbers (e.g. `2.3`) via the remark plugin
- Writes a registry entry so `<Ref id="ex:myexample" />` renders "Example 2.3" with a hover tooltip

You still need to write the React component itself and export it from your site. Use `createMathEnv` to get the same look and behaviour as the built-in environments in one line:

```tsx
// src/components/Example.tsx
import { createMathEnv } from 'astro-math-book/components';
export const Example = createMathEnv('Example');
```

`createMathEnv(type, cssKey?)` returns a component that accepts `id`, `title`, `number`, and `children`. The optional `cssKey` overrides the CSS modifier class (defaults to `type.toLowerCase()`), useful when your display name contains spaces or mixed case.

To style the `<Ref>` tooltip border and background, add CSS variables matching the type name (lowercased):

```css
:root {
  --env-example-border: #a0c4ff;
  --env-example-bg: #eef4ff;
}
```

---

## Layout

Use `BookLayout.astro` as the layout for your chapter pages:

```astro
---
// src/pages/chapters/01-introduction.astro
import BookLayout from 'astro-math-book/BookLayout.astro';
const { headings, remarkPluginFrontmatter } = Astro.props;
---

<BookLayout
  title="Introduction"
  chapter={1}
  headings={headings}
  headingTexts={remarkPluginFrontmatter?.headingTexts}
>
  <slot />
</BookLayout>
```

**Props:**

| Prop | Type | Description |
|---|---|---|
| `title` | `string` | Page title shown in the header and `<title>` tag |
| `chapter` | `number \| string` | Chapter number; use a string like `"A"` for appendices |
| `headings` | `MarkdownHeading[]` | Astro's `headings` export from `.mdx` files |
| `headingTexts` | `string[]` | Heading texts with math, from the remark plugin |
| `currentChapterId` | `string` | Slug of the current chapter for active nav highlighting |
| `bookPdfHref` | `string` | URL of the whole-book PDF |
| `chapterPdfHref` | `string` | URL of this page's PDF |

The sidebar has a print button. When both PDF props are set, it is replaced by a **PDF** button that offers the current chapter or the full book as a download. The book must publish those files itself (see [PDF Export](#pdf-export)).

When `currentChapterId` is set, a link to the previous page appears above the content and a link to the next page below it, following sidebar order. Only chapters and appendices take part: pages without a `chapter` have no links and are never linked to. They are hidden in print and excluded from search indexing.

**Slots:** the default slot holds the page content, `head` adds elements to `<head>`, and the optional `footer` slot renders below the content (for a copyright or license notice). The footer is excluded from search indexing.

### Appendices

Set `chapter` to a string (e.g. `"A"`, `"B"`) to mark a chapter as an appendix. Appendices are grouped below a divider labelled "Appendices" in the sidebar. Appendices are not assigned a book part.

### Book parts

Add `bookPart` to a chapter's MDX frontmatter to start a new named part at that chapter. The same part applies to all following chapters until another `bookPart` is declared. Parts are numbered automatically with Roman numerals in encounter order.

```yaml
---
title: "Linear Programming"
chapter: 1
bookPart: "Foundations"
---
```

```yaml
---
title: "Integer Programming"
chapter: 5
bookPart: "Advanced Topics"
---
```

Chapters 1–4 appear under **Part I: Foundations**; chapters 5+ under **Part II: Advanced Topics**. Part dividers appear in the sidebar and above the chapter heading on each chapter page.

---

## Search

`BookLayout.astro` includes a unified search modal automatically — no setup required. Open it with **⌘K** (Mac) / **Ctrl+K** (Windows/Linux), or with the **Search…** button in the sidebar.

All result types — environments, notation symbols, and full-text prose matches — appear in a single ranked list. The most relevant result surfaces first regardless of its source.

### Registry search (always available)

The modal instantly searches all numbered environments (theorems, definitions, lemmas, equations, figures, etc.) and notation symbols directly from the registry built at compile time. Results appear as you type, with an expandable content preview below each environment and notation entry.

Results are scored by how closely the query matches the entry's label, title, type+number, aliases, and body text.

### Full-text prose search (production only)

When a production build is served, the modal also queries the full page text via the [Pagefind](https://pagefind.app) JavaScript API after a short debounce. Prose matches are interleaved into the ranked list and tagged **In text**. Selecting one opens the chapter, scrolls to the passage shown in the excerpt, and highlights the matched words for a few seconds.

> Full-text search requires the Pagefind index (`/pagefind/`) generated by `npm run build`. It is unavailable in `npm run dev` — only environment and notation search run in development.

### Keyboard navigation

| Key | Action |
|---|---|
| `↑` / `↓` | Move between results |
| `↵` | Navigate to selected result |
| `Esc` | Close the modal |

---

## External links

In `BookLayout`, links to another origin open in a new tab. This applies to Markdown links, raw `<a>` tags, and links rendered by components. To override it for one link, set `target` explicitly, e.g. `<a href="https://example.com" target="_self">`.

## Math Environments

Import components in your MDX files:

```mdx
import { Theorem, Definition, Lemma, Proposition, Corollary, Remark, Proof, Ref, Equation } from 'astro-math-book/components';
```

### Theorem, Definition, Lemma, Proposition, Corollary, Remark

All six environments share the same props:

| Prop | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier used for cross-references |
| `title` | `string` | Optional title; supports inline math with `$...$` |
| `alt` | `string` | (`Definition` only) Alternate terms, separated by `\|`; supports `$...$` inline math. See [Glossary](#glossary). |
| `label` | `string` | Optional custom reference text; replaces `"Theorem 2.3"` in `<Ref>` output |
| `refByTitle` | `boolean` | Makes `<Ref>`s to this environment show its `title` instead of `"Theorem 2.3"` |
| `number` | `number` | Injected automatically; can be overridden manually |

With `refByTitle`, every `<Ref>` to the environment uses its title as the link text. A `label`, if set, takes precedence, and `useEnvNum` on a `<Ref>` still forces the `"Type N.M"` form. Without a `title` it has no effect.

```mdx
<Theorem id="thm:bolzano" title="Bolzano–Weierstrass" refByTitle>
  Every bounded sequence in $\mathbb{R}$ has a convergent subsequence.
</Theorem>

By <Ref id="thm:bolzano" />, ...
{/* renders: "By Bolzano–Weierstrass, ..." */}
```

When `label` is set, `<Ref id="...">` renders the label as the complete link text instead of the default `"Type N.M"`. The hover tooltip still shows the canonical number and full content, so the reader can always locate the item in the text.

```mdx
<Theorem id="thm:bolzano" title="Bolzano–Weierstrass" label="BWT">
  Every bounded sequence in $\mathbb{R}$ has a convergent subsequence.
</Theorem>

By <Ref id="thm:bolzano" />, every bounded sequence has a convergent subsequence.
{/* renders: "By BWT, every bounded sequence..." */}
```

`label` is also supported on `Definition`, `Lemma`, `Proposition`, `Corollary`, `Remark`, `Figure`, `Table`, `Algorithm`, and any custom environment registered via `environments`.

```mdx
<Theorem id="thm:pythagorean" title="Pythagorean Theorem">
  For a right triangle with legs $a$, $b$ and hypotenuse $c$,

  $$a^2 + b^2 = c^2$$
</Theorem>

<Definition id="def:limit" title="Limit of a Sequence">
  A sequence $(a_n)$ **converges** to $L$ if for every $\varepsilon > 0$
  there exists $N$ such that $n > N$ implies $|a_n - L| < \varepsilon$.
</Definition>

<Lemma id="lem:helper">
  If $f$ is continuous on $[a, b]$ then $f$ is bounded on $[a, b]$.
</Lemma>

<Remark id="rem:note">
  The converse of the above lemma is false in general.
</Remark>
```

### BlockQuote

Use `<BlockQuote>` for passages in the main exposition quoted from another source. The optional `attribution` prop renders a right-aligned attribution line preceded by an em dash.

```mdx
import { BlockQuote } from 'astro-math-book/components';

<BlockQuote attribution="Weierstrass, letter to du Bois-Reymond (1873)">
  It is true that a mathematician who is not also something of a poet will never
  be a complete mathematician.
</BlockQuote>
```

The body supports arbitrary MDX content (multiple paragraphs, inline math, etc.). If `attribution` is omitted the block renders as a plain indented quote with no footer.

### Revisit

Wrap `<Revisit>` around a block or a phrase you need to come back to. It renders in a dashed, tinted box headed "Revisit", followed by the optional `reason`, above the content.

| Prop | Type | Description |
|---|---|---|
| `reason` | `string` | Optional note on why to return; supports inline math with `$...$` |

```mdx
import { Revisit } from 'astro-math-book/components';

<Revisit reason="Check the bound when $n = 0$">

The sum is at most $n^2$.

</Revisit>
```

Written inside a line of text, it highlights just that span, followed by a small "Revisit" marker. Hovering or tapping the marker shows the `reason`, and print shows it after the marker. This works inside a block `<Revisit>` too. A `<Revisit>` inside a footnote or row annotation also adds "Revisit" next to its number, in a dashed box, so it shows (and find-in-page matches it) while the footnote is closed.

```mdx
This was first shown by <Revisit reason="Check this source"><Cite id="smith1990"/></Revisit>.
```

The inline form is detected automatically, except in JSX passed as a prop (such as a figure `caption`), where you have to add the `inline` prop yourself. Those are also left out of the build warnings. `<Ref>` tooltips show the wrapped content without the highlight.

Each `astro build` logs one warning per `<Revisit>` found in the content directory, with its file, line number and reason. The build still succeeds. The dev server does not warn.

In the dev server, each `<Revisit>` also has a "remove" button. After you confirm, it deletes the opening and closing tags from the MDX file, keeps what they wrapped, and reloads the page. Tags in JSX passed as a prop get no button.

A floating panel in the dev server also shows how many `<Revisit>` items are on the page, with arrows to step through them.

## Copying IDs (dev server)

In the dev server, Ctrl + right-click copies the `id` of what is under the pointer to the clipboard, so you can paste it into a `<Ref>`. It does nothing in production builds.

| Ctrl + right-click on | Copies |
|---|---|
| A theorem-like environment, figure, table, problem, algorithm or equation | Its `id` (the innermost one, if nested) |
| A row of aligned equations, or an algorithm line | The row's or line's `id`, else the enclosing one |
| A chapter title or section heading | Its `chapterId` or section id |
| A `<Ref>` link or its popup | The target's `id` |
| A citation or bibliography entry | The cite key |

Add Shift to copy the whole tag, `<Ref id="..." />` or `<Cite id="..." />`. Firefox always shows its own menu on Shift + right-click, so the Shift variant does not work there. A block without an `id` shows "This block has no ID".

## Drafts

Unfinished content can live in the repo without being published. Drafts are visible in `npm run dev` and hidden from `astro build`, which covers the website, the search index, the PDFs, and all draft content from the registry except a bare label. A `<Ref>` from published content to something in a draft still renders its number or label (e.g. "§5.1") as plain text, with no link or tooltip, and draft entries are left out of search and the glossary.

**Whole chapter:** add `draft: true` to the frontmatter. The chapter page is not generated, it leaves the nav and `pdf.ts` skips it. In dev it gets a "draft" badge in the nav and a banner. Its chapter number is unchanged, so later chapters are not renumbered.

**Rest of a file:** put `{/* draft-start */}` on its own line at the top level of the file. Everything after it is dropped in production, so headings, equation numbers and environments below it are never numbered or listed in the ToC. In dev it renders as a "Draft" divider.

Set `INCLUDE_DRAFTS=1` to include drafts in a build or PDF export, for example `INCLUDE_DRAFTS=1 npm run pdf`.

---

### createMathEnv

All five built-in theorem-like environments are generated by `createMathEnv`. You can use it to create additional ones with the same visual style:

```tsx
import { createMathEnv } from 'astro-math-book/components';

export const Example = createMathEnv('Example');
export const Exercise = createMathEnv('Exercise');
```

Remember to also register the environment in `astro.config.mjs` so it receives automatic numbering and `<Ref>` support — see [Defining custom environments](#defining-custom-environments) above.

### createFloatEnv

Figure, Table, and Algorithm are all generated by `createFloatEnv`. Use it to create additional float environments (things with a caption label, numbered independently, without a proof link):

```tsx
import { createFloatEnv } from 'astro-math-book/components';

export const Listing = createFloatEnv('Listing', { captionPosition: 'top' });
```

**Options:**

| Option | Type | Default | Description |
|---|---|---|---|
| `captionPosition` | `'top' \| 'bottom'` | `'bottom'` | Whether the caption appears above or below the content |
| `cssPrefix` | `string` | `math-{type.toLowerCase()}` | CSS class prefix; generates `{prefix}`, `{prefix}-caption`, `{prefix}-content` |

The component accepts `id`, `caption`, `number`, `invertInDark`, and `children`. The `caption` prop accepts a plain string or JSX — see [Captions with cross-references](#captions-with-cross-references). Register it with `kind: 'float'` so the registry uses `caption` (not `title`) for tooltip extraction and `<Ref>` renders caption-style labels:

```js
environments: [{ name: 'Listing', kind: 'float' }]
```

### Proof

```mdx
<Proof for="thm:pythagorean">
  Draw the altitude from the right angle to the hypotenuse. The two
  smaller triangles are similar to the original...
</Proof>
```

When `for` is provided, the proof block is labeled "Proof of Theorem 2.3" and a backlink from the theorem to the proof is generated automatically.

Add the `sketch` prop for informal, non-rigorous arguments. The label becomes "Proof Sketch" (or "Proof Sketch of Theorem 2.3" with `for`), and the block ends with a small italic "Details left to the reader." instead of the □ marker:

```mdx
<Proof sketch>
  Intuitively, ...
</Proof>
```

---

## Equations

Label display math blocks with `{#id}` on the opening `$$` line:

```mdx
$$ {#eq:euler}
  e^{i\pi} + 1 = 0
$$
```

The block is automatically numbered and can be referenced with `<Ref id="eq:euler" />`.

To display a custom label instead of a number, use `{#id|Label}`:

```mdx
$$ {#eq:gaussian|★}
  \int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$
```

### Sub-equations

Use `<SubEquations>` for multi-line aligned equation groups where each line needs its own number:

```mdx
import { SubEquations } from 'astro-math-book/components';

<SubEquations rows={[
  { id: 'eq:fx', left: 'f(x)', right: '\\sin(x) + \\cos(x)' },
  { id: 'eq:gx', left: 'g(x)', right: 'e^{-x^2}' },
]} />
```

Each row's `id` can be passed to `<Ref>` independently.

---

## Cross-references

`<Ref id="..." />` renders a hyperlink to the labeled item. Hovering shows a tooltip with the item's content.

Pages don't carry that content. The integration builds it once for all references into `ref-tooltips.json`, which `BookLayout` fetches after the page loads and uses to fill each tooltip when it is first needed. If you precache the site with a service worker, include that file.

Whether a reference previews in a popup or a bottom sheet depends on the viewport size, not the input device: the bottom sheet is used when the viewport is 640px wide or less, or 500px tall or less, and popups otherwise. In popup mode, hovering with a mouse opens the popup and clicking follows the link, while tapping with a finger or pen opens the popup instead (tap outside it, or on the reference again, to close it). In bottom sheet mode, a click or tap opens the sheet.

A tooltip can be dragged from anywhere on it (except its buttons and links, and, for a finger or pen, areas that scroll, such as a wide equation) to reposition it; dragging also pins it and leaves the reference free to open a fresh popup, so one reference can have several popups on screen. Closing or unpinning a moved popup discards it. Each tooltip has a "Go to →" link at the top left, and a pin button and an × button at the top right. The pin button toggles pinning; the × closes the tooltip (even if pinned) until the cursor leaves and re-enters the reference. Figure copies inside tooltips are inert, so they never respond to clicks, which would otherwise start a drag.

For figures, the tooltip (or bottom sheet on small screens) shows a copy of the whole figure. A figure on the current page is cloned from it; a figure in another chapter is copied from that chapter's HTML, fetched on first use. Fetched copies are static, and a `client:only` component, which has no server-rendered HTML, is replaced by a note asking the reader to follow the link.

```mdx
By <Ref id="thm:pythagorean" />, we have $a^2 + b^2 = c^2$.

Substituting into <Ref id="eq:euler" /> gives...

See also <Ref id="fig:diagram" /> for a visual illustration.
```

The link text is generated automatically from the registry (e.g. "Theorem 2.3", "equation (2.3)", "Figure 2.1").

The dev server reloads the registry when you save a change to IDs, headings, labels or tags, so a new `<Ref>` target resolves without a restart. An edit to only the prose inside an environment does not rebuild the registry, so its tooltip keeps the old text until the next rebuild.

Put a numbered environment's opening and closing tags on their own lines. Written as `<Definition id="x">text</Definition>`, MDX treats it as inline text: it renders but gets no registry entry, and the registry build logs a warning with the file and line.

### Editor autocomplete for `id`

`registryIntegration` generates `.astro/registry-ids.d.ts` alongside `registry.json`. This file declares a global `RegistryId` union type containing every known registry id. With the [MDX extension](https://marketplace.visualstudio.com/items?itemName=unifiedjs.vscode-mdx) installed, a few setup steps wire it into VS Code:

**1. Configure `tsconfig.json`** to include the generated types and the chapter files, load the MDX plugin, and parse math (without `remark-math`, braces inside `$...$` break parsing and the file gets no completions at all):

```json
{
  "compilerOptions": {
    "plugins": [{ "name": "@mdx-js/typescript-plugin" }]
  },
  "include": ["src", "content/**/*.mdx", ".astro/registry-ids.d.ts"],
  "mdx": {
    "plugins": ["remark-math"]
  }
}
```

**2. For chapters that use `Ref` without importing it**, declare it as a globally-provided MDX component in `src/env.d.ts`:

```ts
/// <reference types="astro/client" />

declare module 'mdx/types' {
  interface MDXProvidedComponents {
    Ref: (props: {
      id: RegistryId;
      altLabel?: string;
      useTitle?: boolean;
      useEnvNum?: boolean;
      short?: boolean;
      textTransform?: 'lowercase' | 'uppercase' | 'capitalize';
    }) => import('react').ReactElement | null;
  }
}
```

**3. For chapters that import `Ref`** (e.g. from `@/components`), the import takes precedence over step 2, so type the re-export in `src/components.ts`:

```ts
export * from 'astro-math-book/components';

import type { ComponentProps, FC } from 'react';
import { Ref as BaseRef } from 'astro-math-book/components';
export const Ref: FC<Omit<ComponentProps<typeof BaseRef>, 'id'> & { id: RegistryId }> = BaseRef;
```

With these in place, VS Code will offer completions for every registry id when you type `<Ref id="`. The `| (string & {})` tail of the generated union means arbitrary strings are still accepted, so unknown ids don't cause type errors — they just don't appear in the completion list.

The generated file is rebuilt automatically whenever a structural change to any MDX file is detected (new `id=`, label, section ref, etc.), so completions stay in sync during development.

Use `altLabel` to override the link text for a specific reference without changing the registry entry. Inline math with `$...$` is supported:

```mdx
As shown in <Ref id="thm:pythagorean" altLabel="the theorem above" />, ...
{/* renders: "As shown in the theorem above, ..." */}

By <Ref id="def:limit" altLabel="the definition of $L^2$" />, ...
```

The hover tooltip still shows the canonical number and full content regardless of `altLabel`.

Use `useTitle` to display the entry's title as the link text instead of its label. Falls back to the label if the entry has no title:

```mdx
See <Ref id="def:combOpt" useTitle /> for the formal definition.
{/* renders: "See Combinatorial Optimization for the formal definition." */}

{/* Falls back to label when no title is set: */}
See <Ref id="thm:main" useTitle />.
{/* renders: "See Theorem 2.1." */}
```

`useTitle` works for any referenceable environment (definitions, theorems, figures, sections, chapters, etc.). The hover tooltip is unaffected.

**Definitions default to their title.** A `<Ref>` to a `Definition` entry renders its title (the defined term) as the link text by default, since definitions are usually cited by the term they introduce rather than by number. It falls back to `"Definition N.M"` when the definition has no title.

```mdx
{/* def:combOpt has title "Combinatorial Optimization" */}
See <Ref id="def:combOpt" /> for the formal definition.
{/* renders: "See Combinatorial Optimization for the formal definition." */}
```

Use `useEnvNum` to force the `"Type N.M"` form as the link text, overriding the title default (and any custom `label`). This is the mirror of `useTitle`:

```mdx
See <Ref id="def:combOpt" useEnvNum />.
{/* renders: "See Definition 2.1." */}
```

`useEnvNum` works for any referenceable environment, but is most useful for definitions (whose default is the title). The hover tooltip is unaffected.

Use `short` on a reference to an algorithm line to omit the algorithm name prefix, rendering just the line number:

```mdx
{/* Default: includes algorithm name */}
In <Ref id="algo:dijkstra:relax" />, we update $d(v)$.
{/* renders: "In Dijkstra's Algorithm, line 6, we update d(v)." */}

{/* short: line number only */}
In <Ref id="algo:dijkstra:relax" short />, we update $d(v)$.
{/* renders: "In line 6, we update d(v)." */}
```

`short` has no effect on non-algoline references. The hover tooltip is unaffected.

Use `showChildren` on a reference to an algorithm line that opens a block (`AlgoFor`, `AlgoWhile`, `AlgoIf`, `AlgoElseIf`, `AlgoElse`) to show that line and everything nested under it in the hover tooltip, with original line numbers. The link text names the whole range (e.g. "lines 8–12"):

```mdx
<Ref id="algo:dijkstra:forNeighbors" showChildren />
```

An `AlgoElse` following a referenced `AlgoIf` is a sibling, so it is not included. `showChildren` has no effect on lines without a block or on non-algoline references.

Use `textTransform` to change the case of the rendered link text. This is useful when a title is capitalized but appears mid-sentence, or when you need to force title-case on a lowercase title:

```mdx
{/* Title stored as "Independence Number" — use lowercase mid-sentence */}
The <Ref id="def:indepNumber" useTitle textTransform="lowercase" /> of a graph is...
{/* renders: "the independence number of a graph is..." */}

{/* Force title-case on a lowercase altLabel */}
<Ref id="thm:main" altLabel="the main result" textTransform="capitalize" /> implies...
{/* renders: "The Main Result implies..." */}
```

**Values** (matching CSS `text-transform` semantics):

| Value | Effect |
|---|---|
| `"lowercase"` | All text lowercased |
| `"uppercase"` | All text uppercased |
| `"capitalize"` | First letter of each word uppercased |

`textTransform` applies to whichever text ends up displayed — `altLabel`, `useTitle`, or the default label. Math inside `$...$` is left untouched so LaTeX commands are not mangled. The hover tooltip is unaffected.

---

## Section references

Place a JSX comment `{/* sec:id */}` at the end of any heading to make it referenceable:

```mdx
## Limits of Functions {/* sec:limits */}

## Continuity {/* sec:continuity */}

### The $\varepsilon$-$\delta$ Definition {/* sec:epsilon-delta */}
```

The comment is stripped from the rendered heading text and the heading's HTML anchor is set to the custom id. Reference the section with `<Ref>` as usual:

```mdx
By <Ref id="sec:limits" />, we have...

The definition is recalled in <Ref id="sec:continuity" />.
```

`<Ref id="sec:limits" />` renders as `§1.1` (using the section symbol) with a hover tooltip showing the section title. Hovering reveals "**Section 1.1**: Limits of Functions", with the enclosing chapter and headings below it in smaller, muted text (e.g. "Chapter 1: Foundations" for a top-level section, or "Chapter 1: Foundations › 1.1 Limits of Functions" for a subsection).

Section numbers are assigned sequentially per chapter in document order, using a counter that is **independent** of the theorem/equation counter. The first section in chapter 1 is `1.1`, the second is `1.2`, and so on. Every heading counts, labeled or not, so adding or removing a label never renumbers other sections. The number follows the heading level: `##` is `1.1`, `###` is `1.1.1`, and `####` or deeper is `1.1.1.1`.

---

## Annotated align blocks

`<AnnotatedAlign>` renders a multi-line aligned equation block (like `align*`) where each line can carry an optional annotation. Annotations are numbered in the same sequence as `<Footnote>`. On screen each number is a pill-shaped button next to its line. Hovering it with a mouse shows the annotation underneath until the pointer leaves; clicking (or tapping) pins the annotation open until the button is clicked again. Any number can be pinned open at once. In print and PDF output they appear as ordinary footnotes.

```mdx
import { AnnotatedAlign } from 'astro-math-book/components';

<AnnotatedAlign rows={[
  {
    math: '(a + b)^2 &= a^2 + 2ab + b^2',
    annotation: 'Expand using the binomial identity',
  },
  {
    math: '&\\geq 2ab',
    annotation: '$a^2 + b^2 \\geq 0$, so we can drop those terms',
  },
  {
    math: '&\\geq 0',
  },
]} />
```

Use `&` to mark the alignment point, exactly as in LaTeX `align*`. Multiple alignment points per line are supported — columns alternate right-aligned / left-aligned, matching LaTeX's convention:

```mdx
<AnnotatedAlign rows={[
  {
    math: 'f(x) &= x^2 + 1  &  g(x) &= x^3 - x',
    annotation: 'Definitions',
  },
  {
    math: "f'(x) &= 2x  &  g'(x) &= 3x^2 - 1",
    annotation: 'Differentiate each with respect to $x$',
  },
]} />
```

**Block props:**

| Prop | Type | Description |
|---|---|---|
| `id` | `string` | Optional id for the whole block; enables the subequations numbering pattern |

**Row props:**

| Prop | Type | Description |
|---|---|---|
| `math` | `string` | Row content with `&` as alignment separators |
| `annotation` | `string \| ReactNode` | Optional annotation; supports `$...$` inline math and `[ref:id]` / `[ref:id\|alt label]` cross-references. Pass `ReactNode` only from `.tsx` — MDX files must use strings (Astro's JSX runtime is incompatible with React children), or use [`<AnnotationBody>`](#rich-annotations-annotationbody). |
| `body` | `boolean` | Set to `true` when the row's annotation comes from an `<AnnotationBody>` child |
| `id` | `string` | Optional anchor id for cross-referencing with `<Ref>` |

If no rows have a `annotation`, the number button column is omitted entirely and the block renders as a plain aligned display.

### Rich annotations (`AnnotationBody`)

To put Markdown or JSX in an annotation from MDX, set `body: true` on the row and pass the content as an `<AnnotationBody>` child. Its `row` prop is the **zero-based** index of the row it belongs to.

```mdx
import { AnnotatedAlign, AnnotationBody, Ref } from 'astro-math-book/components';

<AnnotatedAlign rows={[
  { math: '(a + b)^2 &= a^2 + 2ab + b^2', body: true },
  { math: '&\\geq 2ab', annotation: 'Plain strings still work on other rows' },
]}>
  <AnnotationBody row={0}>

  Any **Markdown**, math like $a^2$, or JSX such as <Ref id="thm:binomial" /> can go here.

  </AnnotationBody>
</AnnotatedAlign>
```

- Keep the blank lines inside `<AnnotationBody>` so MDX parses the contents as Markdown.
- Don't also set `annotation` on the same row; the body content overwrites it.
- The rendered HTML is copied into the annotation panel by an inline script, so interactive components (event listeners, React hydration) won't work in the copy.
- The hidden original stays in the page, so any `id` inside the content is duplicated. Avoid labelled equations and figures.

### Numbered block (block id only)

When the block has an `id` but no rows have ids, the block's number is shown on the middle row (lower-middle for even row counts).

```mdx
<AnnotatedAlign
  id="eq:shortestPath"
  rows={[
    { math: '\\min && \\sum_{e} c_e x_e' },
    { math: '\\st  && \\sum_{e\\in E^+(s)} x_e &\\geq 1' },
    { math: '     && x_e &\\in\\{0,1\\}' },
  ]}
/>
```

- `<Ref id="eq:shortestPath" />` renders `(3.5)` and links to the block.
- The number `(3.5)` is injected automatically on the middle row.

### Subequations (block id + row ids)

When the block has an `id` **and** some rows also have ids, it uses one equation counter slot and the labeled rows are lettered off it — matching LaTeX's `subequations` environment.

```mdx
<AnnotatedAlign
  id="eq:lp"
  rows={[
    { math: '\\max && \\sum_{v} w_v x_v' },
    { math: '\\st && x_u + x_v &\\leq 1', id: 'eq:lp-edge' },
    { math: '&& x_v &\\in\\{0,1\\}',       id: 'eq:lp-bin'  },
  ]}
/>
```

- `<Ref id="eq:lp" />` renders `(3.5)` and links to the whole block.
- `<Ref id="eq:lp-edge" />` renders `(3.5a)`, `<Ref id="eq:lp-bin" />` renders `(3.5b)`.
- Row numbers `(3.5a)`, `(3.5b)` are injected automatically into the right margin; no need to write `number:` in the row objects.

Without a block `id`, each row `id` is an independent equation with its own counter slot.

---

## Figures and Tables

```mdx
import { Figure, Table } from 'astro-math-book/components';

<Figure id="fig:diagram" caption="A right triangle with legs $a$ and $b$.">
  <img src="/images/triangle.svg" alt="right triangle" />
</Figure>

<Table id="tab:values" caption="Values of $\sin$ and $\cos$ at common angles.">
  | $\theta$ | $\sin\theta$ | $\cos\theta$ |
  |---|---|---|
  | $0$ | $0$ | $1$ |
  | $\pi/6$ | $1/2$ | $\sqrt{3}/2$ |
  | $\pi/2$ | $1$ | $0$ |
</Table>
```

Both components are numbered automatically and support `<Ref>` links.

Tables scroll horizontally when they are wider than the page. The exception is a table containing `<Ref>`s on a screen large enough for popups: it overflows visibly instead, so popups opened from a cell aren't clipped by the table edge. Keep such tables narrow enough to fit.

### Captions with cross-references

The `caption` prop accepts a plain string (with `$...$` inline math) or JSX. When the caption needs a `<Ref>` or other React component, pass JSX directly. Astro pre-renders children of server-rendered React components before the parent runs, so child-based approaches cannot work; a JSX `caption` value is passed as an Astro JSX descriptor and converted to a React element at render time.

JSX captions work on `<Figure>`, `<Table>`, `<Algorithm>`, and any custom `createFloatEnv` component.

```mdx
import { Figure, Table, Ref } from 'astro-math-book/components';

<Figure id="fig:example2" caption={<>A continuation of <Ref id="fig:example" />.</>}>
  <img src="/images/example2.svg" alt="..." />
</Figure>

<Table id="tab:comparison" caption={<>Comparison with the values from <Ref id="tab:baseline" />.</>}>
  | ... |
</Table>
```

### Dark mode and figures

Inline SVGs can reference theme CSS variables directly in `style` attributes or via CSS classes:

| Variable | Value |
|---|---|
| `--text` | Primary text colour |
| `--text-muted` | Secondary/muted text |
| `--bg` | Page background |
| `--border` | Border colour |

The simplest approach for monochrome diagrams is `currentColor` — set `color` on the `<svg>` element and use `fill="currentColor"` / `stroke="currentColor"` on child elements:

```svg
<svg style="color: var(--text)" ...>
  <path fill="currentColor" d="..." />
  <line stroke="currentColor" ... />
</svg>
```

For multi-colour diagrams, use the SVG paint utility classes on individual elements:

```svg
<circle class="svg-fill-bg svg-stroke-text" ... />
<line class="svg-stroke-muted" ... />
```

Available classes: `.svg-fill-text`, `.svg-fill-muted`, `.svg-fill-bg`, `.svg-fill-border`, `.svg-stroke-text`, `.svg-stroke-muted`, `.svg-stroke-bg`.

For raster images or externally-authored SVGs, the `invertInDark` prop on `<Figure>` applies `filter: invert(1) hue-rotate(180deg)` in dark mode, which works well for black-on-white plots and diagrams:

```mdx
<Figure id="fig:plot" caption="A convergent sequence." invertInDark>
  <img src="/images/plot.png" alt="convergent sequence" />
</Figure>
```

The same effect is available as a plain CSS class `.invert-in-dark` for use outside of `<Figure>`.

---

## Algorithms

`<Algorithm>` renders a numbered float with a top caption and horizontal rule styling. Use the pseudocode line components inside it to write structured, auto-numbered algorithms.

```mdx
import {
  Algorithm,
  AlgoInput, AlgoOutput,
  AlgoStep, AlgoReturn, AlgoComment,
  AlgoFor, AlgoWhile,
  AlgoIf, AlgoElseIf, AlgoElse,
} from 'astro-math-book/components';

<Algorithm id="algo:bfs" caption="Breadth-First Search">
  <AlgoInput>Graph $G = (V, E)$, source vertex $s$</AlgoInput>
  <AlgoOutput>Distance array $d$</AlgoOutput>
  <AlgoStep>$d[s] \gets 0$; add $s$ to queue $Q$</AlgoStep>
  <AlgoWhile cond="$Q$ is not empty">
    <AlgoStep>$u \gets \operatorname{Dequeue}(Q)$</AlgoStep>
    <AlgoFor each="neighbor $v$ of $u$">
      <AlgoIf cond="$d[v] = \infty$">
        <AlgoStep>$d[v] \gets d[u] + 1$</AlgoStep>
        <AlgoComment>enqueue $v$ for later processing</AlgoComment>
        <AlgoStep>$\operatorname{Enqueue}(v, Q)$</AlgoStep>
      </AlgoIf>
    </AlgoFor>
  </AlgoWhile>
  <AlgoReturn>$d$</AlgoReturn>
</Algorithm>
```

Reference the algorithm with `<Ref id="algo:bfs" />` → "Algorithm 2.1".

### Pseudocode components

**Statements** (each gets an auto-incremented line number):

| Component | Renders as |
|---|---|
| `<AlgoStep>` | Plain statement |
| `<AlgoReturn>` | **return** … |
| `<AlgoFor each="…">` | **for** … **do** |
| `<AlgoWhile cond="…">` | **while** … **do** |
| `<AlgoIf cond="…">` | **if** … **then** |
| `<AlgoElseIf cond="…">` | **else if** … **then** |
| `<AlgoElse>` | **else** |

Children of `<AlgoFor>`, `<AlgoWhile>`, `<AlgoIf>`, `<AlgoElseIf>`, and `<AlgoElse>` are automatically indented. No explicit end markers are needed — structure is communicated by indentation (CLRS style).

**Unnumbered lines:**

| Component | Renders as |
|---|---|
| `<AlgoComment>` | ▷ _italic annotation_ (no line number) |
| `<AlgoInput>` | **Input:** … (metadata, before numbered body) |
| `<AlgoOutput>` | **Output:** … (metadata, before numbered body) |

The `cond` and `each` props accept a plain string (with `$…$` inline math) or JSX. Pass JSX when the condition contains a `<Ref>` or other component:

```mdx
<AlgoIf cond={<>$d[v] = \infty$ or <Ref id="lem:relax"/> applies</>}>
```

Children of statement components are regular MDX content and also support math.

Line numbers are assigned by a CSS counter reset on the algorithm container, so they work correctly regardless of nesting depth and require no JavaScript.

---

## YouTube Embeds

`<YouTubeEmbed>` renders a responsive embedded video with an automatic print fallback (thumbnail + watch URL).

```mdx
import { YouTubeEmbed } from 'astro-math-book/components';

<YouTubeEmbed
  videoId="dQw4w9WgXcQ"
  id="vid:example"
  number="1.1"
  caption="A motivating example."
/>
```

**Props:**

| Prop | Type | Default | Description |
|---|---|---|---|
| `videoId` | `string` | — | YouTube video ID (required) |
| `id` | `string` | — | Anchor id for cross-references with `<Ref>` |
| `number` | `string` | — | Label shown in the figcaption, e.g. `"1.1"` |
| `caption` | `string` | — | Caption text shown below the video |
| `title` | `string` | `'YouTube video'` | Accessible title for the iframe |
| `aspectRatio` | `'16/9' \| '4/3'` | `'16/9'` | Aspect ratio of the embed |
| `start` | `number` | — | Start time in seconds |
| `end` | `number` | — | End time in seconds |
| `controls` | `boolean` | `true` | Show player controls |
| `autoplay` | `boolean` | `false` | Autoplay the video |
| `muted` | `boolean` | `false` | Mute the video |
| `loop` | `boolean` | `false` | Loop the video |

When `id` is provided the embed can be cross-referenced with `<Ref id="vid:example" />`. In print output the iframe is replaced by a thumbnail image and a `youtu.be` short link; if `start` or `end` are set, a formatted timestamp range (e.g. `1:30–2:45`) is appended to the link.

---

## Colab Embeds

`<ColabEmbed>` renders a read-only notebook preview (via [nbviewer](https://nbviewer.org)) with an "Open in Colab" badge overlaid in the top-right corner. On print the iframe is replaced by a direct Colab link.

The notebook must be publicly accessible on GitHub. Both the nbviewer URL and the Colab URL are derived automatically from the GitHub URL — no manual URL construction needed.

```mdx
import { ColabEmbed } from 'astro-math-book/components';

<ColabEmbed
  url="https://github.com/you/repo/blob/main/notebooks/intro.ipynb"
  caption="Numerical verification of the convergence rate."
  height={500}
/>
```

**Props:**

| Prop | Type | Default | Description |
|---|---|---|---|
| `url` | `string` | — | GitHub URL to the `.ipynb` file (required) |
| `caption` | `string` | — | Caption text shown below the embed |
| `height` | `number` | `600` | Height of the iframe in pixels |

**Print output:** the iframe and badge are hidden; a plain `Colab URL: <link>` line is shown instead.

**Private notebooks:** nbviewer can only fetch public repositories. If the notebook is private the preview pane will show a "Not Found" error, but the "Open in Colab" badge still works — Colab authenticates with the reader's Google account.

---

## Bibliography

### 1. Add a `.bib` file

Place `references.bib` in the root of your project:

```bibtex
@book{rudin1976,
  author    = {Rudin, Walter},
  title     = {Principles of Mathematical Analysis},
  year      = {1976},
  publisher = {McGraw-Hill},
  edition   = {3rd},
  image     = {/covers/rudin.jpg},
}

@article{euler1748,
  author  = {Euler, Leonhard},
  title   = {Introductio in analysin infinitorum},
  year    = {1748},
  journal = {Opera Omnia},
}
```

The optional `image` field sets a cover image shown in citation tooltips and in `<Bibliography />`. It can be a full URL or a path to a file in `public/` (such as `/covers/rudin.jpg`), in which case Astro's `base` path is added for you.

An entry's `url` is shown in full (wrapping if needed) in `<Bibliography />`, and as just the site's name (such as `doi.org`) in citation popups.

### 2. Cite inline

```mdx
import { Cite, Bibliography } from 'astro-math-book/components';

This result is proved in <Cite id="rudin1976" />.

For the original treatment, see <Cite id="euler1748" page="112" />.
```

### 3. Render the bibliography

```mdx
## References

<Bibliography />
```

`<Bibliography />` renders all entries from `references.bib`, sorted alphabetically by author and year.

| Prop | Type | Default | Description |
|---|---|---|---|
| `citeIds` | `string[]` | all entries | Only list these citation keys |
| `types` | `string[]` | all types | Only list these BibTeX entry types, in lowercase |
| `citedOnly` | `boolean` | `false` | Only list entries cited with `<Cite>` somewhere in the content |

Each cited entry gets a "See references (x)" toggle listing links to every place it is cited, labelled by section. The content directory's `.mdx` files are scanned for `<Cite id="...">`. The id must be a plain string. Cites inside `{/* */}` comments don't count, and neither do cites in drafts when drafts are hidden.

Use `types` to split the list into sections:

```mdx
## Books

<Bibliography types={['book']} />

## Articles

<Bibliography types={['article', 'incollection']} />
```

An entry whose type isn't named in any of the lists won't appear.

---

## Glossary

`<Glossary />` renders an alphabetical index of all `<Definition>` environments that have a `title` prop.

```mdx
import { Glossary } from 'astro-math-book/components';

<Glossary />
```

Each entry shows the definition title linking back to the definition in the text, with the definition body below it.

**Props:**

| Prop | Type | Default | Description |
|---|---|---|---|
| `sortBy` | `'alpha' \| 'chapter'` | `'alpha'` | Sort order: alphabetical by term, or by definition number |

### Alternate terms

Use the `alt` prop on `<Definition>` to add alternate names that should also appear in the glossary. The value is a `|`-separated string; each term supports `$...$` inline math.

```mdx
<Definition id="def:sigma-algebra" title="$\sigma$-algebra" alt="sigma field | $\sigma$-field">
  A collection of subsets of $\Omega$ closed under complement and countable union...
</Definition>
```

In the glossary, each alt term gets its own alphabetically-sorted entry displaying "See [$\sigma$-algebra](#glossary-def:sigma-algebra)" linking to the primary entry.

Alt terms are also matched in the registry search (⌘K), at the same priority as exact title matches.

> **Note:** Because `alt` is a plain JSX string attribute (no curly braces), backslashes in LaTeX commands are preserved as-is. Do not write `alt={["$\\sigma$-field"]}` — use the string form `alt="$\sigma$-field"` instead.

---

## Footnotes

A footnote can be written inline, with its content between the tags:

```mdx
A feasible, bounded<Footnote>Every variable lies in $[0, 1]$.</Footnote> problem has an optimum.
```

The marker goes where the tag is; the content is left out of the paragraph. Inline content can use math, `<Ref>`, `<Cite>` and other inline markdown. For longer content (several paragraphs, display math), use two paired components: `<Footnote />` marks the location in the text, and `<FootnoteBody>` holds the content. Both forms can be mixed in one file. A `<Footnote>` inside a component's prop (such as `note={<Footnote />}`) must use the paired form. Numbering is assigned automatically in document order by the remark plugin — you never set `number` manually.

```mdx
import { Footnote, FootnoteBody } from 'astro-math-book/components';

A continuous function cannot skip values.<Footnote />

<FootnoteBody>
  This topological property characterises connected sets: a subset $E \subset \mathbb{R}$
  is connected if and only if every continuous $f : E \to \mathbb{R}$ has the
  intermediate value property.
</FootnoteBody>
```

`<FootnoteBody>` accepts arbitrary MDX content — multiple paragraphs, display math, and other components are all supported:

```mdx
The sequence converges to $\pi$.<Footnote />

<FootnoteBody>
  The irrationality of $\pi$ was first proved by Lambert in 1761.
  A more elementary proof uses the integral

  $$
    \int_0^1 x^n(1-x)^n\,dx.
  $$
</FootnoteBody>
```

The content appears in a popup on hover or tap, or in a bottom sheet on small screens (see [Cross-references](#cross-references)). The rendered tooltip prepends a `[n]` marker so the reader can see which footnote is being shown.

The `<FootnoteBody>` block can appear anywhere after its corresponding `<Footnote />` marker — it is invisible in the normal page flow.

### Matching by id

When several footnotes appear close together it can be hard to tell which `<FootnoteBody>` belongs to which `<Footnote />` by position alone. Give both the same `id` string and the plugin will pair them explicitly, regardless of the order the bodies appear in the file:

```mdx
The primal problem has a finite optimum<Footnote id="fn:primal"/> and so
does the dual<Footnote id="fn:dual"/>.

<FootnoteBody id="fn:dual">
  The dual bound follows from weak duality applied to any feasible primal solution.
</FootnoteBody>

<FootnoteBody id="fn:primal">
  Finiteness requires the feasible region to be non-empty and bounded below.
</FootnoteBody>
```

Both components accept an optional `id` prop. Markers without an `id` are still paired with bodies without an `id` in document order as usual. The `id` is local to the file — the same string can be reused in a different chapter without conflict.

---

## Styles

Import the provided stylesheets in your layout or globally:

```astro
---
import 'astro-math-book/styles/global.css';
import 'astro-math-book/styles/math.css';
import 'astro-math-book/styles/print.css';
---
```

`BookLayout.astro` imports these automatically.

---

## PDF Export

Run from the book project root:

```bash
npm run pdf
```

This builds the site, starts a local preview server, and uses Puppeteer + Chromium to print each chapter to PDF. Two sets of files are produced:

| Path | Contents |
|---|---|
| `pdfs/<Book Title>.pdf` | Single combined PDF of the whole book. Set `export const PDF_FILENAME` in `config.ts` to choose another name |
| `pdfs/chapters/<slug>.pdf` | One PDF per chapter, with a lowercase file name |

The run fails if any chapter can't be printed.

The layout's `footer` slot (for a copyright or license notice) is not printed after each chapter. Its text is instead placed once per document, in the bottom margin: on the first page of each chapter PDF and on the first contents page of the combined PDF. A link marked `rel="license"` has its URL written out after the text. When printing from the browser, the footer stays on the page, below any footnotes.

To publish the PDFs with the site, run the export, then the site build, then copy them into the output (the export rebuilds `dist/` without any post-build steps):

```bash
npm run pdf && npm run build && cp -r pdfs dist/pdfs
```

The combined PDF includes:

- **Table of contents** — inserted at the front, with dot leaders and clickable links to every chapter, section, and subsection. TOC pages are numbered with lowercase Roman numerals (i, ii, …).
- **Bookmarks** — a PDF outline tree with numbered entries (e.g. "1.2  Sequences and Series") so readers can navigate via the viewer's sidebar. Bookmarks, here and in the chapter PDFs, go down to subsections (`###`); level-4 headings and below are left out.
- **Page numbers** — centred in the bottom margin. TOC pages use Roman numerals; content pages use "1 / N" style.
- **Resolved internal links** — all `<Ref>` and cross-reference links become internal GoTo destinations. Within-chapter links navigate within the page; cross-chapter links jump to the correct page in the merged document.

In individual chapter PDFs, within-chapter links work natively. Cross-chapter links (which cannot navigate to pages not in that file) are removed rather than left as dead browser-opening URIs.

The entire `pdfs/` directory is deleted and recreated at the start of each run, so any files you have placed there manually will be lost.

The `pdfs/` directory is listed in `.gitignore` — generated PDFs are not committed to the repository.

### Requirements

The script looks for `google-chrome`, `google-chrome-stable`, `chromium`, and `chromium-browser` on `PATH`, in that order. If none is found it falls back to the Chrome that Puppeteer downloads into its cache (`~/.cache/puppeteer`); if that is missing too, install it with `npx puppeteer browsers install chrome`.

On a minimal Linux machine (e.g. a Codespace) Puppeteer's Chrome also needs some system libraries. On Ubuntu 24.04:

```bash
sudo apt-get install -y libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libxkbcommon0 \
  libasound2t64 libgbm1 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libatspi2.0-0t64
```

---

## Advanced: Individual Integrations

`mathBook()` is a convenience wrapper. You can also compose the pieces individually:

```js
import {
  registryIntegration,
  bibliographyIntegration,
  remarkSectionRefs,
  remarkEquations,
  remarkNumberEnvs,
  remarkHeadingTexts,
} from 'astro-math-book';

export default defineConfig({
  integrations: [
    registryIntegration(),
    bibliographyIntegration(),
  ],
  markdown: {
    remarkPlugins: [
      remarkSectionRefs,
      remarkHeadingTexts,
      remarkEquations,
      remarkNumberEnvs,
    ],
  },
});
```

### Registry

`registryIntegration` scans `src/content/chapters/*.mdx` during the build and writes `src/lib/registry.json`. Each entry looks like:

```ts
interface RegistryEntry {
  id: string;          // e.g. "thm:main"
  type: string;        // "Theorem" | "Equation" | "Figure" | ...
  number: string;      // "2.3"
  label?: string;      // custom label, e.g. "★"
  title?: string;      // environment title
  refByTitle?: boolean; // <Ref>s show the title
  alt?: string[];      // alternate terms (Definition only); from the |-separated alt prop
  chapter: number | string;
  contentHTML: string; // serialized HTML used in Ref tooltips
  href: string;        // "/chapters/slug#id"
  proofHref?: string;  // link to associated proof
}
```

### NumberingProvider

When you need to number environments inside plain React components (outside MDX), use `NumberingProvider`:

```tsx
import { NumberingProvider, useNumberingContext, Theorem } from 'astro-math-book/components';

function MySection() {
  return (
    <NumberingProvider>
      <Inner />
    </NumberingProvider>
  );
}

function Inner() {
  const { getNumber } = useNumberingContext();
  const n = getNumber('Theorem');
  return <Theorem id="thm:local" number={n}>...</Theorem>;
}
```

### PrintFallback

`<PrintFallback>` has two distinct uses depending on where it appears.

**Standalone** — the wrapped content is hidden on screen and visible only when printing:

```mdx
import { PrintFallback } from 'astro-math-book/components';

<PrintFallback>
  This text only appears when the page is printed.
</PrintFallback>
```

**Inside a float environment** — when `<PrintFallback>` is a direct child of a float's content wrapper (i.e. inside `<Figure>`, `<Table>`, `<Algorithm>`, or any `createFloatEnv` component), CSS automatically swaps the two on print: the fallback becomes visible *and* every sibling element is hidden. This lets you provide a screen version and a print version of the same float without duplicating the caption or number:

```mdx
<Figure id="fig:animation" caption="Convergence of the sequence.">
  <video src="/anim.mp4" autoplay loop muted />
  <PrintFallback>
    <img src="/anim-still.png" alt="Final frame showing convergence" />
  </PrintFallback>
</Figure>
```

On screen the video plays; on print the video is hidden and the still image takes its place. The figcaption and figure number are unaffected either way.

The mechanism is pure CSS — no JavaScript involved:

```css
/* screen: hide the fallback */
.print-fallback { display: none; }

@media print {
  /* print: show the fallback... */
  .print-fallback { display: block; }

  /* ...and hide its interactive siblings */
  .math-float-content:has(.print-fallback) > *:not(.print-fallback) { display: none; }
}
```

The same pattern works inside any `createFloatEnv` component because they all use a `{cssPrefix}-content` wrapper div whose class the `:has()` selector targets.

### PrintExtra

`<PrintExtra>` is the complement to `<PrintFallback>`: the wrapped content is hidden on screen and shown only when printing, but **without hiding any sibling elements**. Use it to append print-only content alongside the existing content rather than replacing it.

```mdx
import { PrintExtra } from 'astro-math-book/components';

<Figure id="fig:animation" caption="Convergence of the sequence.">
  <video src="/anim.mp4" autoplay loop muted />
  <PrintExtra>
    <img src="/anim-still.png" alt="Final frame showing convergence" />
  </PrintExtra>
</Figure>
```

On screen only the video is shown. On print both the video element (hidden by the browser's default print behaviour for media) and the still image appear — or more precisely, the still image is added alongside whatever the browser chooses to render from the siblings.

For a clean swap (show one thing on screen, a different thing on print), use `<PrintFallback>` instead.

### `interactiveNote`

Both `<PrintExtra>` and `<PrintFallback>` accept an optional `interactiveNote` prop (default `false`) that prints a standard message with a link to the online version, so `children` can be omitted:

```mdx
<Figure id="fig:animation" caption="Convergence of the sequence.">
  <MyAnimation client:load />
  <PrintExtra interactiveNote />
</Figure>
```

| Component | Message |
|---|---|
| `<PrintExtra interactiveNote />` | *Interact with this content on the website.* |
| `<PrintFallback interactiveNote />` | *Interactive content not available - see it on the website.* |

The link is built at build time from Astro's `site` option, `mathBook`'s `urlBase`, the chapter's slug, and the `id` of the nearest enclosing element (usually the figure). Changing domains therefore only requires updating the site configuration. If `site` is not set, the message appears without a link. Any children are shown before the message.

---

## Virtual Modules

Three virtual modules are available in your components and pages:

```ts
import { katexMacros } from 'virtual:astro-math-book/katex-macros';
// Record<string, string>

import registry from 'virtual:astro-math-book/registry';
// Record<string, RegistryEntry>

import bibliography from 'virtual:astro-math-book/bibliography';
// Record<string, BibEntry>

import citations from 'virtual:astro-math-book/citations';
// Record<string, { href: string; label: string }[]>
```

TypeScript types are provided automatically via `src/virtual.d.ts`.

---

## Peer Dependencies

| Package | Version |
|---|---|
| `astro` | `>=4.0.0` |
| `react` | `>=18.0.0` |
| `react-dom` | `>=18.0.0` |
| `zod` | `>=3.0.0` |

---

## License

[MIT](./LICENSE) © 2026 Jeffrey Pavelka
