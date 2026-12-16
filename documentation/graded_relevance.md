# Graded relevance

The Hierarchy-Aware Typed nDCG@10 metric relies on a per-query gain table: a mapping $(\mathrm{target}, \mathrm{relation}) \mapsto g$ with $g \in [0, 1]$. This document specifies the gain ladder and how to construct the corresponding TSV file. The companion document [metric_families.md](metric_families.md) shows where these gains feed into the scoring formula.

## File schema

The `*.graded.tsv` file uses the following schema:

`evaluation/<task>/<split>.graded.tsv`:

| Column      | Type   | Description                                      |
|-------------|--------|--------------------------------------------------|
| `QueryID`   | string | The query's opaque identifier.                   |
| `SrcEntity` | string | Source query entity.                             |
| `TgtEntity` | string | Candidate target (always a member of the pool).  |
| `Relation`  | string | Relation (one of the canonical three).           |
| `Gain`      | float  | Graded gain in (0, 1], six decimals.             |

Only non-zero gains are stored. Each row gives the gain of one prediction. Missing pairs have gain zero.

## Reference mappings and partial credit

For an **equivalence query** with reference $s\equiv e$, the equivalence has gain 1. Either subsumption relation on $e$ receives $\gamma=0.6$. If $a$ is an ancestor of $e$ at distance $d$, predicting $s\sqsubseteq a$ receives $\gamma/(1+d)$. For a descendant $b$, the corresponding prediction is $s\sqsupseteq b$.

For a **subsumption query**, every eligible direct parent or child of $e$ among the candidates receives gain 1 with its corresponding relation. Starting from each reference $s\sqsubseteq t$, follow ancestors of $t$. Starting from $s\sqsupseteq t$, follow descendants of $t$. The gain at distance $d$ along either path is $1/(1+d)$ for the same relation. Use shortest paths of up to three edges.

If a prediction is reachable from several references, the gain is the maximum over these paths. The prediction contributes only once. The [metric definitions](metric_families.md) explain rank discounting and normalisation.

### Two equally direct subclasses

In the SNOMED CT–FMA training query `SNOMED-FMA-4819bcc4`, the source *Toe structure* is equivalent to *Toe*. *Third toe* and *Little toe* are direct subclasses of *Toe*. Each receives gain 1 with `source_subsumes_target`. *Left third toe*, a direct subclass of *Third toe*, receives 0.5 with that relation. Either direct subclass at rank 1 earns Hits@1. H-nDCG@10 also rewards ranking the other direct subclass highly.

## Construction with the kit

For a complete release-shape build (`$DATA` is the release directory):

```bash
biokg-align-kit build-graded-relevance \
  --preferred  "$DATA/evaluation/NCIT-DOID/valid.preferred.tsv" \
  --candidates "$DATA/tasks/NCIT-DOID/valid.cands.tsv" \
  --triples    "$DATA/graph/triples.csv" \
  --output     /tmp/NCIT-DOID.valid.graded.tsv
```

The two parameters of the ladder default to the canonical values and can be set with
`--max-distance` (default 3) and `--equivalence-partial-gain` (default 0.6, must be in (0, 1]).

The command reads the matching `.answers.tsv` beside `.preferred.tsv`. Use `--answers` to specify another location. For the release graph, it uses `subclass_of` edges whose `projection_method` contains `normalized_hierarchy`. Projection edges from other sources remain available for training. The training and validation grades can be reproduced directly from the public files.

## Worked example (mini fixture)

Mini fixture reference mappings (`evaluation/NCIT-DOID/valid.preferred.tsv`, both
equivalence-preferred):

```text
NCIT-DOID-5650697f  NCIT:C002  DOID:D002  equivalent
NCIT-DOID-e4b065eb  NCIT:C001  DOID:D001  equivalent
```

Hierarchy from `triples.csv` (`subclass_of` only, restricted to DOID):

```text
DOID:D001 ⊑ DOID:D000
DOID:D002 ⊑ DOID:D000
DOID:D000 ⊑ DOID:DROOT
DOID:D003 ⊑ DOID:DROOT
```

Candidate set: `{DOID:D000, DOID:D001, DOID:D002, DOID:D003}`.

For the `NCIT:C001` query (gold `(D001, eq)`):

- `(D001, eq)` $\rightarrow$ `1.0`
- `(D001, ssbt)` $\rightarrow$ `0.6`
- `(D001, sst)` $\rightarrow$ `0.6`
- `(D000, ssbt)` $\rightarrow$ `0.6 / (1 + 1) = 0.3` (D000 is the direct parent, distance 1)
- D003 is unrelated; no credit. D002 is a sibling — not on the ancestor or descendant walk; no credit.

These four numbers are exactly what `examples/mini/evaluation/NCIT-DOID/valid.graded.tsv`
contains for the `NCIT:C001` query.
