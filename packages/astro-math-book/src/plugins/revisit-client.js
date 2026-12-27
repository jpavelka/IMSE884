/**
 * Dev server only: the "remove" buttons on <Revisit> tags, and the floating
 * panel that counts the tags on a page and steps through them.
 */

export function initRevisitTools(removeUrl) {
  // Delegated, because footnotes and row annotations show copies of the markup.
  document.addEventListener('click', (e) => {
    const button = e.target.closest?.('[data-revisit-source]');
    if (!button) return;
    e.preventDefault();
    e.stopPropagation();
    remove(button, removeUrl);
  }, true);

  addPanel();
}

async function remove(button, url) {
  const { file, reason } = JSON.parse(button.dataset.revisitSource);
  const question = `Remove this <Revisit> tag from ${file}? Its contents are kept.`;
  if (!confirm(reason ? `${question}\n\nReason: ${reason}` : question)) return;

  button.disabled = true;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: button.dataset.revisitSource,
  });
  if (res.ok) location.reload();
  else alert('Could not remove this Revisit: ' + await res.text());
}

/** What to scroll to for a tag. Some are inside content that isn't on screen. */
function targetOf(el) {
  // The source of a footnote or row annotation is hidden: go to its number
  const note = el.closest('[data-fn-body]')?.dataset.fnBody;
  let target = note === undefined ? el : (
    document.querySelector(`[data-annot-toggle="${note}"]`)
    ?? document.querySelector(`[data-fn-tooltip="${note}"]`)?.parentElement
    ?? el
  );
  while (target.parentElement && !target.getClientRects().length) target = target.parentElement;
  return target;
}

function addPanel() {
  const items = [...document.querySelectorAll('.revisit, .revisit-inline')]
    // Skip the copies in footnote popups and annotation panels
    .filter((el) => !el.closest('[data-fn-tooltip], [data-annot-annotation]'));
  if (!items.length) return;

  const panel = document.createElement('div');
  panel.className = 'revisit-panel';

  const count = document.createElement('span');
  count.textContent = `${items.length} <Revisit> item${items.length === 1 ? '' : 's'} on this page`;

  const position = document.createElement('span');
  position.className = 'revisit-panel-position';

  let current = -1;
  let marked;
  function go(index) {
    current = (index + items.length) % items.length;
    position.textContent = `${current + 1}/${items.length}`;
    marked?.classList.remove('revisit-current');
    marked = targetOf(items[current]);
    marked.classList.add('revisit-current');
    // Blocks can be tall, so show where they start; center the small targets
    marked.scrollIntoView({ block: marked.matches('.revisit') ? 'start' : 'center' });
  }

  function arrow(text, label, step) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.title = label;
    button.setAttribute('aria-label', label);
    // The first press goes to the first or last item
    button.addEventListener('click', () => go(current < 0 && step < 0 ? -1 : current + step));
    return button;
  }

  position.textContent = `–/${items.length}`;
  panel.append(
    count,
    arrow('↑', 'Previous Revisit', -1),
    position,
    arrow('↓', 'Next Revisit', 1),
  );
  document.body.append(panel);
}
