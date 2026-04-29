"use strict";

if (typeof lucide !== "undefined") {
  lucide.createIcons();
}

const DEFAULTS = {
  fontSize: 14,
  tabSize: 2,
  wordWrap: true,
  minimap: false,
  autoRun: true,
  debounceDelay: 500,
  defaultLanguage: "html",
  editorTheme: "vs-dark",
};

const form = document.getElementById("settings-form");
const btnSave = document.getElementById("btn-save");
const btnReset = document.getElementById("btn-reset");

const elFontSize = document.getElementById("font-size");
const elTabSize = document.getElementById("tab-size");
const elWordWrap = document.getElementById("word-wrap");
const elMinimap = document.getElementById("minimap");
const elAutoRun = document.getElementById("auto-run");
const elDebounce = document.getElementById("debounce-delay");
const elDefaultLang = document.getElementById("default-language");
const elTheme = document.getElementById("editor-theme");

function populateForm(cfg) {
  elFontSize.value = cfg.fontSize ?? DEFAULTS.fontSize;
  elTabSize.value = String(cfg.tabSize ?? DEFAULTS.tabSize);
  elWordWrap.checked = Boolean(cfg.wordWrap ?? DEFAULTS.wordWrap);
  elMinimap.checked = Boolean(cfg.minimap ?? DEFAULTS.minimap);
  elAutoRun.checked = Boolean(cfg.autoRun ?? DEFAULTS.autoRun);
  elDebounce.value = cfg.debounceDelay ?? DEFAULTS.debounceDelay;
  elDefaultLang.value = cfg.defaultLanguage ?? DEFAULTS.defaultLanguage;
  elTheme.value = cfg.editorTheme ?? DEFAULTS.editorTheme;
}

function collectForm() {
  return {
    fontSize: Number(elFontSize.value) || DEFAULTS.fontSize,
    tabSize: Number(elTabSize.value) || DEFAULTS.tabSize,
    wordWrap: elWordWrap.checked,
    minimap: elMinimap.checked,
    autoRun: elAutoRun.checked,
    debounceDelay: Number(elDebounce.value) || DEFAULTS.debounceDelay,
    defaultLanguage: elDefaultLang.value || DEFAULTS.defaultLanguage,
    editorTheme: elTheme.value || DEFAULTS.editorTheme,
  };
}

async function loadSettings() {
  try {
    const res = await fetch("/api/settings");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const cfg = await res.json();
    populateForm(cfg);
  } catch (err) {
    console.warn("Could not load settings, using defaults.", err);
    populateForm(DEFAULTS);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const cfg = collectForm();

  btnSave.disabled = true;
  btnSave.textContent = "Saving…";

  try {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    window.location.href = "/";
  } catch (err) {
    alert(`Failed to save settings: ${err.message}`);
    btnSave.disabled = false;
    btnSave.textContent = "Save settings";
  }
});

btnReset.addEventListener("click", () => {
  populateForm(DEFAULTS);
});

loadSettings();
