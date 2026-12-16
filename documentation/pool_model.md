# The pool model

A source entity can contribute more than one query. This document explains how queries are
formed, what the released files show about them, and why everything is keyed by `QueryID`.

## Queries per source

An equivalence query has a single reference mapping to the retained equivalent target. If that class has an eligible direct parent or child, we also construct a subsumption query. We first sample a neighbour to build the candidate set, balancing the two directions within each ontology pair where possible. The sampled mapping is recorded in `preferred.tsv`.

For a subsumption query, `answers.tsv` includes every eligible direct neighbour present in the candidate set. A parent requires `source_subsumed_by_target` and a child requires `source_subsumes_target`. We exclude roots and targets proposed as equivalent to the source. The relation is evaluated with the target it belongs to. For a source with only curated subsumptions, each mapping has its own query.

## The pools of one source's queries differ

The two queries of a source are built from **different** 50-candidate pools: the
subsumption-mode pool excludes the equivalence target, and the equivalence-mode pool excludes
the sampled subsumption target (it is a known positive of the source). Both pools contain the
sampled target, a structural tier (hierarchical neighbours of that target), and lexical,
semantic-rerank and random tiers.

## What the released files show

| File | Train / valid | Test |
|------|---------------|------|
| `tasks/<task>/<split>.cands.tsv` | `QueryID, SrcEntity, TgtCandidates` | same three columns |
| `evaluation/<task>/<split>.answers.tsv`, `.preferred.tsv`, `.graded.tsv` | public | private (organiser package) |
| `evaluation/query_metadata.tsv` (`QueryID, Task, Split, SrcEntity, QueryMode`) | public rows | private rows |

- `QueryID` is `<task>-<8 hex>`: the prefix names the task and the eight hexadecimal digits are a
  keyed hash, so the identifier does not encode the mode, and rows
  are **shuffled** per task and split, so neither the identifier nor the row position reveals
  which query of a source is which. The release ships `reports/query_mode_predictability.json`,
  a construction-metadata diagnostic showing that row position predicts the mode no better than
  the majority class. The pools' tier composition, which `tasks/<task>/<split>.composition.json`
  publishes for train and valid, is a different matter: the same report shows it predicts the mode
  well above the majority rate (v0.4.0 validation: logistic accuracy 0.68–0.75 against 0.50).
- Candidate lists are sorted, so their order carries no information either.
- The query mode is published for train and valid (`evaluation/query_metadata.tsv`) and withheld
  for test. Aggregate counts per task, split and mode are public
  (`reports/reference_construction.json`).
- Because the two queries of a source have different pools, comparing them can reveal
  information about the gold; this is a known property of the pool model (both pools are needed
  for the two queries) and is not hidden by opaque identifiers.

v0.4.0 counts (test, equivalence-mode + subsumption-mode): NCIT-DOID 1,851 + 1,837,
SNOMED-FMA 2,972 + 2,968, SNOMED-NCIT 10,337 + 10,296 (30,261 queries).

## Keying contract

Every per-query structure in the kit is keyed by `QueryID`:

- `scoring.load_query_index(paths)` → `{QueryID: Query(query_id, task, source, candidates)}`;
- `scoring.load_answers(path)` → `{QueryID: {(TgtEntity, Relation), ...}}`;
- `scoring.load_preferred_pairs(path)` → `{QueryID: (TgtEntity, Relation)}`;
- `scoring.load_graded_relevance(path)` → `{QueryID: {(TgtEntity, Relation): gain}}`;
- `scoring.load_submission(path, index)` joins submission rows by `QueryID`.

Never key by `SrcEntity`: two queries of the same source would merge. The paired-query tests in
`tests/test_kit_full.py` pin this on `examples/mini_paired/` (2 sources × 2 queries, different
pools).
