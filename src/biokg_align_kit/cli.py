"""
Command-line interface for the BioKG-Align participant kit.

Subcommands:

* ``score`` — score a five-column submission against the public train/valid
  evaluation files of a release. **Lenient by default** (violations become
  warnings with a documented fallback); ``--strict`` applies the platform rules.
* ``verify`` — validate a submission against the public candidate files with the
  platform's strict rules before upload.
* ``run-baseline`` — run a reference baseline (``random`` or ``hybrid_lexical``).
* ``summarize-data`` — print a JSON summary of a data directory.
* ``build-graded-relevance`` — build a graded-relevance TSV from the construction seeds,
  answers, candidate pools and a hierarchy source.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import sys
import warnings
from pathlib import Path

from . import __version__
from .baselines import SUPPORTED_BASELINES, predict
from .data import summarize_data
from .scoring import (
    EvaluationSetError,
    SubmissionError,
    load_query_index,
    load_submission,
    score_submission,
    score_task,
    submission_result,
    task_names,
)
from .validation import validate_submission


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="biokg-align-kit")
    parser.add_argument("--version", action="version", version=f"biokg-align-kit {__version__}")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # ----- score --------------------------------------------------------
    score_parser = subparsers.add_parser(
        "score",
        help="Score a submission against a release's public train/valid evaluation files.",
    )
    score_parser.add_argument("--predictions", required=True, help="Five-column submission TSV.")
    source = score_parser.add_mutually_exclusive_group(required=True)
    source.add_argument(
        "--data-dir",
        help="Release directory (tasks/ and evaluation/). Scores every task with a <split>.cands.tsv unless --tasks is given.",
    )
    source.add_argument(
        "--answers",
        help=(
            "Score a single task against one answers file "
            "(<eval>/<task>/<split>.answers.tsv; its preferred/graded siblings and "
            "<eval>/query_metadata.tsv are used)."
        ),
    )
    score_parser.add_argument(
        "--split", choices=("train", "valid"), help="Split to score (required with --data-dir; ignored with --answers)."
    )
    score_parser.add_argument(
        "--tasks", nargs="+", default=None, help="Restrict scoring to these tasks (with --data-dir; default: every task)."
    )
    score_parser.add_argument(
        "--evaluation-dir",
        default=None,
        help="Organisers: evaluation directory to score against (default <data-dir>/evaluation).",
    )
    score_parser.add_argument("--output", help="Optional JSON output path.")
    score_parser.add_argument(
        "--strict",
        action="store_true",
        help="Apply the platform rules: every format violation is fatal (default: lenient, with warnings).",
    )
    score_parser.add_argument(
        "--graph-dir",
        default=None,
        help="Released graph directory; adds the OWL 2 RL conflict diagnostic (needs Soufflé; with --data-dir only).",
    )
    score_parser.add_argument("--souffle-bin", default="souffle", help="Soufflé executable or path (default: souffle).")
    score_parser.add_argument(
        "--conflict-report", default=None, help="Write the decoded conflict report to this JSON path (with --graph-dir)."
    )

    # ----- verify ------------------------------------------------------
    verify_parser = subparsers.add_parser(
        "verify",
        help="Validate a submission against the public candidate files (platform rules).",
    )
    verify_parser.add_argument("--predictions", required=True, help="Five-column submission TSV.")
    verify_parser.add_argument("--data-dir", required=True, help="Release directory containing tasks/.")
    verify_parser.add_argument(
        "--split", default="test", choices=("train", "valid", "test"), help="Split the submission answers (default: test)."
    )
    verify_parser.add_argument(
        "--tasks",
        nargs="+",
        default=None,
        help="Check these tasks only (default: every task, which is what a leaderboard submission must cover).",
    )

    # ----- run-baseline ------------------------------------------------
    baseline_parser = subparsers.add_parser("run-baseline", help="Run a reference baseline (random / hybrid_lexical).")
    baseline_parser.add_argument("--data-dir", required=True, help="Release directory (tasks/ and graph/).")
    baseline_parser.add_argument("--task", required=True, help="Task to predict, e.g. NCIT-DOID (one task per run).")
    baseline_parser.add_argument("--split", required=True, choices=["train", "valid", "test"], help="Split to predict.")
    baseline_parser.add_argument(
        "--baseline", required=True, choices=list(SUPPORTED_BASELINES), help="Baseline name. Choices: random, hybrid_lexical."
    )
    baseline_parser.add_argument("--output", required=True, help="Output path for the five-column prediction TSV.")
    baseline_parser.add_argument("--seed", type=int, default=17, help="Seed of the random baseline (default: 17).")

    # ----- summarize-data ----------------------------------------------
    summary_parser = subparsers.add_parser("summarize-data", help="Print a JSON summary of a data directory.")
    summary_parser.add_argument("--data-dir", required=True, help="Release directory to summarise.")

    # ----- build-graded-relevance --------------------------------------
    graded_parser = subparsers.add_parser(
        "build-graded-relevance",
        help="Build a graded-relevance TSV for Hierarchy-Aware Typed nDCG@10 from seeds + answers + candidates + hierarchy.",
    )
    graded_parser.add_argument("--answers", help="Paired answers table. Defaults to the sibling <split>.answers.tsv.")
    graded_parser.add_argument("--preferred", required=True, help="Path to <split>.preferred.tsv (QueryID, SrcEntity, TgtEntity, Relation).")
    graded_parser.add_argument("--candidates", required=True, help="Path to the cands or answers TSV providing each query's pool.")
    hierarchy_source = graded_parser.add_mutually_exclusive_group(required=True)
    hierarchy_source.add_argument("--triples", default=None, help="graph/triples.csv (use normalized subclass edges).")
    hierarchy_source.add_argument("--hierarchy", default=None, help="Hierarchy TSV with child_id, parent_id.")
    graded_parser.add_argument("--output", required=True, help="Output path for the graded-relevance TSV.")
    graded_parser.add_argument("--max-distance", type=int, default=3, help="Maximum hierarchy distance for partial credit (default: 3).")
    graded_parser.add_argument(
        "--equivalence-partial-gain",
        type=float,
        default=0.6,
        help="Gain of the same-entity subsumption directions for an equivalence query, scaled by 1/(d+1) along the hierarchy (default: 0.6; must be in (0, 1]).",
    )
    return parser


def _count(number: int, singular: str, plural: str) -> str:
    return f"{number} {singular if number == 1 else plural}"


def _release_tasks(data_dir: Path, filename: str, requested: list[str] | None, gold: bool = False) -> list[str]:
    """The tasks a command covers: the ones asked for, else every task the release
    declares in its manifest (so that a partial download is noticed), else the task
    directories that hold the split's candidate file. The candidate files, and with
    ``gold`` the evaluation files of the split, are compared with the checksums the
    manifest lists."""
    tasks_root = data_dir / "tasks"
    manifest_path = data_dir / "release_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.is_file() else {}
    if not manifest:
        print(f"NOTE: {manifest_path} not found; the data directory cannot be checked for completeness.", file=sys.stderr)
    tasks = list(requested or manifest.get("tasks") or task_names(tasks_root, filename))
    if not tasks:
        raise ValueError(f"no task under {tasks_root} has {filename}")
    missing = [task for task in tasks if not (tasks_root / task / filename).is_file()]
    if missing:
        raise ValueError(f"{filename} is missing under {tasks_root} for {missing}; the release has the tasks {tasks}")
    # a release lists the checksum of every file: a truncated or edited candidate file must not pass
    split = filename.split(".")[0]
    listed = [f"tasks/{task}/{filename}" for task in tasks]
    if gold:
        listed += _gold_files(tasks, split)
    _check_listed(data_dir, manifest, listed)
    return tasks


def _gold_files(tasks: list[str], split: str) -> list[str]:
    files = [f"evaluation/{task}/{split}.{kind}.tsv" for task in tasks for kind in ("answers", "preferred", "graded")]
    return [*files, "evaluation/query_metadata.tsv"]


def _check_listed(data_dir: Path, manifest: dict, relatives: list[str]) -> None:
    """Compare files of a release with the checksums its manifest lists for them."""
    construction = manifest.get("construction", {})
    if construction and construction.get("evaluation_rule") != "direct-mappings-v1" and any(
        path.endswith(".answers.tsv") for path in relatives
    ):
        raise ValueError("These labels predate direct-mapping evaluation. See the Data page for the matching v0.4.0 revision.")
    checksums = manifest.get("public_checksums") or {}
    for relative in relatives:
        expected = checksums.get(relative)
        if expected and (data_dir / relative).is_file() and _sha256(data_dir / relative) != expected:
            raise ValueError(
                f"{data_dir / relative} does not match the checksum in release_manifest.json: "
                "the download is incomplete or the file was changed"
            )


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _print_metrics(result: dict) -> None:
    for task, metrics in result.items():
        if not isinstance(metrics, dict):
            continue
        for key, value in sorted(metrics.items()):
            print(f"{task}\t{key}\t{value:.6f}")


def _run_score(args: argparse.Namespace) -> None:
    strict = bool(args.strict)
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        try:
            if args.answers:
                answers = Path(args.answers)
                task = answers.parent.name
                split = answers.name.removesuffix(".answers.tsv")
                if split not in {"train", "valid"}:
                    raise SystemExit(f"--answers must be a train or valid answers file, got {answers.name}")
                # inside a release (<release>/evaluation/<task>/<split>.answers.tsv) the gold is checked
                # against the release manifest; a stand-alone answers file has none to check against
                release = answers.resolve().parents[2]
                if (release / "release_manifest.json").is_file():
                    listed = json.loads((release / "release_manifest.json").read_text(encoding="utf-8"))
                    _check_listed(release, listed, _gold_files([task], split))
                index = load_query_index([answers])
                loaded = load_submission(args.predictions, index, strict=strict)
                per_task = {task: score_task(loaded, answers.parent.parent, task, split, strict=strict)}
                result: dict = submission_result(per_task, loaded)
            else:
                if not args.split:
                    raise SystemExit("--split is required with --data-dir")
                data_dir = Path(args.data_dir)
                # with --evaluation-dir the gold comes from elsewhere and is not the release's to check
                tasks = _release_tasks(data_dir, f"{args.split}.cands.tsv", args.tasks, gold=args.evaluation_dir is None)
                result = score_submission(
                    args.predictions, args.data_dir, args.evaluation_dir, args.split, tasks=tasks, strict=strict
                )
                if args.graph_dir:
                    from .conflict import score_datalog_conflicts

                    index = load_query_index([data_dir / "tasks" / task / f"{args.split}.cands.tsv" for task in tasks])
                    loaded = load_submission(args.predictions, index, strict=strict)
                    result["datalog_conflicts"] = score_datalog_conflicts(
                        loaded.predictions_by_query,
                        args.graph_dir,
                        souffle_bin=args.souffle_bin,
                        report_path=args.conflict_report,
                    )
        except (SubmissionError, EvaluationSetError) as exc:
            print(f"ERROR: {exc}", file=sys.stderr)
            raise SystemExit(1) from None
    user_warnings = [warning for warning in caught if issubclass(warning.category, UserWarning)]
    for warning in user_warnings:
        print(f"WARNING: {warning.message}", file=sys.stderr)
    if user_warnings:
        print(
            "NOTE: lenient scoring applied fallbacks; these numbers are NOT leaderboard-comparable. "
            "Use --strict (or `verify`) to see the platform's verdict.",
            file=sys.stderr,
        )
    if args.output:
        Path(args.output).parent.mkdir(parents=True, exist_ok=True)
        Path(args.output).write_text(json.dumps(result, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    _print_metrics(result)


def _run_verify(args: argparse.Namespace) -> None:
    tasks_root = Path(args.data_dir) / "tasks"
    filename = f"{args.split}.cands.tsv"
    tasks = _release_tasks(Path(args.data_dir), filename, args.tasks)
    result = validate_submission(args.predictions, [tasks_root / task / filename for task in tasks])
    if result.errors:
        for error in result.errors:
            print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
    print(f"Submission validation passed ({_count(len(tasks), 'task', 'tasks')}, split {args.split})")


def main(argv: list[str] | None = None) -> None:
    parser = _build_parser()
    args = parser.parse_args(argv)
    try:
        _dispatch(args)
    except (ValueError, OSError, csv.Error) as exc:  # bad paths and bad inputs: a message, not a traceback
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1) from None


def _dispatch(args: argparse.Namespace) -> None:
    if args.command == "score":
        _run_score(args)
    elif args.command == "verify":
        _run_verify(args)
    elif args.command == "run-baseline":
        output = predict(args.data_dir, args.task, args.split, args.baseline, args.output, args.seed)
        print(f"Wrote predictions to {output}")
    elif args.command == "summarize-data":
        if not Path(args.data_dir).is_dir():
            raise ValueError(f"{args.data_dir} is not a directory")
        print(json.dumps(summarize_data(args.data_dir), indent=2, sort_keys=True))
    elif args.command == "build-graded-relevance":
        _run_build_graded_relevance(args)


def _run_build_graded_relevance(args: argparse.Namespace) -> None:
    """Build per-query graded relevance from seeds + answers + candidates +
    hierarchy, and write the TSV."""
    from .hierarchy import HierarchyIndex, load_hierarchy_from_triples, write_graded_relevance
    from .io import parse_list, read_tsv
    from .scoring import load_preferred_pairs, load_answers
    from .preferred import reference_pairs
    from .hierarchy import reference_gains

    if not 0.0 < args.equivalence_partial_gain <= 1.0:
        raise ValueError(f"--equivalence-partial-gain must be in (0, 1], got {args.equivalence_partial_gain}")
    if args.max_distance < 0:
        raise ValueError(f"--max-distance must not be negative, got {args.max_distance}")
    hierarchy = load_hierarchy_from_triples(args.triples) if args.triples is not None else HierarchyIndex(read_tsv(args.hierarchy))

    preferred = load_preferred_pairs(args.preferred)
    seed_path = Path(args.preferred)
    stem = seed_path.name.removesuffix(".tsv").removesuffix(".preferred")
    answer_path = Path(args.answers) if args.answers else seed_path.with_name(stem + ".answers.tsv")
    if args.answers or (answer_path != Path(args.preferred) and answer_path.is_file()):
        answers = load_answers(answer_path)
        if set(answers) != set(preferred):
            raise ValueError("Answers and seeds must cover the same queries")
    elif any(h != "equivalent" for t,h in preferred.values()):
        raise ValueError("Subsumption grading requires --answers or a sibling .answers.tsv")
    else:
        answers = {q:{p} for q,p in preferred.items()}
    pools: dict[str, set[str]] = {}
    sources: dict[str, str] = {}
    for row in read_tsv(args.candidates):
        pools[row["QueryID"]] = set(parse_list(row.get("TgtCandidates", "[]")))
        sources[row["QueryID"]] = row["SrcEntity"]

    per_query_gains: dict[str, dict[tuple[str, str], float]] = {}
    skipped_no_candidates = 0
    for query_id, (target, relation) in preferred.items():
        if query_id not in pools:
            skipped_no_candidates += 1
            continue
        gains = reference_gains(
            reference_pairs((target,relation), answers[query_id]),
            candidate_set=pools[query_id],
            hierarchy=hierarchy,
            max_distance=args.max_distance,
            equivalence_partial_gain=args.equivalence_partial_gain,
        )
        if gains:
            per_query_gains[query_id] = gains
    # gains are written with six decimals, and the scorer rejects a gain of 0.000000
    if any(round(gain, 6) <= 0.0 for gains in per_query_gains.values() for gain in gains.values()):
        raise ValueError(
            f"--equivalence-partial-gain {args.equivalence_partial_gain} is too small for these data: "
            "a gain would be written as 0.000000"
        )
    skipped_no_preferred = sum(1 for query_id in pools if query_id not in preferred)
    write_graded_relevance(args.output, per_query_gains, sources)
    print(f"Wrote graded relevance for {_count(len(per_query_gains), 'query', 'queries')} to {args.output}")
    if skipped_no_preferred:
        print(f"  skipped {_count(skipped_no_preferred, 'candidate query', 'candidate queries')} with no preferred-pair entry")
    if skipped_no_candidates:
        print(f"  skipped {_count(skipped_no_candidates, 'preferred-pair entry', 'preferred-pair entries')} not found in the candidates file")
