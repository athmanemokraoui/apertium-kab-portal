# Apertium Kabyle — lexical contribution portal

A lightweight, multilingual static website for community suggestions to the Kabyle morphology project.

## Languages and scope

- Interface languages: Taqbaylit (default), Français, English.
- Kabyle lexical data is entered in Latin script only for this release.
- No Tifinagh input, rendering or transliteration is implemented.
- No flags are used in the language selector.

## Deploy on GitHub Pages

1. Create a new public repository, for example `apertium-kab-portal`.
2. Upload the contents of this folder to the repository root (so `index.html` is at the root).
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Choose branch `main` and folder `/(root)`, then save.
6. Wait for the Pages deployment. GitHub will show the published URL in **Settings → Pages**.

A GitHub Actions workflow is included to publish the site automatically when changes are pushed to `main`.

## How contributions work

The form creates a pre-filled GitHub issue in `athmanemokraoui/apertium-kab`. The contributor reviews and submits the issue on GitHub. It can also download a JSON copy locally.

This is deliberately a static front end:
- It does not write directly to `apertium-kab`.
- It does not run HFST/lexd morphology validation.
- It does not automatically create pull requests or modify linguistic source files.
- A maintainer must review suggestions and implement accepted changes in the morphology repository.

## Local preview

Because the site loads locale JSON files with `fetch`, serve the directory over HTTP rather than opening `index.html` directly. For example:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Project repositories

- Kabyle morphology: https://github.com/athmanemokraoui/apertium-kab
- Kabyle–English pair: https://github.com/athmanemokraoui/apertium-kab-eng

## Licensing

The portal code is intended to be released under **AGPL-3.0-or-later**. Before public release, add the complete official AGPL-3.0-or-later license text as `LICENSE` (https://www.gnu.org/licenses/agpl-3.0.html). The Apertium repositories and any reused linguistic data retain their own licenses and attribution; this portal does not relicense them.
