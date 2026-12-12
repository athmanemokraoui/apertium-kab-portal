import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from lexd_inspector import parse_lexd, index_by_lemma, noun_examples


class LexdInspectorTests(unittest.TestCase):
    def test_parse_entries_and_comments(self):
        source = """PATTERNS
LEXICON Nouns
axxam<n><m><sg>:axxam
axxam<n><m><pl>:ixxamen # note
# comment
"""
        rows = parse_lexd(source)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0].lemma, "axxam")
        self.assertEqual(rows[1].surface, "ixxamen")
        self.assertIn("pl", rows[1].tags)

    def test_duplicate_index_and_plural_reference(self):
        source = """LEXICON Nouns
axxam<n><m><sg>:axxam
axxam<n><m><pl>:ixxamen
tamdint<n><f><sg>:tamdint
tamdint<n><f><pl>:timdinin
"""
        rows = parse_lexd(source)
        index = index_by_lemma(rows)
        self.assertEqual(len(index["axxam"]), 2)
        self.assertEqual(noun_examples(rows, "m"), {"axxam": "ixxamen"})


if __name__ == "__main__":
    unittest.main()
