# BioKG-Align kit — documentation

Reference material that complements the kit's `README.md` (kit 0.4.0, data release v0.4.0). Each
document is self-contained; cross-references are explicit. The machine-readable contract is
[`submission_schema.json`](../submission_schema.json). The same pages are rendered on the
[website](https://biokg-align.lasige.di.ciencias.ulisboa.pt/documentation/).

## Contents

| File | What you'll find |
|------|------------------|
| [building_with_kit.md](building_with_kit.md) | End-to-end workflows for the typical participant journey, and the baseline results. |
| [submission_format.md](submission_format.md) | The five-column, ID-joined submission TSV: columns, types, header, packaging. |
| [submission_scoring.md](submission_scoring.md) | The join by `QueryID`, the eight rules (strict on the leaderboard, lenient for local train/valid scoring), worked example. |
| [metric_families.md](metric_families.md) | Reference mappings, Hierarchy-Aware Typed nDCG@10, diagnostic families; key names; macro and repeat-run conventions. |
| [graded_relevance.md](graded_relevance.md) | Gain ladder (with the equivalence partial gain parameter) and the construction of `graded.tsv`. |
| [pool_model.md](pool_model.md) | Queries per source, why their pools differ, opaque IDs and shuffled rows, `QueryID` keying. |
| [data_card.md](data_card.md) | Release file inventory, column schemas, source versions, licences and limitations. |

## Conventions used throughout

- **Source vs target.** A "source" entity is the query entity; a "target" entity is a
  candidate from the partner ontology.
- **Relation shorthand.** `eq` ≡ `equivalent`, `ssbt` ≡ `source_subsumed_by_target`, `sst` ≡
  `source_subsumes_target`. The shorthands never appear in any file or submission row.
- **Per-query keying.** Every per-query lookup is keyed by the opaque `QueryID`
  (`<task>-<8 hex>`). A source can own two queries with different pools; never key by
  `SrcEntity`.
- **Commands.** Examples call the installed entry point `biokg-align-kit` (after
  `python3 -m pip install -e .` in the kit). Without installing, replace it with
  `PYTHONPATH=src python3 -m biokg_align_kit`, run from the root of the kit. `$DATA` stands for the
  directory of the downloaded data release.
- **Leaderboard.** "The leaderboard" is the benchmark's scoring platform (CodaBench); it runs
  the kit's scorer in strict mode against the private test gold.
