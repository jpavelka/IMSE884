// The contents of every reference popup, keyed as in the shells' data-ref-tooltip.
import type { APIRoute } from 'astro';
import registry from 'virtual:astro-math-book/registry';
import { algoContext, refKind, tooltipHTML } from '../lib/refTooltip';

export const GET: APIRoute = () => {
  const tooltips: Record<string, string> = {};
  for (const [id, entry] of Object.entries(registry as Record<string, any>)) {
    if (entry.draft) continue;
    tooltips[id] = tooltipHTML(entry);
    if (refKind(entry).isAlgoLine && algoContext(entry, true).childrenView) {
      tooltips[`${id}|children`] = tooltipHTML(entry, true);
    }
  }
  return new Response(JSON.stringify(tooltips), { headers: { 'Content-Type': 'application/json' } });
};
