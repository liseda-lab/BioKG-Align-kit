# Metric families

The benchmark reports mean reciprocal rank (MRR), Hits@K and hierarchy-aware normalised discounted cumulative gain (H-nDCG@10). Each query contributes once to a task mean, regardless of the number of reference mappings. The macro score is the unweighted mean over ontology pairs.

## Reference mappings and rank

Let $A_q$ be the set of accepted (target class, relation) pairs for query $q$. An equivalence query has a single reference equivalence. Auxiliary subsumptions in its answers file have no effect on MRR or Hits@K. A subsumption query accepts every eligible direct parent or child of the equivalent target in its candidate set, with the corresponding relation. The [pool model](pool_model.md) specifies how these classes are selected.

Rank predictions by decreasing score, then by target identifier and finally by relation in the order $\equiv,\sqsubseteq,\sqsupseteq$. Let $k_q$ denote the rank of the highest-ranked reference mapping.

$$
 k_q = \min_{a\in A_q}\mathrm{rank}_q(a),\qquad
 \mathrm{MRR}(Q)=\frac{1}{|Q|}\sum_{q\in Q}\frac{1}{k_q}.
$$

Hits@K is the fraction of queries with $k_q\le K$. The output keys are `preferred_typed_mrr`, `preferred_typed_hits_at_1`, `preferred_typed_hits_at_5`, `preferred_typed_hits_at_10`, `median_preferred_typed_rank` and `preferred_typed_queries`. The word “preferred” in these keys refers to the full reference set. The `preferred.tsv` file records one construction seed.

### Relation prediction

When the top-ranked target belongs to the reference set, compare the predicted relation with the accepted relation for that target. The kit reports `preferred_entity_relation_accuracy`, `preferred_entity_relation_macro_f1` and `preferred_entity_relation_queries`. The last key counts the queries that contribute. Macro-F1 uses the confusion counts for each task.

## Hierarchy-Aware Typed nDCG@10

Each reference mapping receives gain 1. Other predictions can receive partial credit for their position in the class hierarchy. When several paths apply, the scorer takes the largest gain for a prediction and counts it once. See [graded relevance](graded_relevance.md).

$$
 \mathrm{DCG@10}(q)=\sum_{j=1}^{10}\frac{g_q(m_j)}{\log_2(j+1)}.
$$

Divide by the DCG of the ten largest available gains in descending order, padding with zeros if necessary. This ideal ranking includes every full-gain mapping up to the cutoff. The kit reports `hierarchy_aware_typed_ndcg_at_10` and `hierarchy_aware_typed_ndcg_at_10_queries`.

## Diagnostic family

The `diagnostic_` keys use all annotated pairs in the answers file as binary positives. These include auxiliary subsumptions on equivalence queries. The diagnostic outputs include MRR, Hits@1/5/10, mean average precision, relation-aware nDCG@10 and top-1 relation macro-F1. They do not determine leaderboard rank.

## Worked numbers

For a single equivalence query with candidates `{T1, T2, T3, T4}`, gold `(T2, eq)`, and a ranking that puts `(T2, eq)` at position 1:

- `preferred_typed_mrr = 1/1 = 1.0`
- `preferred_typed_hits_at_1 = 1`

If the ranking instead puts `(T2, eq)` at position 3:

- `preferred_typed_mrr = 1/3 ≈ 0.333`
- `preferred_typed_hits_at_1 = 0`, `preferred_typed_hits_at_5 = 1`

Under H-nDCG, suppose `T1` is the direct parent of `T2` (distance 1 ancestor under `eq`-preferred). The gain table has:

```text
(T2, eq)   → 1.0
(T2, ssbt) → 0.6
(T2, sst)  → 0.6
(T1, ssbt) → 0.6 / (1 + 1) = 0.3
```

If the ranking is `(T2, eq) > (T1, ssbt) > ... > (T2, ssbt) > (T2, sst)`:

```text
DCG@10  = 1.0/log2(2) + 0.3/log2(3) + ... = 1.0 + 0.189 + (later gains)
IDCG@10 = same gains sorted descending = 1.0 + 0.6/log2(3) + 0.6/log2(4) + 0.3/log2(5) + ...
nDCG@10 = DCG@10 / IDCG@10
```

The bundled `examples/mini_paired/` fixture's `evaluation/NCIT-DOID/valid.graded.tsv` is a byte-level worked example — open it up and step through the gains by hand for each query.

## Count metrics and the macro

`biokg_align_kit.scoring.is_count_metric(key)` is the shared registry: a key is a **count**
iff it is exactly `queries` or ends in `_queries`, `_count`, `_scored`, `_expected` or
`_warnings`; every other key is a **rate**. `macro_average_tasks` averages rates over the tasks
with at least one scored query and sums counts over every requested task, emitting
`<key>_sum`, `<key>_mean` and the bare key (= the sum), plus `tasks` and `tasks_scored`.

Lenient local scoring adds the counts `queries_expected`, `queries_scored` and
`submission_warnings` to each task (see [submission_scoring.md](submission_scoring.md)).

## Organiser-only diagnostics

Organiser reports additionally carry `entity_only_{mrr,hits_at_1,hits_at_5,hits_at_10}`,
`relation_{accuracy,macro_f1}_on_gold_entity_ungated` (best relation on the highest-ranked accepted target for each query) and
`hierarchy_aware_typed_ndcg_at_10__{equivalence_only,subsumption_only}` (split by the private
query mode). They are never part of the leaderboard.

## Baseline tables: repeat runs

The organiser baseline tables (`baseline_results.json`, `baseline_results_macro.json`,
`baseline_results.md`) report **run 0** as the canonical number of every system and, for the
stochastic systems (`random`, the four KGE models, the trained text ranker, the cross-encoder
and the two support-augmented rankers), a `repeats` block with every run's flat metrics, their
mean and their **sample** standard deviation (`ddof = 1`) over runs with seeds
`benchmarks.seed + i`. The macro of each run is computed first and mean/std are taken across
the per-run macros. Hyperparameters are selected once on run 0 and frozen, so the spread
measures initialisation, batching and epoch-selection randomness only. Deterministic systems
(`exact_lexical`, `hybrid_lexical`, `word_embedding_based`, `logmap`) run once.

## Local-vs-leaderboard reminder

The kit's `score` reads `evaluation/<task>/<split>.answers.tsv` and its siblings
`<split>.preferred.tsv` and `<split>.graded.tsv` (all three are required and validated) and
`evaluation/query_metadata.tsv`. Your local `preferred_typed_mrr` and
`hierarchy_aware_typed_ndcg_at_10` are computed by exactly the same code the leaderboard runs; a
difference from the leaderboard comes from the split (train/valid locally, private test gold on
the leaderboard) or from lenient-mode fallbacks (local only, always announced) — never from the
metric implementation.
