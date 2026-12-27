#!/usr/bin/env python3
"""Zero-dependency schema validator for Daily Brief JSON & JSONL data files."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
VALID_DEPTHS = {"quick_scan", "balanced", "deep_dive"}
VALID_TONES = {"adhd_friendly", "analytical", "casual"}


class ValidationErrorList:
    def __init__(self) -> None:
        self.errors: list[str] = []

    def add(self, path: Path, msg: str) -> None:
        rel = path.relative_to(ROOT)
        self.errors.append(f"{rel}: {msg}")


def load_json(path: Path, errs: ValidationErrorList):
    if not path.exists():
        errs.add(path, "file does not exist")
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        errs.add(path, f"invalid JSON: {exc}")
        return None


def load_jsonl(path: Path, errs: ValidationErrorList) -> list[tuple[int, dict]]:
    if not path.exists():
        errs.add(path, "file does not exist")
        return []
    records: list[tuple[int, dict]] = []
    text = path.read_text(encoding="utf-8")
    for lineno, raw in enumerate(text.splitlines(), start=1):
        line = raw.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as exc:
            errs.add(path, f"line {lineno}: invalid JSON: {exc}")
            continue
        if not isinstance(obj, dict):
            errs.add(path, f"line {lineno}: expected JSON object")
            continue
        records.append((lineno, obj))
    return records


def validate_profile(errs: ValidationErrorList) -> None:
    path = ROOT / "config" / "profile.json"
    data = load_json(path, errs)
    if not isinstance(data, dict):
        if data is not None:
            errs.add(path, "root must be an object")
        return

    if not isinstance(data.get("topics"), list):
        errs.add(path, "'topics' must be a list")
    else:
        for i, topic in enumerate(data["topics"]):
            if not isinstance(topic, dict):
                errs.add(path, f"topics[{i}] must be an object")
                continue
            if not isinstance(topic.get("name"), str) or not topic["name"].strip():
                errs.add(path, f"topics[{i}].name must be a non-empty string")
            weight = topic.get("weight")
            if not isinstance(weight, int) or not (1 <= weight <= 5):
                errs.add(path, f"topics[{i}].weight must be an integer 1..5")

    for list_field in ("muted_keywords", "preferred_sources", "blocked_sources"):
        val = data.get(list_field)
        if not isinstance(val, list) or not all(isinstance(x, str) for x in val):
            errs.add(path, f"'{list_field}' must be a list of strings")

    prefs = data.get("preferences")
    if not isinstance(prefs, dict):
        errs.add(path, "'preferences' must be an object")
    else:
        max_stories = prefs.get("max_stories")
        if not isinstance(max_stories, int) or not (1 <= max_stories <= 25):
            errs.add(path, "preferences.max_stories must be an integer 1..25")
        if prefs.get("depth") not in VALID_DEPTHS:
            errs.add(path, f"preferences.depth must be one of {sorted(VALID_DEPTHS)}")
        if prefs.get("tone") not in VALID_TONES:
            errs.add(path, f"preferences.tone must be one of {sorted(VALID_TONES)}")
        if not isinstance(prefs.get("language"), str) or not prefs["language"].strip():
            errs.add(path, "preferences.language must be a non-empty string")


def validate_issue(path: Path, errs: ValidationErrorList) -> dict | None:
    data = load_json(path, errs)
    if not isinstance(data, dict):
        if data is not None:
            errs.add(path, "root must be an object")
        return None

    date_str = data.get("date")
    if not isinstance(date_str, str) or not DATE_RE.match(date_str):
        errs.add(path, "'date' must match YYYY-MM-DD")
    elif path.stem != date_str:
        errs.add(path, f"filename stem '{path.stem}' does not match date '{date_str}'")

    if not isinstance(data.get("title"), str) or not data["title"].strip():
        errs.add(path, "'title' must be a non-empty string")

    stories = data.get("stories")
    if not isinstance(stories, list):
        errs.add(path, "'stories' must be a list")
        return data

    seen_ids: set[str] = set()
    for i, s in enumerate(stories):
        if not isinstance(s, dict):
            errs.add(path, f"stories[{i}] must be an object")
            continue
        sid = s.get("id")
        if not isinstance(sid, str) or not sid.strip():
            errs.add(path, f"stories[{i}].id must be a non-empty string")
        elif sid in seen_ids:
            errs.add(path, f"duplicate story id '{sid}'")
        else:
            seen_ids.add(sid)

        for req in ("topic", "title", "url", "source", "why_you_care"):
            if not isinstance(s.get(req), str) or not s[req].strip():
                errs.add(path, f"stories[{i}].{req} must be a non-empty string")

        url = s.get("url", "")
        if isinstance(url, str) and not (url.startswith("http://") or url.startswith("https://")):
            errs.add(path, f"stories[{i}].url must start with http:// or https://")

        rm = s.get("read_minutes")
        if not isinstance(rm, (int, float)) or rm <= 0:
            errs.add(path, f"stories[{i}].read_minutes must be a positive number")

        bullets = s.get("bullets")
        if not isinstance(bullets, list) or not all(isinstance(b, str) and b.strip() for b in bullets):
            errs.add(path, f"stories[{i}].bullets must be a list of non-empty strings")

    return data


def validate_index_and_issues(errs: ValidationErrorList) -> None:
    index_path = ROOT / "data" / "index.json"
    index_data = load_json(index_path, errs)
    issues_dir = ROOT / "data" / "issues"

    issue_files = sorted(issues_dir.glob("*.json")) if issues_dir.exists() else []
    validated_issues: dict[str, dict] = {}
    for issue_path in issue_files:
        parsed = validate_issue(issue_path, errs)
        if parsed and isinstance(parsed.get("date"), str):
            validated_issues[parsed["date"]] = parsed

    if not isinstance(index_data, dict):
        if index_data is not None:
            errs.add(index_path, "root must be an object")
        return

    entries = index_data.get("issues")
    if not isinstance(entries, list):
        errs.add(index_path, "'issues' must be a list")
        return

    indexed_dates: set[str] = set()
    for i, entry in enumerate(entries):
        if not isinstance(entry, dict):
            errs.add(index_path, f"issues[{i}] must be an object")
            continue
        d = entry.get("date")
        if not isinstance(d, str) or not DATE_RE.match(d):
            errs.add(index_path, f"issues[{i}].date must match YYYY-MM-DD")
            continue
        if d in indexed_dates:
            errs.add(index_path, f"duplicate issue date '{d}' in index")
        indexed_dates.add(d)

        if d not in validated_issues:
            errs.add(index_path, f"referenced issue 'data/issues/{d}.json' does not exist")
        else:
            actual_count = len(validated_issues[d].get("stories", []))
            if entry.get("story_count") != actual_count:
                errs.add(
                    index_path,
                    f"issues[{i}].story_count ({entry.get('story_count')}) != actual ({actual_count})",
                )

    for d in validated_issues:
        if d not in indexed_dates:
            errs.add(index_path, f"issue 'data/issues/{d}.json' is missing from data/index.json")


def validate_feedback(errs: ValidationErrorList) -> None:
    path = ROOT / "data" / "feedback.jsonl"
    for lineno, obj in load_jsonl(path, errs):
        if not isinstance(obj.get("id"), str) or not obj["id"].strip():
            errs.add(path, f"line {lineno}: missing 'id'")
        ftype = obj.get("type")
        if ftype not in {"reaction", "comment"}:
            errs.add(path, f"line {lineno}: type must be 'reaction' or 'comment'")
        if ftype == "reaction" and obj.get("reaction") not in {"like", "dislike"}:
            errs.add(path, f"line {lineno}: reaction must be 'like' or 'dislike'")
        if ftype == "comment" and (not isinstance(obj.get("text"), str) or not obj["text"].strip()):
            errs.add(path, f"line {lineno}: comment missing non-empty 'text'")


def validate_agent_logs(errs: ValidationErrorList) -> None:
    inbox_path = ROOT / "data" / "agent-inbox.jsonl"
    for lineno, obj in load_jsonl(inbox_path, errs):
        for req in ("id", "ts", "text"):
            if not isinstance(obj.get(req), str) or not obj[req].strip():
                errs.add(inbox_path, f"line {lineno}: missing non-empty '{req}'")

    replies_path = ROOT / "data" / "agent-replies.jsonl"
    for lineno, obj in load_jsonl(replies_path, errs):
        for req in ("id", "ts", "text"):
            if not isinstance(obj.get(req), str) or not obj[req].strip():
                errs.add(replies_path, f"line {lineno}: missing non-empty '{req}'")
        changes = obj.get("changes")
        if changes is not None and (not isinstance(changes, list) or not all(isinstance(c, str) for c in changes)):
            errs.add(replies_path, f"line {lineno}: 'changes' must be a list of strings")


def main() -> int:
    errs = ValidationErrorList()
    validate_profile(errs)
    validate_index_and_issues(errs)
    validate_feedback(errs)
    validate_agent_logs(errs)

    if errs.errors:
        print("Daily Brief validation FAILED:", file=sys.stderr)
        for e in errs.errors:
            print(f"  - {e}", file=sys.stderr)
        return 1

    print("Daily Brief validation OK.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
