"use strict";

const elLangSelect = document.getElementById("language-select");
const elBtnRun = document.getElementById("btn-run");
const elBtnClear = document.getElementById("btn-clear");
const elEditorPanel = document.getElementById("editor-panel");
const elPreviewPanel = document.getElementById("preview-panel");
const elDivider = document.getElementById("divider");
const elPreviewFrame = document.getElementById("preview-frame");
const elStatusLang = document.getElementById("status-language");
const elStatusCursor = document.getElementById("status-cursor");
const elStatusAutorun = document.getElementById("status-autorun");
const elSingleWrap = document.getElementById("single-editor-wrap");
const elTripleWrap = document.getElementById("triple-editor-wrap");

let editorSingle = null; // Monaco instance for html / markdown
let editorHtml = null; // Monaco instance for html+css+js — HTML pane
let editorCss = null; // Monaco instance for html+css+js — CSS pane
let editorJs = null; // Monaco instance for html+css+js — JS pane

let settings = {};
let autoRunTimer = null;
let isAutoRun = true;
let debounceDelay = 500;

const LS_LANG_KEY = "sandbox:language";

if (typeof lucide !== "undefined") lucide.createIcons();

function currentLanguage() {
  return elLangSelect.value;
}

function updateStatusBar(lang, line, col) {
  elStatusLang.textContent = lang ?? currentLanguage();
  if (line != null && col != null)
    elStatusCursor.textContent = `Ln ${line}, Col ${col}`;
  elStatusAutorun.textContent = `Auto-run: ${isAutoRun ? "on" : "off"}`;
}

function debounce(fn, delay) {
  return function (...args) {
    clearTimeout(autoRunTimer);
    autoRunTimer = setTimeout(() => fn.apply(this, args), delay);
  };
}

const STARTER_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Hello</title>
  <style>
    body { font-family: system-ui, sans-serif; padding: 2rem; background: #0d0d0d; color: #e8e8e8; }
    h1   { color: #4f8ef7; }
    p    { color: #aaa; }
  </style>
</head>
<body>
  <h1>Hello, world!</h1>
  <p>Edit this HTML and press <kbd>Ctrl+Enter</kbd> to run.</p>
</body>
</html>`;

const STARTER_TRIPLE_HTML = `<h1>Hello, world!</h1>
<p class="subtitle">Edit HTML, CSS and JS together.</p>
<button id="btn">Click me</button>`;

const STARTER_TRIPLE_CSS = `body {
  font-family: system-ui, sans-serif;
  background: #0d0d0d;
  color: #e8e8e8;
  padding: 2rem;
}

h1 { color: #4f8ef7; margin-bottom: 0.25rem; }

.subtitle { color: #888; margin-top: 0; }

button {
  margin-top: 1rem;
  padding: 0.4rem 1rem;
  background: #4f8ef7;
  color: #fff;
  border: none;
  border-radius: 3px;
  cursor: pointer;
  font-size: 14px;
}

button:hover { background: #6ba3ff; }`;

const STARTER_TRIPLE_JS = `const btn = document.getElementById('btn');
let count = 0;

btn.addEventListener('click', () => {
  count++;
  btn.textContent = \`Clicked \${count} time\${count === 1 ? '' : 's'}\`;
});`;

const STARTER_MARKDOWN = `# Welcome to code-sandbox

[TOC2]

A **minimal** sandbox with *live* preview, supporting ***GitHub*** and ==Rentry== markdown.

## Text Formatting

**Bold**, *Italic*, ***Bold Italic***, ~~Strikethrough~~, ==Highlight==, \`inline code\`

%red% Colored text %% and %#4f8ef7% hex color %% and !~green;double; underlined ~!

Spoiler: !>This text is hidden until you hover over it.

## Alignment

-> Centered heading <-

-> Right-aligned text ->

## Blockquotes

> Single level quote
>> Nested quote (Rentry style)
>>> Triple nested

## Lists

- Unordered item
- Another item
    - Nested item
    - Another nested

1. Ordered item
2. Second item
    1. Nested ordered

### Task List (GitHub)

- [x] Completed task
- [ ] Pending task
- [ ] Another pending

## Tables (GitHub)

| Left | Center | Right |
| :--- | :----: | ----: |
| A    | B      | C     |
| Multi\\nline | Cell | Cell |

## Admonitions (Rentry)

!!! info Information
    This is an info admonition.

!!! warning Watch out
    This is a warning.

!!! danger Danger zone
    This is a danger admonition.

## Code

\`\`\`javascript
const greet = (name) => \`Hello, \${name}!\`;
console.log(greet('world'));
\`\`\`

## Links & Images

[Rentry.org](https://rentry.org) — autolink: https://rentry.org

[//]: (This comment is invisible)

---

Backslash escape: \\*not italic\\*
`;

async function runCode() {
  const lang = currentLanguage();
  let payload;

  if (lang === "markdown") {
    if (!editorSingle) return;
    elPreviewFrame.srcdoc = markdownPreviewHtml(editorSingle.getValue());
    return;
  }

  if (lang === "html+css+js") {
    if (!editorHtml || !editorCss || !editorJs) return;
    payload = {
      language: "html+css+js",
      html: editorHtml.getValue(),
      css: editorCss.getValue(),
      js: editorJs.getValue(),
    };
  } else {
    if (!editorSingle) return;
    payload = {
      language: lang,
      code: editorSingle.getValue(),
    };
  }

  try {
    const res = await fetch("/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`Server error: ${res.status}`);

    const { html } = await res.json();
    elPreviewFrame.srcdoc = html;
  } catch (err) {
    elPreviewFrame.srcdoc = `<!DOCTYPE html><html><head><style>
      body{margin:0;padding:16px;background:#0d0d0d;color:#e05c5c;
           font-family:system-ui,sans-serif;font-size:13px;}
    </style></head><body><pre>${String(err)}</pre></body></html>`;
  }
}

function editorOptions(lang, value, cfg) {
  return {
    value,
    language: lang,
    theme: cfg.editorTheme ?? "vs-dark",
    fontSize: cfg.fontSize ?? 14,
    tabSize: cfg.tabSize ?? 2,
    wordWrap: cfg.wordWrap ? "on" : "off",
    minimap: { enabled: cfg.minimap ?? false },
    automaticLayout: true,
    scrollBeyondLastLine: false,
    renderLineHighlight: "line",
    cursorBlinking: "smooth",
    smoothScrolling: true,
    padding: { top: 8, bottom: 8 },
    fontLigatures: true,
    lineNumbersMinChars: 3,
  };
}

function createSingleEditor(lang, cfg) {
  const value = lang === "markdown" ? STARTER_MARKDOWN : STARTER_HTML;

  editorSingle = monaco.editor.create(
    document.getElementById("monaco-editor"),
    editorOptions(lang, value, cfg),
  );

  editorSingle.onDidChangeCursorPosition((e) => {
    updateStatusBar(null, e.position.lineNumber, e.position.column);
  });

  const debouncedRun = debounce(runCode, debounceDelay);
  editorSingle.onDidChangeModelContent(() => {
    if (isAutoRun) debouncedRun();
  });

  editorSingle.addCommand(
    monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
    runCode,
  );
}

function createTripleEditors(cfg) {
  editorHtml = monaco.editor.create(
    document.getElementById("editor-html"),
    editorOptions("html", STARTER_TRIPLE_HTML, cfg),
  );

  editorCss = monaco.editor.create(
    document.getElementById("editor-css"),
    editorOptions("css", STARTER_TRIPLE_CSS, cfg),
  );

  editorJs = monaco.editor.create(
    document.getElementById("editor-js"),
    editorOptions("javascript", STARTER_TRIPLE_JS, cfg),
  );

  const debouncedRun = debounce(runCode, debounceDelay);
  const onChange = () => {
    if (isAutoRun) debouncedRun();
  };

  [editorHtml, editorCss, editorJs].forEach((ed, i) => {
    const labels = ["html", "css", "js"];
    ed.onDidChangeCursorPosition((e) => {
      updateStatusBar(
        `html+css+js (${labels[i]})`,
        e.position.lineNumber,
        e.position.column,
      );
    });
    ed.onDidChangeModelContent(onChange);
    ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, runCode);
  });
}

function activateSingleMode(lang, cfg) {
  elSingleWrap.classList.remove("hidden");
  elTripleWrap.classList.add("hidden");

  if (!editorSingle) {
    createSingleEditor(lang, cfg);
  } else {
    // Update language on the existing model
    const model = editorSingle.getModel();
    if (model) monaco.editor.setModelLanguage(model, lang);
    // Load starter if empty
    if (editorSingle.getValue().trim() === "") {
      const val = lang === "markdown" ? STARTER_MARKDOWN : STARTER_HTML;
      editorSingle.setValue(val);
    }
  }

  updateStatusBar(lang, 1, 1);
}

function activateTripleMode(cfg) {
  elSingleWrap.classList.add("hidden");
  elTripleWrap.classList.remove("hidden");

  if (!editorHtml) {
    createTripleEditors(cfg);
  }

  updateStatusBar("html+css+js", 1, 1);
}

function initRowResizers() {
  const divider1 = document.getElementById("row-div-1");
  const divider2 = document.getElementById("row-div-2");
  const panelHtml = document.getElementById("sub-html");
  const panelCss = document.getElementById("sub-css");
  const panelJs = document.getElementById("sub-js");

  panelJs.style.flex = "1 1 0";

  const MIN_PX = 40;

  function tripleWrapHeight() {
    return elTripleWrap.getBoundingClientRect().height;
  }

  let d1Dragging = false,
    d1StartY = 0,
    d1StartPx = 0;

  divider1.addEventListener("pointerdown", (e) => {
    d1Dragging = true;
    d1StartY = e.clientY;
    d1StartPx = panelHtml.getBoundingClientRect().height;
    divider1.setPointerCapture(e.pointerId);
    divider1.classList.add("dragging");
    elPreviewFrame.style.pointerEvents = "none";
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
  });

  divider1.addEventListener("pointermove", (e) => {
    if (!d1Dragging) return;
    const totalH = tripleWrapHeight();
    const cssPx = panelCss.getBoundingClientRect().height;
    const maxHtml = totalH - cssPx - MIN_PX * 2 - 8; // 8 = 2 dividers
    const newPx = Math.max(
      MIN_PX,
      Math.min(maxHtml, d1StartPx + (e.clientY - d1StartY)),
    );
    panelHtml.style.flex = `0 0 ${newPx}px`;
    [editorHtml, editorCss, editorJs].forEach((ed) => ed && ed.layout());
  });

  let d2Dragging = false,
    d2StartY = 0,
    d2StartPx = 0;

  divider2.addEventListener("pointerdown", (e) => {
    d2Dragging = true;
    d2StartY = e.clientY;
    d2StartPx = panelCss.getBoundingClientRect().height;
    divider2.setPointerCapture(e.pointerId);
    divider2.classList.add("dragging");
    elPreviewFrame.style.pointerEvents = "none";
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
  });

  divider2.addEventListener("pointermove", (e) => {
    if (!d2Dragging) return;
    const totalH = tripleWrapHeight();
    const htmlPx = panelHtml.getBoundingClientRect().height;
    const maxCss = totalH - htmlPx - MIN_PX * 2 - 8;
    const newPx = Math.max(
      MIN_PX,
      Math.min(maxCss, d2StartPx + (e.clientY - d2StartY)),
    );
    panelCss.style.flex = `0 0 ${newPx}px`;
    [editorHtml, editorCss, editorJs].forEach((ed) => ed && ed.layout());
  });

  function stopDrag(divider) {
    return (e) => {
      const wasDragging = d1Dragging || d2Dragging;
      d1Dragging = false;
      d2Dragging = false;
      if (!wasDragging) return;
      divider.releasePointerCapture(e.pointerId);
      divider.classList.remove("dragging");
      elPreviewFrame.style.pointerEvents = "";
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      [editorHtml, editorCss, editorJs].forEach((ed) => ed && ed.layout());
    };
  }

  divider1.addEventListener("pointerup", stopDrag(divider1));
  divider1.addEventListener("pointercancel", stopDrag(divider1));
  divider2.addEventListener("pointerup", stopDrag(divider2));
  divider2.addEventListener("pointercancel", stopDrag(divider2));
}

function initColResizer() {
  let isDragging = false;
  let startX = 0;
  let startPct = 55;

  function setEditorPct(pct) {
    pct = Math.max(10, Math.min(90, pct));
    elEditorPanel.style.flex = `0 0 ${pct}%`;
    elPreviewPanel.style.flex = `0 0 ${100 - pct}%`;
  }

  function currentEditorPct() {
    const totalW = elEditorPanel.parentElement.getBoundingClientRect().width;
    if (!totalW) return 55;
    return (elEditorPanel.getBoundingClientRect().width / totalW) * 100;
  }

  elDivider.addEventListener("pointerdown", (e) => {
    isDragging = true;
    startX = e.clientX;
    startPct = currentEditorPct();

    elDivider.setPointerCapture(e.pointerId);
    elDivider.classList.add("dragging");
    elPreviewFrame.style.pointerEvents = "none";
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  });

  elDivider.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const totalW = elEditorPanel.parentElement.getBoundingClientRect().width;
    if (!totalW) return;

    const deltaPct = ((e.clientX - startX) / totalW) * 100;
    setEditorPct(startPct + deltaPct);

    // Re-layout whichever editors exist
    [editorSingle, editorHtml, editorCss, editorJs].forEach(
      (ed) => ed && ed.layout(),
    );
  });

  function stopDrag(e) {
    if (!isDragging) return;
    isDragging = false;

    elDivider.releasePointerCapture(e.pointerId);
    elDivider.classList.remove("dragging");
    elPreviewFrame.style.pointerEvents = "";
    document.body.style.cursor = "";
    document.body.style.userSelect = "";

    [editorSingle, editorHtml, editorCss, editorJs].forEach(
      (ed) => ed && ed.layout(),
    );
  }

  elDivider.addEventListener("pointerup", stopDrag);
  elDivider.addEventListener("pointercancel", stopDrag);
}

elLangSelect.addEventListener("change", () => {
  const lang = currentLanguage();
  localStorage.setItem(LS_LANG_KEY, lang);

  if (lang === "html+css+js") {
    activateTripleMode(settings);
  } else {
    activateSingleMode(lang, settings);
  }

  if (isAutoRun) runCode();
});

elBtnRun.addEventListener("click", runCode);

elBtnClear.addEventListener("click", () => {
  const lang = currentLanguage();
  if (lang === "html+css+js") {
    editorHtml && editorHtml.setValue("");
    editorCss && editorCss.setValue("");
    editorJs && editorJs.setValue("");
    editorHtml && editorHtml.focus();
  } else {
    editorSingle && editorSingle.setValue("");
    editorSingle && editorSingle.focus();
  }
  elPreviewFrame.srcdoc = "";
});

async function loadSettings() {
  try {
    const res = await fetch("/api/settings");
    if (!res.ok) throw new Error("Failed to load settings");
    return await res.json();
  } catch {
    return {
      fontSize: 14,
      tabSize: 2,
      wordWrap: true,
      minimap: false,
      autoRun: true,
      debounceDelay: 500,
      defaultLanguage: "html",
      editorTheme: "vs-dark",
    };
  }
}

function applySettings(cfg) {
  settings = cfg;
  isAutoRun = Boolean(cfg.autoRun);
  debounceDelay = Number(cfg.debounceDelay) || 500;

  const opts = {
    fontSize: cfg.fontSize,
    tabSize: cfg.tabSize,
    wordWrap: cfg.wordWrap ? "on" : "off",
    minimap: { enabled: Boolean(cfg.minimap) },
  };

  [editorSingle, editorHtml, editorCss, editorJs].forEach((ed) => {
    if (ed) ed.updateOptions(opts);
  });

  monaco.editor.setTheme(cfg.editorTheme || "vs-dark");
  updateStatusBar(currentLanguage());
}

async function bootstrap() {
  const cfg = await loadSettings();
  settings = cfg;
  isAutoRun = Boolean(cfg.autoRun);
  debounceDelay = Number(cfg.debounceDelay) || 500;

  // Resolve starting language
  const VALID = ["html", "html+css+js", "markdown"];
  const saved = localStorage.getItem(LS_LANG_KEY);
  const startLang = VALID.includes(saved)
    ? saved
    : VALID.includes(cfg.defaultLanguage)
      ? cfg.defaultLanguage
      : "html";

  elLangSelect.value = startLang;
  localStorage.setItem(LS_LANG_KEY, startLang);

  require.config({
    paths: { vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.44.0/min/vs" },
  });

  require(["vs/editor/editor.main"], () => {
    initColResizer();
    initRowResizers();

    if (startLang === "html+css+js") {
      activateTripleMode(cfg);
    } else {
      activateSingleMode(startLang, cfg);
    }

    if (isAutoRun) runCode();
  });
}

bootstrap();
