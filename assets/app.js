const locales = {};
let currentLocale = "kab";
let currentEntry = null;
let lexiconRecords = null;
let lexiconLoadPromise = null;

const LEXICON_URL = "https://raw.githubusercontent.com/athmanemokraoui/apertium-kab/master/apertium-kab.kab.lexd";
const REPOSITORY_URL = "https://github.com/athmanemokraoui/apertium-kab";

async function loadLocale(lang) {
  if (!locales[lang]) {
    const response = await fetch(`locales/${lang}.json`);
    locales[lang] = await response.json();
  }
  currentLocale = lang;
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.dataset.i18n;
    if (locales[lang][key]) node.textContent = locales[lang][key];
  });
  refreshLexiconFeedback();
}

function labelFor(key) {
  return locales[currentLocale]?.[key] || key;
}

function valueOrEmpty(formData, name) {
  return String(formData.get(name) || "").trim();
}

function normalizeKabyle(value) {
  return value.normalize("NFC").trim();
}

function hasUnsafeControlCharacters(value) {
  return /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);
}

function validateOrthography(data) {
  const checkedValues = [data.lemma, data.plural, data.annexed_form, data.verb_form, data.example];
  if (checkedValues.some(hasUnsafeControlCharacters)) {
    return labelFor("orthographyError");
  }
  const normalizedLemma = normalizeKabyle(data.lemma);
  if (normalizedLemma !== data.lemma) {
    return labelFor("nfcError");
  }
  return "";
}

/* Read the actual lexd line structure used by apertium-kab. */
function parseLexd(source) {
  const records = [];
  const byLemma = new Map();
  for (const [index, original] of source.split(/\r?\n/).entries()) {
    const line = original.split("#", 1)[0].trim();
    if (!line || /^(PATTERNS|LEXICON)\b/.test(line)) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const lexical = line.slice(0, colon).trim();
    const surface = line.slice(colon + 1).trim();
    const match = lexical.match(/^([^<]+)((?:<[^>]+>)+)$/);
    if (!match || !surface) continue;
    const lemma = match[1].trim();
    const lemmaKey = lemma.toLocaleLowerCase();
    const tags = [...match[2].matchAll(/<([^>]+)>/g)].map((m) => m[1]);
    const record = { lemma, tags, surface, line: index + 1 };
    records.push(record);
    if (!byLemma.has(lemmaKey)) byLemma.set(lemmaKey, []);
    byLemma.get(lemmaKey).push(record);
  }
  return { records, byLemma };
}

function getLexicon() {
  if (!lexiconLoadPromise) {
    lexiconLoadPromise = fetch(LEXICON_URL, { cache: "no-cache" })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((source) => {
        lexiconRecords = parseLexd(source);
        return lexiconRecords;
      });
  }
  return lexiconLoadPromise;
}

function nounBaseRecords(records, gender) {
  return records.filter((record) => {
    const tags = record.tags;
    return tags.includes("n") && tags.includes("sg") &&
      !tags.some((tag) => ["px", "dem", "prn", "obj", "iobj", "dir", "ann"].includes(tag)) &&
      (!gender || tags.includes(gender));
  });
}

function findNounPatternExamples(lemma, gender) {
  if (!lexiconRecords) return [];
  const candidate = lemma.toLocaleLowerCase();
  const records = nounBaseRecords(lexiconRecords.records, gender);
  const byStem = new Map();
  for (const record of records) {
    if (!byStem.has(record.lemma)) byStem.set(record.lemma, []);
    byStem.get(record.lemma).push(record);
  }
  const stems = [...byStem.keys()].filter((stem) => stem !== candidate);
  const suffix = candidate.slice(-2);
  const similar = stems.filter((stem) => stem.slice(-2) === suffix).slice(0, 4);
  const fallback = similar.length ? similar : stems.slice(0, 4);
  return fallback.map((stem) => {
    const rows = byStem.get(stem) || [];
    const plural = lexiconRecords.byLemma.get(stem.toLocaleLowerCase())?.find((r) =>
      r.tags.includes("n") && r.tags.includes("pl") &&
      (!gender || r.tags.includes(gender)) &&
      !r.tags.some((tag) => ["px", "dem", "prn", "obj", "iobj", "dir"].includes(tag))
    );
    return { stem, singular: rows[0]?.surface || stem, plural: plural?.surface || "", gender };
  }).filter((item) => item.plural);
}

function refreshConditionalFields() {
  const pos = document.getElementById("pos")?.value;
  const nounFields = document.getElementById("noun-fields");
  const verbFields = document.getElementById("verb-fields");
  if (nounFields) nounFields.hidden = pos !== "noun";
  if (verbFields) verbFields.hidden = pos !== "verb";
}

function refreshLexiconFeedback() {
  const status = document.getElementById("lexicon-status");
  const suggestions = document.getElementById("pattern-suggestions");
  if (!status) return;
  if (!lexiconRecords) {
    status.textContent = labelFor("lexiconLoading");
    status.className = "lexicon-status";
    return;
  }
  const lemma = document.getElementById("lemma").value.trim();
  if (!lemma) {
    status.textContent = labelFor("lexiconReady");
    status.className = "lexicon-status is-ready";
    if (suggestions) {
      suggestions.hidden = true;
      suggestions.replaceChildren();
    }
    return;
  }
  const matches = lexiconRecords.byLemma.get(lemma.toLocaleLowerCase()) || [];
  if (matches.length) {
    status.textContent = labelFor("duplicateFound").replace("{count}", String(matches.length));
    status.className = "lexicon-status is-duplicate";
  } else {
    status.textContent = labelFor("noDuplicate");
    status.className = "lexicon-status is-ready";
  }
  if (!suggestions) return;
  const pos = document.getElementById("pos").value;
  const gender = document.getElementById("gender").value;
  if (pos !== "noun" || !lemma) {
    suggestions.hidden = true;
    suggestions.replaceChildren();
    return;
  }
  const genderTag = gender === "masculine" ? "m" : gender === "feminine" ? "f" : "";
  const examples = findNounPatternExamples(lemma, genderTag);
  suggestions.hidden = false;
  const title = document.createElement("strong");
  title.textContent = labelFor("patternTitle");
  const intro = document.createElement("div");
  intro.textContent = labelFor("patternIntro");
  suggestions.replaceChildren(title, intro);
  if (!examples.length) {
    const noMatch = document.createElement("p");
    noMatch.textContent = labelFor("noPattern");
    suggestions.append(noMatch);
    return;
  }
  const list = document.createElement("ul");
  examples.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = `${item.stem} → ${item.plural} (${item.gender || "n"})`;
    list.append(li);
  });
  suggestions.append(list);
}

function displayValue(value) {
  return value || labelFor("noValue");
}

function buildIssueBody(entry) {
  return [
    labelFor("issueBody"),
    "",
    "### Lexical data",
    `- **Lemma:** ${entry.lemma}`,
    `- **Meaning (en):** ${displayValue(entry.meaning)}`,
    `- **Meaning (fr):** ${displayValue(entry.meaning_fr)}`,
    `- **Part of speech:** ${displayValue(entry.part_of_speech)}`,
    `- **Gender:** ${displayValue(entry.gender)}`,
    `- **Number:** ${displayValue(entry.number)}`,
    `- **State:** ${displayValue(entry.state)}`,
    `- **Annexed form:** ${displayValue(entry.annexed_form)}`,
    `- **Plural:** ${displayValue(entry.plural)}`,
    `- **Verb theme/class:** ${displayValue(entry.verb_theme)}`,
    `- **Attested verb form:** ${displayValue(entry.verb_form)}`,
    "",
    "### Evidence",
    `- **Example:** ${displayValue(entry.example)}`,
    `- **Example translation:** ${displayValue(entry.example_translation)}`,
    `- **Source type:** ${displayValue(entry.source_type)}`,
    `- **Source URL:** ${displayValue(entry.source_url)}`,
    `- **Source ID / citation:** ${displayValue(entry.source_id)}`,
    `- **Variety / region:** ${displayValue(entry.variety)}`,
    `- **Contributor confidence:** ${displayValue(entry.confidence)}`,
    `- **Maintainer notes:** ${displayValue(entry.notes)}`,
    "",
    "### Automated checks",
    `- **Orthography confirmation:** ${entry.orthography_confirmed ? "yes" : "no"}`,
    `- **Exact matches in current lexd source:** ${entry.exact_lemma_matches}`,
    `- **Lexd source:** ${LEXICON_URL}`,
    `- **Submitted at:** ${entry.submitted_at}`,
    "",
    "_Submitted through the Apertium Kabyle community portal. Review the source, analysis, generation behavior and regression tests before integration._"
  ].join("\n");
}

document.addEventListener("DOMContentLoaded", async () => {
  const language = document.getElementById("language");
  language.addEventListener("change", (event) => loadLocale(event.target.value));
  await loadLocale("kab");

  const lemmaInput = document.getElementById("lemma");
  lemmaInput.addEventListener("input", refreshLexiconFeedback);
  document.getElementById("pos").addEventListener("change", () => {
    refreshConditionalFields();
    refreshLexiconFeedback();
  });
  document.getElementById("gender").addEventListener("change", refreshLexiconFeedback);
  refreshConditionalFields();

  try {
    await getLexicon();
    refreshLexiconFeedback();
  } catch (error) {
    const status = document.getElementById("lexicon-status");
    if (status) {
      status.textContent = labelFor("lexiconUnavailable");
      status.className = "lexicon-status";
    }
    console.warn("Could not load the Apertium Kabyle source lexicon:", error);
  }

  document.getElementById("entry-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const raw = new FormData(form);
    const data = {
      lemma: normalizeKabyle(valueOrEmpty(raw, "lemma")),
      meaning: valueOrEmpty(raw, "meaning"),
      meaning_fr: valueOrEmpty(raw, "meaning_fr"),
      part_of_speech: valueOrEmpty(raw, "pos"),
      gender: valueOrEmpty(raw, "gender"),
      number: valueOrEmpty(raw, "number"),
      state: valueOrEmpty(raw, "state"),
      annexed_form: normalizeKabyle(valueOrEmpty(raw, "annexed_form")),
      plural: normalizeKabyle(valueOrEmpty(raw, "plural")),
      verb_theme: valueOrEmpty(raw, "verb_theme"),
      verb_form: normalizeKabyle(valueOrEmpty(raw, "verb_form")),
      example: normalizeKabyle(valueOrEmpty(raw, "example")),
      example_translation: valueOrEmpty(raw, "example_translation"),
      source_type: valueOrEmpty(raw, "source_type"),
      source_url: valueOrEmpty(raw, "source_url"),
      source_id: valueOrEmpty(raw, "source_id"),
      variety: valueOrEmpty(raw, "variety"),
      confidence: valueOrEmpty(raw, "confidence"),
      notes: valueOrEmpty(raw, "notes"),
      orthography_confirmed: raw.get("orthography_confirmed") === "on",
      interface_language: currentLocale,
      submitted_at: new Date().toISOString(),
      status: "pending-maintainer-review",
      target_project: "athmanemokraoui/apertium-kab",
      source_lexicon: LEXICON_URL,
      exact_lemma_matches: lexiconRecords?.byLemma.get(valueOrEmpty(raw, "lemma").toLocaleLowerCase())?.length || 0
    };
    const validationError = validateOrthography(data);
    if (validationError) {
      document.getElementById("lemma").setCustomValidity(validationError);
      document.getElementById("lemma").reportValidity();
      document.getElementById("lemma").setCustomValidity("");
      return;
    }
    currentEntry = data;
    const title = `${labelFor("issueTitle")}${currentEntry.lemma}`;
    const issueUrl = new URL(`${REPOSITORY_URL}/issues/new`);
    issueUrl.searchParams.set("title", title);
    issueUrl.searchParams.set("body", buildIssueBody(currentEntry));
    issueUrl.searchParams.set("labels", "portal-submission");
    document.getElementById("issue-link").href = issueUrl.toString();
    document.getElementById("result").hidden = false;
    document.getElementById("result").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  document.getElementById("download").addEventListener("click", () => {
    if (!currentEntry) return;
    const blob = new Blob([JSON.stringify(currentEntry, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `kabyle-entry-${currentEntry.lemma.replace(/[^a-z0-9_-]/gi, "_")}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  });
});
