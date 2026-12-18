# Apertium Kabyle — lexical contribution portal

A lightweight, multilingual static website for community suggestions to the Kabyle morphology project.

## Languages and scope

- Interface languages: Taqbaylit (default), Français, English.
- Kabyle lexical data is entered in Latin script for this release.
- No Tifinagh input, rendering or transliteration is implemented yet.
- No flags are used in the language selector.

## What the form collects

The form records the lexical information needed for human review in `apertium-kab`:

- lemma, English meaning, and optional French meaning;
- part of speech and gender;
- noun number, free or annexed state, annexed form, and plural;
- verb theme/class and an attested conjugated form when available;
- example sentence and translation;
- source type, source URL, source identifier or citation, variety/region, and contributor confidence;
- maintainer notes and an orthography confirmation.

The form shows noun and verb fields only when the corresponding part of speech is selected. Submitted Kabyle text is normalized to Unicode NFC, and unsafe control characters are rejected. The live lexicon check remains read-only and warns about exact lemma matches.

## Deploy on GitHub Pages

1. Create a public repository, for example `apertium-kab-portal`.
2. Upload the contents of this folder to the repository root so that `index.html` is at the root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Choose branch `main` and folder `/(root)`, then save.
6. Wait for the Pages deployment. GitHub will show the published URL in **Settings → Pages**.

A GitHub Actions workflow is included to publish the site automatically when changes are pushed to `main`.

## How contributions work

The form creates a pre-filled GitHub issue in `athmanemokraoui/apertium-kab`. The contributor reviews and submits the issue on GitHub. It can also download a JSON copy locally.

The generated issue separates lexical data, evidence, and automated checks. It is intended for a maintainer review workflow and includes a `portal-submission` label. The label must exist in the target repository for GitHub to apply it automatically.

This is deliberately a static front end:

- It does not write directly to `apertium-kab`.
- It does not run HFST, lexd, CG3, or Apertium morphology validation.
- It does not automatically create pull requests or modify linguistic source files.
- A maintainer must review sources, choose the analysis and generation behavior, update the lexicon, and add regression tests.

A corpus occurrence is evidence for review, not an automatic permission to add a lemma. In particular, annexed forms such as `tɣawsa` may be forms of an existing lemma such as `taɣawsa`, rather than new lexical entries.

## Local preview

Because the site loads locale JSON files with `fetch`, serve the directory over HTTP rather than opening `index.html` directly:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Tests

Run the read-only lexd inspector tests with:

```bash
python3 -m unittest discover -s tests -v
```

The tests do not replace the full `apertium-kab` build and test workflow. Morphological validation belongs in the Apertium morphology repository with Apertium, HFST, CG3, and lexd installed.

## Project repositories

- Kabyle morphology: https://github.com/athmanemokraoui/apertium-kab
- Kabyle–English pair: https://github.com/athmanemokraoui/apertium-kab-eng

## Licensing

The portal code is intended to be released under **AGPL-3.0-or-later**. Before public release, add the complete official AGPL-3.0-or-later license text as `LICENSE` (https://www.gnu.org/licenses/agpl-3.0.html). The Apertium repositories and any reused linguistic data retain their own licenses and attribution; this portal does not relicense them.
