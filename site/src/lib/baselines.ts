// The organiser baselines as the site shows them: the imported results
// (src/data/baselines.json) filtered by the `baselines` switch of
// site.config.mjs and ranked by the primary metric. Every page that lists,
// counts or charts baselines reads them from here, so a hidden system appears
// nowhere on the site's own pages.
import { site } from '../config';
import { SYSTEMS } from '../data/content';
import baselines from '../data/baselines.json';

export type Cell = { mean: number; sd: number | null };
export type Sys = (typeof baselines.systems)[number];

const switches = site.baselines ?? {};
const known = new Set(baselines.systems.map((s) => s.id));
for (const [id, shown] of Object.entries(switches)) {
  if (!known.has(id)) {
    throw new Error(`site.config.mjs: baselines.${id} is not a system of src/data/baselines.json (${[...known].join(', ')})`);
  }
  if (typeof shown !== 'boolean') throw new Error(`site.config.mjs: baselines.${id} must be true or false`);
}
for (const id of known) {
  if (!SYSTEMS[id]) throw new Error(`src/data/content.ts: SYSTEMS has no entry for the baseline "${id}"`);
}

const ranked = baselines.systems
  .slice()
  .sort((a, b) => b.macro.preferred_typed_mrr.mean - a.macro.preferred_typed_mrr.mean || SYSTEMS[a.id].order - SYSTEMS[b.id].order);

export const isShown = (id: string): boolean => switches[id] !== false;

/** The baselines the site shows, best first. */
export const SHOWN: Sys[] = ranked.filter((s) => isShown(s.id));
if (SHOWN.length === 0) throw new Error('site.config.mjs: baselines hides every system; the Baselines page needs at least one');
/** How many baselines of the release the site does not show. */
export const HIDDEN_COUNT = ranked.length - SHOWN.length;
export const BASELINE_TASKS: string[] = baselines.tasks;

/** The model id without its organisation: 'org/name' -> 'name'. */
export const shortModel = (id: string): string | undefined => SYSTEMS[id].model?.split('/').pop();
/** A system's name with its encoder alongside, for running text. */
export const nameOf = (id: string): string => (SYSTEMS[id].model ? `${SYSTEMS[id].label} (${shortModel(id)})` : SYSTEMS[id].label);

/** A bar-chart axis that fits the given values: steps of 0.2, at least to 0.2. */
export const axisFor = (values: number[]): { max: number; ticks: number[] } => {
  const top = values.length ? Math.max(...values) : 0;
  const steps = Math.max(1, Math.ceil((top + 0.02) / 0.2 - 1e-9));
  return { max: steps * 0.2, ticks: Array.from({ length: steps + 1 }, (_, i) => Math.round(i * 2) / 10) };
};

const WORDS = [
  'no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
];
/** A small count in words ('five'); digits above twenty. */
export const inWords = (n: number): string => WORDS[n] ?? String(n);
export const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** 'a', 'a and b', 'a, b and c'. */
export const listOf = (items: string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
