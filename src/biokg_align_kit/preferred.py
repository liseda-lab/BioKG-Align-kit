"""One construction seed per query. Evaluation accepts all direct answers."""

from __future__ import annotations

# Precedence when a query's gold set holds several relations.
PREFERRED_RELATION_PRECEDENCE: tuple[str, ...] = (
    "equivalent",
    "source_subsumed_by_target",
    "source_subsumes_target",
)


def select_preferred_pairs(gold_pairs: set[tuple[str, str]]) -> list[tuple[str, str]]:
    """
    Select the preferred (target, relation) gold pairs from a query's gold
    set using the precedence policy. Returns the first non-empty (with precedence) from:
        [ equivalent, source_subsumed_by_target, source_subsumes_target ]
    as list[tuple[str, str]]; the preferred (target, relation) pairs.
    """
    if not gold_pairs:
        raise ValueError("select_preferred_pairs: gold set is empty; each query must have at least one gold pair.")

    equivalent_pairs = sorted(
        (tgt, rel) for (tgt, rel) in gold_pairs if rel == "equivalent"
    )
    if equivalent_pairs:
        return equivalent_pairs

    ssbt_pairs = sorted(
        (tgt, rel) for (tgt, rel) in gold_pairs
        if rel == "source_subsumed_by_target"
    )
    if ssbt_pairs:
        return ssbt_pairs

    sst_pairs = sorted(
        (tgt, rel) for (tgt, rel) in gold_pairs
        if rel == "source_subsumes_target"
    )
    if sst_pairs:
        return sst_pairs

    raise ValueError("select_preferred_pairs: gold set contains no recognised relation.")


def query_mode(preferred_relation: str) -> str:
    """``QueryMode`` of a query: ``equivalence`` iff its preferred relation is
    ``equivalent``, else ``subsumption``."""
    if preferred_relation not in PREFERRED_RELATION_PRECEDENCE:
        raise ValueError(f"Unknown preferred relation: {preferred_relation!r}")
    return "equivalence" if preferred_relation == "equivalent" else "subsumption"


def reference_pairs(seed: tuple[str, str], answers: set[tuple[str, str]]) -> set[tuple[str, str]]:
    """Equivalence is exact only at the retained target. Subsumption answers
    enumerate all eligible direct neighbours already in this candidate set.
    Auxiliary subsumptions on an equivalence query are partial credit only.
    """
    if seed not in answers:
        raise ValueError("The construction seed must occur in answers")
    if seed[1] == "equivalent":
        return {seed}
    return set(answers)
