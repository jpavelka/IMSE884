/**
 * Dev server only: Ctrl + right-click copies the id of what's under the pointer,
 * or the key of a citation. With Shift it copies the whole <Ref> or <Cite> tag.
 */

/** Blocks that could have had an id, to tell "no id" apart from plain text. */
const BLOCKS = '.math-env, .math-problem, figure, .equation-block, .subeq-block, .annot-align-block, .algo-line, h1, h2, h3, h4, h5, h6';

export function initCopyId(registryUrl) {
  document.addEventListener('contextmenu', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    copy(e, registryUrl);
  }, true);
}

async function copy({ target, clientX, clientY, shiftKey }, registryUrl) {
  const say = (message) => toast(message, clientX, clientY);
  try {
    // Read each time, so ids added since the page loaded are known
    const res = await fetch(registryUrl);
    if (!res.ok) throw new Error(await res.text());
    const registry = await res.json();

    const cite = citeKey(target);
    const id = cite ?? refTarget(target, registry) ?? enclosingId(target, clientY, registry);
    if (!id) {
      say(target.closest(BLOCKS) ? 'This block has no ID' : 'No ID here');
      return;
    }

    const text = shiftKey ? `<${cite ? 'Cite' : 'Ref'} id="${id}" />` : id;
    await navigator.clipboard.writeText(text);
    say(`Copied ${text}`);
  } catch (error) {
    say(`Could not copy: ${error.message}`);
  }
}

/** The key of the citation or bibliography entry under the pointer. */
function citeKey(target) {
  const link = target.closest('.cite > a.ref-link');
  if (link) return decodeURIComponent(link.hash).replace(/^#bib-/, '');
  const entry = target.closest('.bib-entry') ?? target.closest('.cite')?.querySelector(':scope > a.ref-link');
  if (!entry) return null;
  return (entry.id || decodeURIComponent(entry.hash).slice(1)).replace(/^bib-/, '');
}

/** What the <Ref> under the pointer, or its popup, points to. */
function refTarget(target, registry) {
  const link = target.closest('a.ref-link');
  if (link) {
    const href = decodeURIComponent(link.pathname + link.hash);
    const found = Object.values(registry).find((entry) => entry.href === href);
    if (found) return found.id;
  }
  const popup = target.closest('.ref')?.querySelector(':scope > [data-ref-tooltip]');
  return popup?.dataset.refTooltip.split('|')[0] ?? null;
}

/** The innermost thing around the pointer that <Ref> knows about. */
function enclosingId(target, y, registry) {
  for (let el = target; el; el = el.parentElement) {
    // Rows of aligned equations aren't elements: match their anchors by height
    if (el.matches('.subeq-block, .annot-align-block')) {
      const row = [...el.querySelectorAll('.subeq-anchor')].find((anchor) => {
        const { top, bottom } = anchor.parentElement.getBoundingClientRect();
        return y >= top && y <= bottom;
      });
      if (row && Object.hasOwn(registry, row.id)) return row.id;
    }
    if (el.id && Object.hasOwn(registry, el.id)) return el.id;
    // The chapter's title carries no id of its own
    if (el.matches('main h1')) {
      const path = decodeURIComponent(location.pathname).replace(/\/$/, '');
      const chapter = Object.values(registry).find((entry) => entry.type === 'Chapter' && entry.href === path);
      if (chapter) return chapter.id;
    }
  }
  return null;
}

let shown;
function toast(message, x, y) {
  shown?.remove();
  const el = shown = document.createElement('div');
  el.textContent = message;
  el.setAttribute('role', 'status');
  el.style.cssText = 'position:fixed;z-index:10000;padding:0.35em 0.7em;border-radius:6px;'
    + 'background:#222;color:#fff;font:13px/1.4 ui-monospace,monospace;'
    + 'box-shadow:0 2px 8px rgba(0,0,0,0.3);pointer-events:none';
  document.body.append(el);
  el.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - el.offsetWidth - 8))}px`;
  el.style.top = `${Math.max(8, Math.min(y + 12, innerHeight - el.offsetHeight - 8))}px`;
  setTimeout(() => el.remove(), 2000);
}
