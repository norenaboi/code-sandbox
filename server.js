require("dotenv").config();
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const DEFAULT_SETTINGS = {
  fontSize: 14,
  tabSize: 2,
  wordWrap: true,
  minimap: false,
  autoRun: true,
  debounceDelay: 500,
  defaultLanguage: "html",
  editorTheme: "vs-dark",
};

let savedSettings = { ...DEFAULT_SETTINGS };

app.get("/settings", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "settings.html"));
});

app.post("/run", (req, res) => {
  const { language = "html" } = req.body;
  const lang = language.toLowerCase().trim();

  let html = "";

  if (lang === "html") {
    html = req.body.code || "";
  } else if (lang === "html+css+js") {
    const userHtml = req.body.html || "";
    const userCss = req.body.css || "";
    const userJs = req.body.js || "";
    html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
${userCss}
</style>
</head>
<body>
${userHtml}
<script>
try {
${userJs}
} catch(e) { console.error('Runtime error: ' + e.message); }
<\/script>
</body>
</html>`;
  } else {
    html = `<!DOCTYPE html><html><body><pre>${escapeHtml(req.body.code || "")}</pre></body></html>`;
  }

  res.json({ html });
});

app.get("/api/settings", (req, res) => {
  res.json(savedSettings);
});

app.post("/api/settings", (req, res) => {
  const allowed = Object.keys(DEFAULT_SETTINGS);
  const incoming = req.body;
  for (const key of allowed) {
    if (key in incoming) savedSettings[key] = incoming[key];
  }
  res.json({ ok: true, settings: savedSettings });
});

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

app.listen(PORT, () => {
  console.log(`code-sandbox running at http://localhost:${PORT}`);
});
