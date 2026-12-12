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
  return locales[currentLocale][key] || key;
}

/*
 * Read the actual lexd line structure used by apertium-kab:
 * lexical side + tags : surface form, with optional # comments.
 * The parser intentionally indexes entries; it does not attempt to compile
 * lexd or infer morphophonological rules.
 */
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
    return tags.includes("n") &&
      tags.includes("sg") &&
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
  const similar = stems
    .filter((stem) => stem.slice(-2) === suffix)
    .slice(0, 4);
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

document.addEventListener("DOMContentLoaded", async () => {
  const language = document.getElementById("language");
  language.addEventListener("change", (event) => loadLocale(event.target.value));
  await loadLocale("kab");

  const lemmaInput = document.getElementById("lemma");
  lemmaInput.addEventListener("input", refreshLexiconFeedback);
  document.getElementById("pos").addEventListener("change", refreshLexiconFeedback);
  document.getElementById("gender").addEventListener("change", refreshLexiconFeedback);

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
    const data = new FormData(form);
    currentEntry = {
      lemma: String(data.get("lemma")).trim(),
      meaning: String(data.get("meaning")).trim(),
      meaning_language: "en",
      part_of_speech: String(data.get("pos")),
      gender: String(data.get("gender") || ""),
      plural: String(data.get("plural") || "").trim(),
      example: String(data.get("example") || "").trim(),
      notes: String(data.get("notes") || "").trim(),
      interface_language: currentLocale,
      submitted_at: new Date().toISOString(),
      status: "pending-maintainer-review",
      target_project: "athmanemokraoui/apertium-kab",
      source_lexicon: LEXICON_URL,
      exact_lemma_matches: lexiconRecords?.byLemma.get(String(data.get("lemma")).trim().toLocaleLowerCase())?.length || 0
    };
    const title = labelFor("issueTitle") + currentEntry.lemma;
    const body = [
      labelFor("issueBody") + currentEntry.lemma,
      `- **Meaning / translation (en):** ${currentEntry.meaning}`,
      `- **Part of speech:** ${currentEntry.part_of_speech}`,
      `- **Gender:** ${currentEntry.gender || labelFor("noValue")}`,
      `- **Plural:** ${currentEntry.plural || labelFor("noValue")}`,
      `- **Example:** ${currentEntry.example || labelFor("noValue")}`,
      `- **Notes / source:** ${currentEntry.notes || labelFor("noValue")}`,
      `- **Exact matches in current lexd source:** ${currentEntry.exact_lemma_matches}`,
      `- **Lexd source:** ${LEXICON_URL}`,
      "",
      "_Submitted through the Apertium Kabyle community portal. Please review the lexd entry, morphology and regression tests before integrating._"
    ].join("\n");
    const issueUrl = new URL(`${REPOSITORY_URL}/issues/new`);
    issueUrl.searchParams.set("title", title);
    issueUrl.searchParams.set("body", body);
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