"""Regression cases for direct mappings and transitive alternatives."""

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from biokg_align_kit.evaluation import validate_evaluation_set
from biokg_align_kit.hierarchy import (
    HierarchyIndex,
    load_hierarchy_from_triples,
    reference_gains,
)
from biokg_align_kit.preferred import reference_pairs
from biokg_align_kit.scoring import DEFAULT_RELATIONS, Query, score_prediction_rows

EQ, UP, DOWN = DEFAULT_RELATIONS
SEED = ("P", UP)
REFS = {SEED, ("R", UP), ("D", DOWN)}
POOL = {"P", "R", "A", "D", "C", "T"}
HIERARCHY = HierarchyIndex(
    [
        {"child_id": c, "parent_id": p}
        for c, p in (("T", "P"), ("T", "R"), ("P", "A"), ("R", "A"), ("D", "T"), ("C", "D"))
    ]
)


def score(order, answers=REFS, seed=SEED):
    rows = [dict(TgtEntity=t, Relation=r, Score=-i) for i, (t, r) in enumerate(order)]
    gains = reference_gains(reference_pairs(seed, answers), POOL, HIERARCHY)
    return score_prediction_rows({"q": rows}, {"q": answers}, {"q": seed}, {"q": gains})


class DirectReferencesTest(unittest.TestCase):
    def test_best_direct_and_ideal(self):
        order = [("D", DOWN), ("R", UP), SEED, ("C", DOWN), ("A", UP)]
        result = score(order)
        self.assertEqual(result["preferred_typed_mrr"], 1)
        self.assertEqual(result["preferred_typed_hits_at_1"], 1)
        self.assertEqual(result["hierarchy_aware_typed_ndcg_at_10"], 1)
        self.assertEqual(result, score(order, seed=order[0]))
        self.assertLess(score([SEED])["hierarchy_aware_typed_ndcg_at_10"], 1)

    def test_rank_requires_the_corresponding_relation(self):
        m = score([("D", UP), ("A", UP), ("R", UP), SEED])
        self.assertEqual(m["preferred_typed_mrr"], 1 / 3)
        self.assertEqual(m["preferred_typed_hits_at_1"], 0)
        self.assertEqual(m["preferred_entity_relation_queries"], 1)
        self.assertEqual(m["preferred_entity_relation_accuracy"], 0)
        self.assertEqual(score([("D", DOWN), SEED])["preferred_entity_relation_accuracy"], 1)

    def test_maximum_not_sum_and_no_reversed_gain(self):
        g = reference_gains(REFS, POOL, HIERARCHY)
        self.assertEqual(g, {**dict.fromkeys(REFS, 1), ("A", UP): 0.5, ("C", DOWN): 0.5})
        g = reference_gains({SEED, ("A", UP)}, POOL, HIERARCHY)
        self.assertEqual(g["A", UP], 1)

    def test_equivalence_is_unique_even_with_auxiliary_subsumption(self):
        a = ("T", EQ)
        m = score([SEED, a], {a, SEED}, a)
        self.assertEqual(m["preferred_typed_mrr"], 0.5)
        self.assertEqual(m["preferred_typed_hits_at_1"], 0)
        self.assertEqual(m["diagnostic_mrr"], 1)
        self.assertEqual(reference_gains({a}, POOL, HIERARCHY)[SEED], 0.3)
        self.assertEqual(reference_gains({a}, POOL, HIERARCHY, 3, 1)["T", UP], 1)
        with self.assertRaises(ValueError):
            reference_gains({a, SEED}, POOL, HIERARCHY)
        with self.assertRaises(ValueError):
            reference_pairs(SEED, {a})

    def test_incomplete_full_gain_table_is_invalid(self):
        query = Query("q", "X-Y", "S", frozenset(POOL))
        meta = {"Task": "X-Y", "SrcEntity": "S", "QueryMode": "subsumption"}

        def errors(gains):
            return validate_evaluation_set({"q": query}, {"q": REFS}, {"q": SEED}, {"q": gains}, {"q": meta})

        self.assertFalse(errors(reference_gains(REFS, POOL, HIERARCHY)))
        self.assertIn("direct_gain_mismatch", str(errors({SEED: 1})))

    def test_release_contract(self):
        from biokg_align_kit.cli import _check_listed

        old = {"construction": {"reference_construction_version": "references-v2-per-task"}}
        with self.assertRaisesRegex(ValueError, "direct-mapping evaluation"):
            _check_listed(Path("."), old, ["evaluation/X-Y/train.answers.tsv"])
        _check_listed(Path("."), old, ["tasks/X-Y/test.cands.tsv"])

    def test_provenance(self):
        with TemporaryDirectory() as tmp:
            p = Path(tmp) / "triples.csv"
            p.write_text(
                "head_id,relation,tail_id,projection_method\n"
                "T,subclass_of,P,projection|normalized_hierarchy\n"
                "T,subclass_of,X,projection\n"
            )
            self.assertEqual(load_hierarchy_from_triples(p).parents["T"], {"P"})
