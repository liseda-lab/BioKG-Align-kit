# BioKG-Align Kit

This is the public starting kit for BioKG-Align, a benchmark for biomedical ontology alignment framed as typed link prediction over a unified knowledge graph. It is the part participants use: the scorer, the submission validator, two simple baselines, example data and the documentation. It does not generate the dataset and it does not contain the hidden test labels.

Given one source class and 50 candidates from a target ontology, a system scores each candidate for equivalence and both directions of subsumption. Reciprocal rank and Hits@K use the rank of the highest-ranked reference mapping. Both the target class and the relation must match. An equivalence query has one reference equivalence. A subsumption query can have several equally direct reference mappings. Hierarchy-aware nDCG@10 also gives partial credit for more distant mappings in the appropriate direction.

Website: <https://biokg-align.lasige.di.ciencias.ulisboa.pt>

## What's in the kit

- the scorer of the benchmark (the leaderboard runs the same code): Typed MRR (primary),
  Hierarchy-Aware Typed nDCG@10 (secondary) and a diagnostic family
- `verify`: the leaderboard's strict submission rules, locally
- the simple `random` and `hybrid_lexical` baselines
- three example fixtures in the release layout:
  - `mini` — compact, human-readable (4 candidates per query)
  - `canonical` — 50 candidates per query, production shape
  - `mini_paired` — two sources, each with an equivalence-mode and a subsumption-mode query (different pools)
- a Datalog reader plus optional Soufflé-backed OWL 2 RL conflict scoring for the released graph programs
- a `build-graded-relevance` helper for the Hierarchy-Aware gain table
- specifications under [documentation/](documentation/README.md)

## Dataset access

The kit and its examples are public. The dataset contains SNOMED CT content, so access requires a SNOMED CT licence. Follow the [access instructions](https://biokg-align.lasige.di.ciencias.ulisboa.pt/data/#get) to request access to the private Hugging Face repository.

Once authorised, use the Hugging Face CLI to download the [BioKG-Align v0.4.0 revision used for the benchmark](https://huggingface.co/datasets/OAEI-ML/biokg-align/tree/data-7d48cf20cbd0d62c).

```bash
hf auth login
hf download OAEI-ML/biokg-align --repo-type dataset --revision data-7d48cf20cbd0d62c --local-dir BioKG-Align-v0.4.0
```

The release digest in `README.md` should be `7d48cf20cbd0d62c`. This revision includes all eligible direct reference mappings for training and validation. The original `v0.4.0` tag preserves the earlier labels for reproducibility.

## Install

```bash
python3 -m pip install -e .
biokg-align-kit --help
```

The kit has no runtime dependencies beyond the Python standard library (Python ≥ 3.10). To run it without installing, replace `biokg-align-kit` with `PYTHONPATH=src python3 -m biokg_align_kit` from the root of this repository.

## Quickstart

Generate the `hybrid_lexical` baseline on the bundled `mini` fixture, validate it with the leaderboard's rules, then score it:

```bash
biokg-align-kit run-baseline \
  --data-dir examples/mini --task NCIT-DOID --split valid \
  --baseline hybrid_lexical --output /tmp/mini.tsv

biokg-align-kit verify \
  --predictions /tmp/mini.tsv --data-dir examples/mini --split valid

biokg-align-kit score \
  --predictions /tmp/mini.tsv --data-dir examples/mini --split valid
```

The same three commands work with `--data-dir examples/canonical` (50 candidates per query). `biokg-align-kit summarize-data --data-dir <dir>` prints a quick inventory of any data directory.

On the released data a submission covers all three tasks in one file, so run the baseline once per task and join the outputs under a single header:

```bash
DATA=/path/to/BioKG-Align-v0.4.0
for task in NCIT-DOID SNOMED-FMA SNOMED-NCIT; do
  biokg-align-kit run-baseline --data-dir "$DATA" --task "$task" --split valid \
    --baseline hybrid_lexical --output "/tmp/$task.valid.tsv"
done
{ head -n 1 /tmp/NCIT-DOID.valid.tsv
  for task in NCIT-DOID SNOMED-FMA SNOMED-NCIT; do tail -n +2 "/tmp/$task.valid.tsv"; done
} > /tmp/valid.tsv

biokg-align-kit verify --predictions /tmp/valid.tsv --data-dir "$DATA" --split valid
biokg-align-kit score  --predictions /tmp/valid.tsv --data-dir "$DATA" --split valid --strict
```

## Submission format

A submission is a single tab-separated file, with a header, covering every task. It has exactly five columns and is joined to the queries by `QueryID` (row order does not matter):

```text
QueryID    SrcEntity    TgtEntity    Relation    Score
```

- `QueryID` — the query's opaque identifier from `tasks/<task>/<split>.cands.tsv` (`<task>-<8 hex>`).
- `SrcEntity` — the query's source entity, from the same row.
- `TgtEntity` — one of that query's candidate targets.
- `Relation` — one of `equivalent`, `source_subsumed_by_target`, `source_subsumes_target`.
- `Score` — a finite float; higher ranks earlier.

Every query needs exactly one row per (candidate, relation) pair. In the release that is 150 rows per query (50 candidates × 3 relations); the `mini` fixtures have 4 candidates per query, so 12 rows.

`verify` applies the leaderboard's rules, and under them each of the following rejects the whole file: an unknown or missing query; a missing, extra or duplicate pair; a target outside the query's pool; a relation other than the three above; a score that is not a finite number; a `SrcEntity` that does not match the query. See [submission_format.md](documentation/submission_format.md) and [submission_scoring.md](documentation/submission_scoring.md).

### Strict and lenient local scoring

`score` works on the train and validation splits, whose gold is public. It runs the same checks as `verify` but is **lenient by default**: a violation is reported as a warning and scoring continues with a documented fallback (an invalid row is dropped, the highest score of a duplicated pair is kept, a missing pair of a query that has other rows is ranked last, and a query with no valid row is skipped). Two things are errors even then: a wrong header, and a file in which no query has a valid row. Numbers produced with warnings are not comparable with the leaderboard.

`score --strict` behaves as the leaderboard does: any violation rejects the file and the command exits with an error, exactly like `verify`.

Local scores come from the same code the leaderboard runs. A difference between your local number and the leaderboard is therefore due to the split: the gold of the train and validation queries is public and scored locally, whereas the gold of the test queries is held by the organisers and scored on the leaderboard. The test candidate files themselves are public, so a real submission can be checked before it is uploaded:

```bash
biokg-align-kit verify --predictions submission.tsv --data-dir "$DATA" --split test
```

### Evaluation files

For the train and validation splits the release ships the gold under `evaluation/<task>/`: `<split>.answers.tsv` (gold and pool), `<split>.preferred.tsv` (the mapping used to construct the candidate set) and `<split>.graded.tsv` (graded gains, which drive H-nDCG@10), together with `evaluation/query_metadata.tsv` (task, split, source and `QueryMode` per query). The test versions stay with the organisers. For equivalence, match the retained equivalent class. For subsumption, any eligible direct parent or child in the answers file counts with its corresponding relation. MRR uses the rank of the highest-ranked reference mapping. Every reference mapping receives full gain for H-nDCG@10. Reconstruct the grades as follows.

```bash
biokg-align-kit build-graded-relevance \
  --preferred  "$DATA/evaluation/NCIT-DOID/valid.preferred.tsv" \
  --candidates "$DATA/tasks/NCIT-DOID/valid.cands.tsv" \
  --triples    "$DATA/graph/triples.csv" \
  --output     /tmp/NCIT-DOID.valid.graded.tsv
```

## Submitting to the leaderboard

The leaderboard is open all year. Results are grouped into editions, one per calendar year on a fixed data release, and each team may make at most three scored test submissions per edition. A file that the platform rejects for a format violation is not scored and does not use up one of the three, so run the `verify` command above first, then upload the file on its own in a zip archive ([submission_format.md](documentation/submission_format.md#packaging-for-the-leaderboard)). The website's [Participate](https://biokg-align.lasige.di.ciencias.ulisboa.pt/participate/#rules) page has the rules and the submission link, and [Baselines](https://biokg-align.lasige.di.ciencias.ulisboa.pt/baselines/) has the organisers' reference results.

## Documentation

[documentation/](documentation/README.md) holds the specifications: the submission format and scoring rules, the metric definitions, the graded-relevance construction, the pool model, the data card and worked workflows. The same pages are rendered on the [website](https://biokg-align.lasige.di.ciencias.ulisboa.pt/documentation/).

## Citing, licence and contact

- **Citing.** The reference to cite is given on the website's [Data](https://biokg-align.lasige.di.ciencias.ulisboa.pt/data/#cite) page.
- **Licence.** The code and documentation in this repository are released under the Apache License 2.0 (see [LICENSE](LICENSE)). The dataset is derived from five ontologies with their own licences; they are listed in the [data card](documentation/data_card.md#sources-and-licences) and on the Data page.
- **Contact.** See the website's [Organisers](https://biokg-align.lasige.di.ciencias.ulisboa.pt/organisers/) page.

## Website

The website's source is the Astro project in [`site/`](site/README.md); `docs/` holds its published build and is not edited by hand.
