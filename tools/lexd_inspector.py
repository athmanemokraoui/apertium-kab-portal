"""Read-only indexer for the lexical-entry syntax used by apertium-kab.kab.lexd.

This does not compile lexd or attempt to validate twol/HFST behavior.
"""
from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path


ENTRY_RE = re.compile(r"^([^<]+)((?:<[^>]+>)+):(.+)$")


@dataclass(frozen=True)
class Entry:
    lemma: str
    tags: tuple[str, ...]
    surface: str
    line: int


def parse_lexd(text: str) -> list[Entry]:
    entries: list[Entry] = []
    for line_number, original in enumerate(text.splitlines(), 1):
        line = original.split("#", 1)[0].strip()
        if not line or line.startswith(("PATTERNS", "LEXICON")):
            continue
        match = ENTRY_RE.match(line)
        if not match:
            continue
        lemma, tag_text, surface = match.groups()
        tags = tuple(re.findall(r"<([^>]+)>", tag_text))
        entries.append(Entry(lemma.strip(), tags, surface.strip(), line_number))
    return entries


def index_by_lemma(entries: list[Entry]) -> dict[str, list[Entry]]:
    result: dict[str, list[Entry]] = defaultdict(list)
    for entry in entries:
        result[entry.lemma].append(entry)
    return dict(result)


def noun_examples(entries: list[Entry], gender: str | None = None) -> dict[str, str]:
    """Return existing singular lemma -> plural surface examples (not rules)."""
    grouped: dict[str, list[Entry]] = defaultdict(list)
    for entry in entries:
        tags = set(entry.tags)
        if "n" not in tags or "pl" not in tags:
            continue
        if gender and gender not in tags:
            continue
        if tags.intersection({"px", "dem", "prn", "obj", "iobj", "dir"}):
            continue
        grouped[entry.lemma].append(entry)
    return {lemma: rows[0].surface for lemma, rows in grouped.items()}


def inspect(path: str | Path) -> dict:
    entries = parse_lexd(Path(path).read_text(encoding="utf-8"))
    index = index_by_lemma(entries)
    return {
        "entry_lines": len(entries),
        "distinct_lemmas": len(index),
        "lemmas": sorted(index),
    }
