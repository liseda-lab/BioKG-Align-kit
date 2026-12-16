# Data Card — BioKG-Align v0.4.0

This data card describes the public artefacts of the BioKG-Align benchmark, data release v0.4.0. It gives file-level documentation for participants integrating the data into their pipelines. For the other reference documents see the rest of this directory.

## Overview

BioKG-Align is a typed link-prediction benchmark over a unified biomedical knowledge graph projected from five OWL ontologies: SNOMED CT, NCIT, FMA, ORDO, and DOID. The graph contains 723,801 nodes and 2,180,468 triples over 348 relation types; upstream cross-reference resources are used to construct the reference alignments but are not released as task ontologies in the graph.

The entity set is **classes only**: SNOMED concepts that function as properties in SNOMED's own OWL (137 concept-model object and concrete-domain data properties, which RF2 lists as ordinary concepts) are excluded from the entities, queries, and graph nodes. They keep their role as relation types in `triples.csv` and their property axioms in the Datalog layer.

The benchmark defines three task pairs: NCIT-DOID, SNOMED-FMA, and SNOMED-NCIT. ORDO is part of the
graph but is the source or target of no task. Each query has an opaque identifier, 50 candidate target
entities and three relation types, so a submission carries 150 rows per query.

| Task | Train | Valid | Test |
|------|------:|------:|-----:|
| NCIT-DOID | 7,345 | 1,200 | 3,688 |
| SNOMED-FMA | 12,369 | 2,063 | 5,940 |
| SNOMED-NCIT | 42,207 | 7,011 | 20,633 |
| **Total** | 61,921 | 10,274 | 30,261 |

About half of each task's queries are equivalence-mode and half subsumption-mode.

Results on v0.4.0 are **not comparable** with results reported for earlier development versions
(v0.3.x and before): subsumption-mode queries are sampled per task, and query identity changed
(opaque IDs, ID-joined scoring).

## Released artefacts

Top-level release layout:

```
BioKG-Align-v0.4.0/
├── graph/
│   ├── triples.csv, properties.csv, anchors_train.tsv
│   ├── facts.dl (.input driver), <relation>.facts, owl2rl_core.dl, rules.dl, conflict_rules.dl
│   ├── legacy_projection_rules.dl, legacy_projection_facts.dl
│   └── datalog_terms.tsv, datalog_schema.json, node_schema.json, relation_schema.json
├── alignments/
│   ├── train.tsv
│   └── valid.tsv
├── tasks/
│   ├── NCIT-DOID/
│   │   ├── train.cands.tsv, valid.cands.tsv, test.cands.tsv   # QueryID, SrcEntity, TgtCandidates
│   │   └── train.composition.json, valid.composition.json     # tier counts per QueryID
│   ├── SNOMED-FMA/  (same layout)
│   └── SNOMED-NCIT/ (same layout)
├── evaluation/
│   ├── NCIT-DOID/
│   │   ├── train.answers.tsv, train.preferred.tsv, train.graded.tsv
│   │   └── valid.answers.tsv, valid.preferred.tsv, valid.graded.tsv
│   ├── SNOMED-FMA/  (same layout)
│   ├── SNOMED-NCIT/ (same layout)
│   ├── query_metadata.tsv         # train and valid queries only
│   ├── sample_submission.tsv, submission_schema.json, scorer
├── baseline_predictions/          # <task>.<baseline>.tsv (run 0) and <task>.<baseline>.run<i>.tsv
├── baseline_results.json / baseline_results_macro.json / baseline_results.md
├── reports/                       # incl. reference_construction.json, query_mode_predictability.json
├── README.md / data_card.md
├── release_manifest.json
└── license_manifest.json
```

The test evaluation files (`evaluation/<task>/test.{answers,preferred,graded}.tsv` and the test rows of
`query_metadata.tsv`, i.e. the per-query test modes) are organiser-only; the leaderboard scores
submissions against them. Aggregate test counts per task and mode are public in
`reports/reference_construction.json`.

## File schemas

### `graph/triples.csv`

Typed graph triples including intra-ontology relations and released training anchors.

| Column              | Type    | Description                                                                                          |
|---------------------|---------|------------------------------------------------------------------------------------------------------|
| `triple_id`         | string  | Stable per-triple identifier (e.g. `T00000001`).                                                     |
| `head_id`           | string  | Source (head) entity identifier (e.g. `SNOMED:12345`).                                               |
| `relation`          | string  | Relation type: hierarchy (subclass) edges plus ontology object properties (348 distinct values).     |
| `tail_id`           | string  | Target (tail) entity identifier.                                                                     |
| `head_ontology`     | string  | Head entity's ontology code.                                                                         |
| `tail_ontology`     | string  | Tail entity's ontology code.                                                                         |
| `source`            | string  | Edge origin: `ontology` (asserted axiom), `ontology_hierarchy` (normalised hierarchy row, e.g. RF2 is-a), `ontology_projection` (mOWL OWL2Vec*), or `verified_lexical_anchor`. |
| `provenance`        | string  | Free-text origin detail (e.g. `source_axiom`, the source ontology code, or the anchor method).       |
| `is_inferred`       | boolean | Reasoner-closure flag.                                                                               |
| `is_anchor`         | boolean | `true` for the cross-ontology training anchors (10 in the canonical build), `false` otherwise.       |
| `source_axiom_type` | string  | Originating axiom/projection class: `SubClassOf`, `OWL2VecStar`, `ExistentialRestriction`, or `AlignmentAnchor`. |
| `projection_method` | string  | How the edge was produced (e.g. `normalized_subclass`, `mowl_owl2vecstar`, `normalized_existential`). |
| `release_layer`     | string  | Release layer; `public` for every edge in the public package.                                        |

### `graph/properties.csv`

Per-entity metadata.

| Column                | Type   | Description                                                                       |
|-----------------------|--------|-----------------------------------------------------------------------------------|
| `node_id`             | string | Entity identifier in `ONTOLOGY:LOCAL_ID` form (e.g. `DOID:DOID_0001816`).         |
| `ontology`            | string | Source ontology code.                                                             |
| `iri`                 | string | Full OWL IRI.                                                                     |
| `local_id`            | string | Ontology-local identifier (`node_id` without the ontology prefix).                |
| `preferred_label`     | string | Primary label.                                                                    |
| `synonyms`            | string | Alternative labels; multiple synonyms are `\|`-separated. Empty where none.       |
| `definition`          | string | Definition text where present (populated for a minority of entities).             |
| `semantic_category`   | string | High-level semantic type; not populated in the public release.                    |
| `source_version`      | string | Version of the source ontology the entity was drawn from.                         |
| `property_provenance` | string | Provenance tag for the released properties (`preprocessed_public_safe`).          |

Note: annotations that could expose hidden test labels are withheld from this file.

### OWL 2 RL Datalog files

Canonical Soufflé-compatible OWL 2 RL/RDF files. `facts.dl` is the fact-loading driver: the asserted facts ship as one tab-separated `<relation>.facts` file per relation (`source_triple` carries the logical RDF triples as `(graph, s, p, o)` rows; the remaining relations are literal support facts), loaded via Soufflé `.input` directives — inline atoms would be unparseable at release scale. Run Soufflé from the `graph/` directory (or pass `-F graph/`). `owl2rl_core.dl` contains declarations and recursive rules. `rules.dl` outputs the full closure and inconsistencies, while `conflict_rules.dl` is the lightweight scoring driver that outputs only `inconsistency(...)`. `datalog_terms.tsv` maps stable symbols back to IRIs, literals, datatypes, language tags, and blank nodes. The previous class-centric projection is retained for compatibility as `legacy_projection_facts.dl` and `legacy_projection_rules.dl`.

When the scorer is given `--graph-dir`, it inserts the submission's top mapping per query as temporary RDF facts and reports only inconsistencies that were not already present in the baseline public graph. This is an OWL 2 RL Datalog inconsistency metric, not a full-OWL unsatisfiable-class count. The same program can drive a coherence check via canary individuals (`building_with_kit.md`, Workflow 8).

**Reference-consistency curation (declared post-processing).** The released fact base is curated so that the shipped theory cannot contradict the reference alignment, removing the **minimal** clashing fact set and nothing else: pairwise disjointness axioms inconsistent with the complete reference alignment are removed (105 of 26,553); an `owl:AllDisjointClasses` list containing a clashing member-pair is decomposed into pairwise `owl:disjointWith` facts for its non-clashing pairs (527 of 7,142 lists decomposed, removing 2,218 clashing member-pairs and emitting 147,966 non-clashing pairwise facts; the other 6,615 lists ship untouched); and an `owl:FunctionalProperty` / `owl:InverseFunctionalProperty` typing is removed only where probing shows it produces inconsistency witnesses (7 of 27, all FMA value-slot properties). Everything else — including all remaining list-based disjointness — ships intact, so the export stays maximally complete under OWL 2 RL. The exact aggregate counts ship machine-readably in `datalog_schema.json` (`disjointness_curation`); the build verifies that canary probing of the released facts — alone, or with any subset of the reference alignment merged — yields **zero** inconsistency witnesses. Two consequences participants can rely on:

- The retained disjointness (pairwise and list-based alike) is **certified consistent with every reference mapping**: if merging one of your candidate mappings induces an inconsistency, that mapping is not in the reference. Conflict counts (Workflow 5) and canary checks (Workflow 8) are therefore sound pruning signals.
- A clean check is expected, not evidence of full-OWL coherence: the curation removes real upstream axioms (the evidence-based reference is not DL-coherent against them), axioms with existential superclasses (`C ⊑ ∃R.D`) remain outside OWL 2 RL and excluded from the facts (visible quantifier-free as projected edges in `triples.csv`), and full-ontology reasoning requires the upstream OWL sources with a DL reasoner.

### `graph/anchors_train.tsv`

The cross-ontology training anchors, also present in `triples.csv` with `is_anchor = true` (10 rows in
this release).

| Column            | Type   | Description |
|-------------------|--------|-------------|
| `source_id`       | string | Source entity. |
| `target_id`       | string | Target entity. |
| `source_ontology` | string | Source entity's ontology code. |
| `target_ontology` | string | Target entity's ontology code. |
| `relation`        | string | Relation of the anchor (`equivalent`). |
| `anchor_method`   | string | How the anchor was selected (e.g. `train_exact_lexical`). |
| `source_split`    | string | Split the anchor's reference row belongs to (`train`). |

`graph/datalog_schema.json` records the Datalog schema version and the curation counts quoted above;
`graph/node_schema.json` and `graph/relation_schema.json` give the identifier format and the list of
relation types.

### `alignments/train.tsv`, `alignments/valid.tsv`

Cross-ontology mappings with relation types, used as training and validation labels.

| Column                    | Type   | Description                                                                  |
|---------------------------|--------|------------------------------------------------------------------------------|
| `source_id`               | string | Source entity.                                                               |
| `target_id`               | string | Target entity.                                                               |
| `source_ontology`         | string | Source entity's ontology code.                                               |
| `target_ontology`         | string | Target entity's ontology code.                                               |
| `relation`                | string | One of `equivalent`, `source_subsumed_by_target`, `source_subsumes_target`.  |
| `split`                   | string | `train` or `valid`.                                                          |
| `provenance`              | string | Construction-provenance metadata.                                            |
| `confidence_category`     | string | Reference-confidence tag (e.g. `derived_primary`).                           |
| `generation_method`       | string | How the reference pair was generated.                                        |
| `source_ontology_version` | string | Version of the source ontology.                                              |
| `target_ontology_version` | string | Version of the target ontology.                                              |

### `tasks/<task>/{train,valid,test}.cands.tsv`

The task inputs, identical in form for every split. Rows are in a shuffled order (per task and split);
candidate lists are sorted.

| Column          | Type   | Description |
|-----------------|--------|-------------|
| `QueryID`       | string | Query identifier `<task>-<8 hex>`, unique across the release. The prefix names the task; the eight hexadecimal digits are opaque and carry no information about the query. |
| `SrcEntity`     | string | Source query entity. A source can own two queries (different `QueryID`s, different pools). |
| `TgtCandidates` | list   | The 50 candidate target entities (bracketed list, sorted). |

### `evaluation/<task>/{train,valid}.answers.tsv`

| Column          | Type   | Description |
|-----------------|--------|-------------|
| `QueryID`       | string | Query identifier (joins to the cands file). |
| `SrcEntity`     | string | Source query entity. |
| `TgtEntities`   | list   | Targets in the answers for this query. A subsumption query can have several. |
| `Relations`     | list   | One relation per target (parallel to `TgtEntities`). |
| `TgtCandidates` | list   | The query's pool (identical to the cands file). |

### `evaluation/<task>/{train,valid}.preferred.tsv`

| Column      | Type   | Description |
|-------------|--------|-------------|
| `QueryID`   | string | Query identifier. |
| `SrcEntity` | string | Source query entity. |
| `TgtEntity` | string | Target used to construct the candidate set (one per query). |
| `Relation`  | string | Relation of the sampled mapping. The full set of accepted mappings is defined by the answers and the query mode. |

### `evaluation/<task>/{train,valid}.graded.tsv`

Graded relevance for the secondary metric (Hierarchy-Aware Typed nDCG@10); see
[graded_relevance.md](graded_relevance.md).

| Column      | Type   | Description |
|-------------|--------|-------------|
| `QueryID`   | string | Query identifier. |
| `SrcEntity` | string | Source query entity. |
| `TgtEntity` | string | Candidate target (member of the pool). |
| `Relation`  | string | Relation. |
| `Gain`      | float  | Gain in (0, 1]; each reference mapping receives 1.0. |

### `evaluation/query_metadata.tsv`

| Column      | Type   | Description |
|-------------|--------|-------------|
| `QueryID`   | string | Query identifier. |
| `Task`      | string | Task pair. |
| `Split`     | string | `train` or `valid` (test rows are private). |
| `SrcEntity` | string | Source query entity. |
| `QueryMode` | string | `equivalence` iff the sampled relation is `equivalent`, else `subsumption`. |

### `tasks/<task>/{train,valid}.composition.json`

Per-query candidate-pool composition counts, keyed by `QueryID`: how many of the 50 candidates came
from each construction tier (`gold`, `neighbourhood`, `lexical`, `rerank`, `random`), plus aggregates.
Diagnostic transparency only — not needed for training or scoring.

### `reports/reference_construction.json`, `reports/query_mode_predictability.json`

Aggregate query counts per task × split × mode and per-task direction counts of the primary
subsumption references; and a construction-metadata diagnostic showing that row position predicts the
query mode no better than the majority class (train and valid sections; the organiser copy adds test).
The same report gives, without a pass/fail verdict, how well the published tier counts predict the
mode on the validation split: they do carry mode information (v0.4.0 logistic accuracy 0.74
NCIT-DOID, 0.75 SNOMED-FMA, 0.68 SNOMED-NCIT, against a majority rate of 0.50).

### `evaluation/sample_submission.tsv`, `evaluation/submission_schema.json`, `evaluation/scorer`

`sample_submission.tsv` shows the submission header with two rows of a deliberately fake query
(`EXAMPLE-TASK-00000000`). `submission_schema.json` is a copy of the kit's machine-readable submission
contract. `scorer` is a one-line shell wrapper around the kit's `score` command; it needs the kit
installed (see the kit's `README.md`).

### `baseline_predictions/`, `baseline_results.*`

`baseline_predictions/<task>.<system>.tsv` holds a baseline system's predictions for the task's test
queries in the submission format (run 0); `<task>.<system>.run<i>.tsv` holds the repeat runs of the
stochastic systems. `baseline_results.json` gives every system's metrics per task,
`baseline_results_macro.json` the macro over tasks, and `baseline_results.md` the same numbers as
tables; the keys are the ones defined in [metric_families.md](metric_families.md), and
[building_with_kit.md](building_with_kit.md#baseline-results) describes the systems.

## Submission format

One five-column, tab-separated file covering every task, joined to the queries by `QueryID` (row
order irrelevant), with the header

```text
QueryID    SrcEntity    TgtEntity    Relation    Score
```

Every query carries exactly one row per (candidate, relation) — 150 rows. For the v0.4.0 test split
(30,261 queries) a full submission has 4,539,150 rows. `verify` applies the leaderboard's
strict rules; see [submission_format.md](submission_format.md) and
[submission_scoring.md](submission_scoring.md).

## Sources and licences

| Ontology  | Version in this release           | Licence                                                      |
|-----------|-----------------------------------|--------------------------------------------------------------|
| SNOMED CT | US edition, 2026-03-01            | SNOMED CT Affiliate License (institutional access required). |
| NCIT      | snapshot labelled 2026-06-15      | CC BY 4.0.                                                   |
| FMA       | snapshot labelled 2026-06-15      | FMA License (terms apply to redistribution).                 |
| ORDO      | 4.8                               | CC BY 4.0.                                                   |
| DOID      | snapshot labelled 2026-06-15      | CC0 1.0.                                                     |

The same versions are recorded per entity in `properties.csv` (`source_version`) and, with checksums of
the source files, in `release_manifest.json` (`resolved_versions`). `license_manifest.json` carries the
licence of each source in machine-readable form.

SNOMED CT and FMA are distributed under their own terms, which restrict redistribution. How this
release is made available, and what a user must hold or accept to obtain it, is stated on the website's
[Data](https://biokg-align.lasige.di.ciencias.ulisboa.pt/data/) page. The kit's code and documentation
are released under the Apache License 2.0 (`LICENSE` in the kit repository).

## Splits

Splits are by source within each task pair: every reference row of a (task, source) is in one split,
so a source never appears in both training and hidden test of a task. Equivalence-mode and
subsumption-mode queries of a source share its split. The primary subsumption samples
are drawn per task with the direction balance computed within each task (see
`reports/subsumption_only_sampling.json`).

## Ethics and intended use

The released data are curated biomedical ontologies. They contain no human-subject data, patient records, or PII. They describe biomedical concepts (diseases, anatomical structures, procedures, drugs, phenotypes) at the ontology level. Models trained on this benchmark are research prototypes and must not be used for clinical decision-making without independent expert validation.

Known limitations:

- **English-only labels.** Released labels and definitions are English-language. Cross-lingual alignment is out of scope.
- **Snapshot in time.** The ontology versions are the ones listed under [Sources and licences](#sources-and-licences). Later ontology updates are not reflected.
- **Attribute-flavoured classes are in scope.** Concepts the source ontologies type as `owl:Class` — including SNOMED qualifier values and FMA/NCIT attribute classes — remain entities and can carry reference alignments; only OWL-declared properties are excluded (see Overview).
- **Hidden-test leakage defences are best-effort.** Cross-reference annotations that would directly expose hidden labels are withheld from `properties.csv`, but participants with access to upstream cross-reference resources may be able to reconstruct gold targets through external resources. The benchmark's rules prohibit such reconstruction.

## Versioning

This data card describes **v0.4.0** of the data release, used with kit 0.4.0. Each calendar-year
edition of the leaderboard is tied to one data release; the 2027 edition uses v0.4.0. A later release
gets a new version number and its own results.

v0.4.0 samples the primary subsumption queries per task (a source that is equivalent in two tasks gets
a subsumption-mode query in both), gives every query an opaque identifier with rows shuffled per task
and split, ships the train and validation gold under `evaluation/` (candidate files carry only
`QueryID, SrcEntity, TgtCandidates`), and uses the five-column ID-joined submission format.

Earlier versions (v0.1 to v0.3) were development builds; results reported for them are not
comparable with v0.4.0.
