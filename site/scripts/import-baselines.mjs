/**
 * Regenerates the site's result and release-fact data from a public data
 * release directory:
 *
 *   node scripts/import-baselines.mjs <release_dir> [--triples N] [--relation-types N]
 *
 * Reads baseline_results.json, baseline_results_macro.json, release_manifest.json,
 * license_manifest.json, reports/kg_metrics.csv, reports/ontology_metrics.csv and
 * reports/candidate_metrics.json, and writes src/data/baselines.json and
 * src/data/release.json. Nothing private is read: every input is a file of the
 * public package.
 *
 * The triple and relation-type counts are not in the release reports; pass
 * them with the flags when they have been measured. Without the flags the
 * values already in src/data/release.json are kept.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(HERE, '../src/data');

const args = process.argv.slice(2);
const releaseDir = args.find((a) => !a.startsWith('--'));
if (!releaseDir) {
  console.error('usage: node scripts/import-baselines.mjs <release_dir> [--triples N] [--relation-types N]');
  process.exit(2);
}
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? null : Number(String(args[i + 1]).replace(/[,_]/g, ''));
};
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(releaseDir, rel), 'utf8'));
const readCsv = (rel) => {
  const [head, ...rows] = fs.readFileSync(path.join(releaseDir, rel), 'utf8').trim().split(/\r?\n/);
  const cols = head.split(',');
  return rows.map((r) => Object.fromEntries(r.split(',').map((v, i) => [cols[i], v])));
};
const round = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : null);

// ---- baselines ------------------------------------------------------------
const METRICS = [
  'preferred_typed_mrr',
  'hierarchy_aware_typed_ndcg_at_10',
  'preferred_typed_hits_at_1',
  'preferred_typed_hits_at_5',
  'preferred_typed_hits_at_10',
];
const macro = readJson('baseline_results_macro.json');
const perTask = readJson('baseline_results.json');
const manifest = readJson('release_manifest.json');
if (manifest.construction?.evaluation_rule !== 'direct-mappings-v1') {
  throw new Error('Use the release with full direct reference mappings to import benchmark results.');
}
const tasks = manifest.tasks;

const cell = (rep, flat, key) => {
  // rep = {mean, std, n_runs}; flat = the run-0 values, used when no repeat block exists
  const n = rep?.n_runs ?? 1;
  const mean = rep?.mean?.[key] ?? flat?.[key];
  return { mean: round(mean), sd: n > 1 ? round(rep.std[key]) : null };
};
const systems = Object.keys(macro)
  .filter((k) => k !== 'repeats')
  .map((id) => {
    const rep = macro.repeats?.[id];
    const row = {
      id,
      runs: rep?.n_runs ?? 1,
      macro: Object.fromEntries(METRICS.map((m) => [m, cell(rep, macro[id], m)])),
      tasks: {},
    };
    for (const task of tasks) {
      const key = `${task}/${id}`;
      const trep = perTask.repeats?.[key];
      row.tasks[task] = Object.fromEntries(METRICS.map((m) => [m, cell(trep, perTask[key], m)]));
    }
    return row;
  })
  .sort((a, b) => b.macro.preferred_typed_mrr.mean - a.macro.preferred_typed_mrr.mean || a.id.localeCompare(b.id));

fs.writeFileSync(
  path.join(DATA, 'baselines.json'),
  JSON.stringify({ split: 'test', tasks, metrics: METRICS, systems }, null, 1) + '\n',
);

// ---- release facts ----------------------------------------------------------
const kg = Object.fromEntries(readCsv('reports/kg_metrics.csv').map((r) => [r.metric, Number(r.value)]));
const onto = readCsv('reports/ontology_metrics.csv');
const cand = readJson('reports/candidate_metrics.json');
const licences = readJson('license_manifest.json');
const previousPath = path.join(DATA, 'release.json');
const previous = fs.existsSync(previousPath) ? JSON.parse(fs.readFileSync(previousPath, 'utf8')) : {};

const release = {
  nodes: kg.nodes,
  triples: flag('--triples') ?? previous.triples ?? null,
  relationTypes: flag('--relation-types') ?? previous.relationTypes ?? null,
  anchors: kg.anchors,
  candidatesPerQuery: manifest.candidate_count,
  ontologies: onto.map((o) => ({
    code: o.ontology,
    classes: Number(o.classes),
    version: manifest.resolved_versions?.[o.ontology]?.version ?? null,
    licence: licences[o.ontology]?.license ?? null,
  })),
  queries: Object.fromEntries(
    tasks.map((t) => [t, { train: cand[t].train.queries, valid: cand[t].valid.queries, test: cand[t].test.queries }]),
  ),
};
fs.writeFileSync(previousPath, JSON.stringify(release, null, 1) + '\n');
console.log(`import-baselines: ${systems.length} systems, ${tasks.length} tasks; release facts written.`);
