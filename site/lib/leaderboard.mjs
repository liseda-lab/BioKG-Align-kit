/**
 * Reads the CodaBench snapshot written by .github/scripts/fetch_codabench.py
 * (results/live/codabench.json at the kit root). Returns null when there is no
 * snapshot, which is the normal state until the benchmark's CodaBench id is
 * set as a repository variable.
 */
import fs from 'node:fs';
import path from 'node:path';
import { KIT_ROOT } from './kit.mjs';

export const SNAPSHOT_REL = 'results/live/codabench.json';

// Display names of the score keys the benchmark's scoring program writes.
// A key that is not listed here is shown under its own name.
export const COLUMN_LABELS = {
  preferred_typed_mrr: 'Pref. Typed MRR',
  hierarchy_aware_typed_ndcg_at_10: 'H-nDCG@10',
  preferred_typed_hits_at_1: 'Hits@1',
  preferred_typed_hits_at_5: 'Hits@5',
  preferred_typed_hits_at_10: 'Hits@10',
  preferred_entity_relation_macro_f1: 'Relation macro-F1',
  queries: 'Queries',
};
export const PRIMARY_KEY = 'preferred_typed_mrr';

// "preferred_typed_mrr_ncit_doid" -> "NCIT-DOID MRR": the per-task columns of
// the primary metric, whatever the tasks of the release are.
export function labelFor(key) {
  if (COLUMN_LABELS[key]) return COLUMN_LABELS[key];
  const perTask = /^preferred_typed_mrr_(.+)$/.exec(key);
  return perTask ? `${perTask[1].replace(/_/g, '-').toUpperCase()} MRR` : key;
}

export function readSnapshot() {
  const file = path.join(KIT_ROOT, SNAPSHOT_REL);
  if (!fs.existsSync(file)) return null;
  try {
    const snap = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(snap.phases)) return null;
    return snap;
  } catch {
    return null;
  }
}
