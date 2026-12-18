import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class PortalContractTests(unittest.TestCase):
    def test_structured_fields_exist(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        for field in (
            'name="meaning_fr"',
            'name="source_type"',
            'name="source_url"',
            'name="source_id"',
            'name="variety"',
            'name="confidence"',
            'name="annexed_form"',
            'name="verb_theme"',
            'name="orthography_confirmed"',
        ):
            self.assertIn(field, html)
        self.assertIn('id="noun-fields"', html)
        self.assertIn('id="verb-fields"', html)

    def test_locales_contain_all_new_translation_keys(self):
        app = (ROOT / "assets" / "app.js").read_text(encoding="utf-8")
        keys = set(re.findall(r'labelFor\("([A-Za-z0-9]+)"\)', app))
        for language in ("en", "fr", "kab"):
            data = json.loads((ROOT / "locales" / f"{language}.json").read_text(encoding="utf-8"))
            missing = sorted(key for key in keys if key not in data)
            self.assertEqual(missing, [], f"Missing {language} keys: {missing}")


if __name__ == "__main__":
    unittest.main()
