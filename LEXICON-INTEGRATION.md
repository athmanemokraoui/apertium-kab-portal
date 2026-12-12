# Lexicon integration notes

## What the portal reads

The front end fetches the current `apertium-kab.kab.lexd` file from the `master` branch of the Kabyle morphology repository. It parses source lines in the repository's observed form:

`lemma<tag><tag>:surface-form # optional comment`

It indexes the lexical-side lemma and tags. This supports exact-lemma duplicate warnings and read-only inspection of existing noun singular/plural examples.

## What the suggestions mean

For noun suggestions, the portal shows a few existing noun entries with the same selected gender and a similar final two-character sequence, where available. These are corpus examples only. They are not inferred paradigms, not a generated plural, and not a substitute for linguistic review. The UI explicitly labels them as references.

## Safety boundary

The portal does not edit the source lexicon, generate lexd syntax, alter `.twol`, run HFST, or claim that a proposed form is morphologically valid. GitHub issues carry the submitted fields and exact-lemma match count for maintainers.

## Maintainer-side parser tests

Run:

```bash
python3 -m unittest discover -s tests -v
```

The small Python inspector is read-only. Full validation still belongs in the morphology repository's documented build/test workflow (`make` and `make test`) with Apertium, HFST, CG3 and lexd installed.
