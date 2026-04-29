/**
 * markdown.js — GitHub + Rentry.org Markdown → HTML converter
 *
 * Exposed globals (loaded before main.js via a plain <script> tag):
 *   markdownToHtml(src)  → HTML string
 *   markdownPreviewHtml(src) → full self-contained HTML document string
 */

"use strict";

// ── CSS named-colour allowlist ────────────────────────────────────────────────
// Mirrors https://rentry.org/rentry-text-colors (= CSS named colors)

const CSS_NAMED_COLORS = new Set([
  "black",
  "silver",
  "gray",
  "grey",
  "white",
  "maroon",
  "red",
  "purple",
  "fuchsia",
  "green",
  "lime",
  "olive",
  "yellow",
  "navy",
  "blue",
  "teal",
  "aqua",
  "cyan",
  "orange",
  "aliceblue",
  "antiquewhite",
  "aquamarine",
  "azure",
  "beige",
  "bisque",
  "blanchedalmond",
  "blueviolet",
  "brown",
  "burlywood",
  "cadetblue",
  "chartreuse",
  "chocolate",
  "coral",
  "cornflowerblue",
  "cornsilk",
  "crimson",
  "darkblue",
  "darkcyan",
  "darkgoldenrod",
  "darkgray",
  "darkgrey",
  "darkgreen",
  "darkkhaki",
  "darkmagenta",
  "darkolivegreen",
  "darkorange",
  "darkorchid",
  "darkred",
  "darksalmon",
  "darkseagreen",
  "darkslateblue",
  "darkslategray",
  "darkslategrey",
  "darkturquoise",
  "darkviolet",
  "deeppink",
  "deepskyblue",
  "dimgray",
  "dimgrey",
  "dodgerblue",
  "firebrick",
  "floralwhite",
  "forestgreen",
  "gainsboro",
  "ghostwhite",
  "gold",
  "goldenrod",
  "greenyellow",
  "honeydew",
  "hotpink",
  "indianred",
  "indigo",
  "ivory",
  "khaki",
  "lavender",
  "lavenderblush",
  "lawngreen",
  "lemonchiffon",
  "lightblue",
  "lightcoral",
  "lightcyan",
  "lightgoldenrodyellow",
  "lightgray",
  "lightgrey",
  "lightgreen",
  "lightpink",
  "lightsalmon",
  "lightseagreen",
  "lightskyblue",
  "lightslategray",
  "lightslategrey",
  "lightsteelblue",
  "lightyellow",
  "limegreen",
  "linen",
  "magenta",
  "mediumaquamarine",
  "mediumblue",
  "mediumorchid",
  "mediumpurple",
  "mediumseagreen",
  "mediumslateblue",
  "mediumspringgreen",
  "mediumturquoise",
  "mediumvioletred",
  "midnightblue",
  "mintcream",
  "mistyrose",
  "moccasin",
  "navajowhite",
  "oldlace",
  "olivedrab",
  "orangered",
  "orchid",
  "palegoldenrod",
  "palegreen",
  "paleturquoise",
  "palevioletred",
  "papayawhip",
  "peachpuff",
  "peru",
  "pink",
  "plum",
  "powderblue",
  "rebeccapurple",
  "rosybrown",
  "royalblue",
  "saddlebrown",
  "salmon",
  "sandybrown",
  "seagreen",
  "seashell",
  "sienna",
  "skyblue",
  "slateblue",
  "slategray",
  "slategrey",
  "snow",
  "springgreen",
  "steelblue",
  "tan",
  "thistle",
  "tomato",
  "transparent",
  "turquoise",
  "violet",
  "wheat",
  "whitesmoke",
  "yellowgreen",
]);

// ── Helpers ───────────────────────────────────────────────────────────────────

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

// ── Main converter ────────────────────────────────────────────────────────────
//
// Processing order matters. Block-level results are stashed behind stable
// placeholders (\x02N\x03) so inline passes never clobber them.

function markdownToHtml(src) {
  // ── 0. Normalise line endings ─────────────────────────────────────────────
  let md = src.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  // ── Placeholder store ─────────────────────────────────────────────────────
  const blocks = [];
  function stash(html) {
    blocks.push(html);
    return `\x02${blocks.length - 1}\x03`;
  }
  function unstash(s) {
    let prev;
    do {
      prev = s;
      s = s.replace(/\x02(\d+)\x03/g, (_, i) => blocks[Number(i)] ?? "");
    } while (s !== prev);
    return s;
  }

  // ── Inline rule runner (used for headings, list items, blockquotes, etc.) ──
  function applyInline(s) {
    // Inline code  `code`
    s = s.replace(/`([^`\n]+)`/g, (_, c) =>
      stash(`<code>${escapeHtml(c)}</code>`),
    );
    // Spoiler  !>text
    s = s.replace(
      /!>(.+)/g,
      (_, t) => `<span class="spoiler">${t.trim()}</span>`,
    );
    // Underline  !~ opts; text ~!
    s = s.replace(/!~([^~]*?)~!/g, (_, inner) => {
      const semiIdx = inner.lastIndexOf(";");
      let opts = "",
        text = inner;
      if (semiIdx !== -1) {
        opts = inner.slice(0, semiIdx + 1);
        text = inner.slice(semiIdx + 1);
      }
      const parts = opts ? opts.replace(/;$/, "").split(";") : [];
      const [color = "", ulStyle = "", ulType = "", thickness = ""] = parts.map(
        (p) => p.trim(),
      );
      let css = "text-decoration:underline;";
      if (ulType && ulType !== "default")
        css = `text-decoration:${escapeHtml(ulType)};`;
      if (ulStyle && ulStyle !== "default")
        css += `text-decoration-style:${escapeHtml(ulStyle)};`;
      if (color && color !== "default")
        css += `text-decoration-color:${escapeHtml(color)};`;
      if (thickness && thickness !== "default" && /^\d+$/.test(thickness))
        css += `text-decoration-thickness:${Number(thickness)}px;`;
      if (color && color !== "default" && !ulType)
        css += `color:${escapeHtml(color)};`;
      return `<span style="${css}">${text.trim()}</span>`;
    });
    // Colored text  %name% text %%  /  %#hex% text %%
    s = s.replace(
      /%([#a-zA-Z][a-zA-Z0-9]*)?%([\s\S]*?)%%/g,
      (match, color, text) => {
        if (!color) return match;
        if (color.startsWith("#")) {
          if (
            !/^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3}(?:[0-9a-fA-F]{2})?)?$/.test(
              color,
            )
          )
            return match;
          return `<span style="color:${color}">${text}</span>`;
        }
        if (CSS_NAMED_COLORS.has(color.toLowerCase()))
          return `<span style="color:${color.toLowerCase()}">${text}</span>`;
        return match;
      },
    );
    // Highlight  ==text==
    s = s.replace(/==(.+?)==/g, "<mark>$1</mark>");
    // Bold + Italic
    s = s.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>");
    s = s.replace(/___(.+?)___/g, "<strong><em>$1</em></strong>");
    // Bold
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/__(.+?)__/g, "<strong>$1</strong>");
    // Italic
    s = s.replace(/\*([^*\n]+?)\*/g, "<em>$1</em>");
    s = s.replace(/_([^_\n]+?)_/g, "<em>$1</em>");
    // Strikethrough
    s = s.replace(/~~(.+?)~~/g, "<del>$1</del>");
    // Images
    s = s.replace(
      /!\[([^\]]*)\]\(([^)"]+?)(?:\s+"([^"]*?)")?\)(?:\{(\d+[a-z%]*):?(\d+[a-z%]*)\})?/g,
      (_, alt, src, title, w, h) => {
        let floatCss = "";
        const floatMatch = src.match(/#(left|right)$/);
        if (floatMatch) {
          floatCss = `float:${floatMatch[1]};margin:0 12px 12px 0;`;
          src = src.replace(/#(left|right)$/, "");
        }
        let style = floatCss;
        if (w) style += `width:${/\D/.test(w) ? w : w + "px"};`;
        if (h) style += `height:${/\D/.test(h) ? h : h + "px"};`;
        return (
          `<img alt="${escapeHtml(alt)}" src="${escapeHtml(src)}"` +
          (title ? ` title="${escapeHtml(title)}"` : "") +
          (style ? ` style="${style}"` : "") +
          ">"
        );
      },
    );
    // Links
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    // Autolinks
    s = s.replace(
      /(?<!href="|src=")(https?:\/\/[^\s<>"']+)/g,
      (url) => `<a href="${url}">${url}</a>`,
    );
    return s;
  }

  // ── 1. Rentry comments  [//]: (text)  → strip ────────────────────────────
  md = md.replace(/^\[\/{2}\]:\s*\([^)]*\)\s*$/gm, "");

  // ── 2. Backslash escapes ──────────────────────────────────────────────────
  const ESC_MAP = {};
  md = md.replace(/\\([*_`~\[\]()#!|\-+.\\>{}])/g, (_, ch) => {
    const key = `\x02esc${ch.codePointAt(0)}\x03`;
    ESC_MAP[key] = ch;
    return key;
  });

  // ── 3. Fenced code blocks ─────────────────────────────────────────────────
  md = md.replace(
    /^(`{3,}|~{3,})([\w+-]*)[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm,
    (_, _fence, lang, code) => {
      const esc = escapeHtml(code.replace(/\n$/, ""));
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      return stash(`<pre><code${cls}>${esc}</code></pre>`);
    },
  );

  // ── 4. Rentry admonitions  !!! type [title]\n    body ────────────────────
  md = md.replace(
    /^!!![ \t]+(\w+)(?:[ \t]+(.+))?\n((?:(?:[ \t]{4}|\t).+\n?)*)/gm,
    (_, type, title, body) => {
      const t = type.toLowerCase();
      const safeType = escapeHtml(t);
      const safeTitle = title ? unstash(applyInline(title.trim())) : "";
      // Recurse so all block- and inline-level rules work inside admonitions
      const dedented = body.replace(/^(?:[ \t]{4}|\t)/gm, "");
      const bodyHtml = markdownToHtml(dedented);
      const titleHtml = safeTitle
        ? `<div class="admonition-title">${safeTitle}</div>`
        : "";
      return (
        stash(
          `<div class="admonition admonition-${safeType}">${titleHtml}` +
            `<div class="admonition-body">${bodyHtml}</div></div>`,
        ) + "\n"
      );
    },
  );

  // ── 5. Tables (line-by-line scanner) ─────────────────────────────────────
  {
    const lines = md.split("\n");
    const out = [];
    let i = 0;

    function parseSepRow(line) {
      const t = line.trim();
      if (!/^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/.test(t)) return null;
      return t
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => {
          c = c.trim();
          if (/^:.*:$/.test(c)) return "center";
          if (/^:/.test(c)) return "left";
          if (/:$/.test(c)) return "right";
          return "";
        });
    }

    function parseCells(line) {
      return line
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim().replace(/\\n/g, "<br>"));
    }

    while (i < lines.length) {
      const aligns = i + 1 < lines.length ? parseSepRow(lines[i + 1]) : null;
      if (aligns !== null && lines[i].includes("|")) {
        const headers = parseCells(lines[i]);
        const thead =
          "<thead><tr>" +
          headers
            .map((h, j) => {
              const a = aligns[j] ? ` style="text-align:${aligns[j]}"` : "";
              return `<th${a}>${h}</th>`;
            })
            .join("") +
          "</tr></thead>";

        let bodyHtml = "<tbody>";
        i += 2;
        while (i < lines.length && lines[i].includes("|")) {
          const cells = parseCells(lines[i]);
          bodyHtml +=
            "<tr>" +
            cells
              .map((c, j) => {
                const a = aligns[j] ? ` style="text-align:${aligns[j]}"` : "";
                return `<td${a}>${c}</td>`;
              })
              .join("") +
            "</tr>";
          i++;
        }
        bodyHtml += "</tbody>";
        out.push(stash(`<table>${thead}${bodyHtml}</table>`));
      } else {
        out.push(lines[i]);
        i++;
      }
    }
    md = out.join("\n");
  }

  // ── 6. Setext headings ────────────────────────────────────────────────────
  md = md.replace(/^(.+)\n={3,}[ \t]*$/gm, (_, t) => {
    const inner = applyInline(t.trim());
    return stash(
      `<h1 style="text-align:center" id="${slugify(t.trim())}">${inner}</h1>`,
    );
  });
  md = md.replace(/^(.+)\n-{3,}[ \t]*$/gm, (_, t) => {
    const inner = applyInline(t.trim());
    return stash(`<h2 id="${slugify(t.trim())}">${inner}</h2>`);
  });

  // ── 7. ATX headings ───────────────────────────────────────────────────────
  for (let lvl = 6; lvl >= 1; lvl--) {
    const hashes = "#".repeat(lvl);
    md = md.replace(
      new RegExp(`^${hashes} (.+?)(?:\\s+#+)?$`, "gm"),
      (_, t) => {
        const inner = applyInline(t.trim());
        const centerStyle = lvl === 1 ? ` style="text-align:center"` : "";
        return stash(
          `<h${lvl}${centerStyle} id="${slugify(t.trim())}">${inner}</h${lvl}>`,
        );
      },
    );
  }

  // ── 8. Rentry alignment  -> text <-  /  -> text -> ───────────────────────
  md = md.replace(/^->\s+(.+?)\s+<-\s*$/gm, (_, t) =>
    stash(`<div style="text-align:center">${applyInline(t)}</div>`),
  );
  md = md.replace(/^->\s+(.+?)\s+->\s*$/gm, (_, t) =>
    stash(`<div style="text-align:right">${applyInline(t)}</div>`),
  );

  // ── 9. Horizontal rules ───────────────────────────────────────────────────
  // Ensure HR lines are surrounded by blank lines so they become their own block
  md = md.replace(/^([ \t]*([*\-_])\2{2,}[ \t]*)$/gm, "\n$1\n");
  md = md.replace(/^[ \t]*([*\-_])\1{2,}[ \t]*$/gm, () => stash("<hr>"));

  // ── 10. Blockquotes (nested) ──────────────────────────────────────────────
  function processBlockquotes(text) {
    let prev;
    do {
      prev = text;
      text = text.replace(/((?:^>+[ \t]?.+(?:\n|$))+)/gm, (block) => {
        const inner = block.replace(/^>[ \t]?/gm, "").trimEnd();
        // Apply inline rules to each line of the blockquote content
        const inlined = inner
          .split("\n")
          .map((line) => applyInline(line))
          .join("\n");
        return stash(`<blockquote>${inlined}</blockquote>`);
      });
    } while (text !== prev);
    return text;
  }
  md = processBlockquotes(md);

  // ── 11. Lists (nested + task checkboxes) ─────────────────────────────────
  function buildList(lines, baseIndent, ordered) {
    const tag = ordered ? "ol" : "ul";
    let html = `<${tag}>\n`;
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const indentMatch = line.match(/^([ \t]*)/);
      const indent = indentMatch ? indentMatch[1].length : 0;
      if (indent < baseIndent) break;

      const ulMatch = line.match(/^[ \t]*[-*+][ \t]+(.*)/);
      const olMatch = line.match(/^[ \t]*\d+\.[ \t]+(.*)/);
      const match = ulMatch || olMatch;
      if (!match) {
        i++;
        continue;
      }

      let content = match[1];

      const taskMatch = content.match(/^\[([ xX])\][ \t]+(.*)/);
      if (taskMatch) {
        const checked = taskMatch[1].toLowerCase() === "x" ? " checked" : "";
        content = `<input type="checkbox"${checked} disabled> ${applyInline(taskMatch[2])}`;
      } else {
        content = applyInline(content);
      }

      let j = i + 1;
      while (j < lines.length) {
        const ni = (lines[j].match(/^([ \t]*)/) || ["", ""])[1].length;
        if (ni <= indent) break;
        j++;
      }

      if (j > i + 1) {
        const subLines = lines.slice(i + 1, j);
        const subIndent = (subLines[0].match(/^([ \t]*)/) || ["", ""])[1]
          .length;
        const subOrd = /^[ \t]*\d+\./.test(subLines[0]);
        html += `<li>${content}\n${buildList(subLines, subIndent, subOrd)}</li>\n`;
        i = j;
      } else {
        html += `<li>${content}</li>\n`;
        i++;
      }
    }
    return html + `</${tag}>\n`;
  }

  md = md.replace(
    /((?:^[ \t]*(?:[-*+]|\d+\.)[ \t]+.+(?:\n|$))+)/gm,
    (block) => {
      const lines = block.trimEnd().split("\n");
      const firstIndent = (lines[0].match(/^([ \t]*)/) || ["", ""])[1].length;
      const ordered = /^[ \t]*\d+\./.test(lines[0]);
      return stash(buildList(lines, firstIndent, ordered));
    },
  );

  // ── 12. [TOC] / [TOC2–6] ─────────────────────────────────────────────────
  md = md.replace(/^\[TOC([2-6]?)\][ \t]*$/gim, (_, minLvl) => {
    const start = minLvl ? Number(minLvl) : 1;
    const headingRe = /<h([1-6])(?:[^>]*)>([\s\S]*?)<\/h[1-6]>/g;
    const toc = [];
    // Collect stash indices in document order from current md
    const tokenRe = /\x02(\d+)\x03/g;
    let tok;
    while ((tok = tokenRe.exec(md)) !== null) {
      const blockHtml = blocks[Number(tok[1])];
      if (!blockHtml) continue;
      const hm = blockHtml.match(/^<h([1-6])(?:[^>]*)>([\s\S]*?)<\/h[1-6]>$/);
      if (!hm) continue;
      const lvl = Number(hm[1]);
      if (lvl < start) continue;
      const text = hm[2].replace(/<[^>]+>/g, "");
      toc.push({ lvl, text, id: slugify(text) });
    }
    if (!toc.length) return "";

    let tocHtml = '<nav class="toc"><ul>\n';
    let prevLvl = toc[0].lvl;
    for (const { lvl, text, id } of toc) {
      if (lvl > prevLvl) tocHtml += "<ul>\n";
      else if (lvl < prevLvl) tocHtml += "</ul>\n";
      tocHtml += `<li><a href="#${id}">${escapeHtml(text)}</a></li>\n`;
      prevLvl = lvl;
    }
    return stash(tocHtml + "</ul></nav>");
  });

  // ── 13–25. Inline rules on remaining (non-stashed) text ──────────────────
  // ── 23. Rentry float-clear  !; ───────────────────────────────────────────
  md = md.replace(/^!;[ \t]*$/gm, () =>
    stash('<div style="clear:both"></div>'),
  );
  md = applyInline(md);

  // ── 26. Paragraphs ───────────────────────────────────────────────────────
  const BLOCK_TAGS = [
    "<h1",
    "<h2",
    "<h3",
    "<h4",
    "<h5",
    "<h6",
    "<ul",
    "<ol",
    "<li",
    "<blockquote",
    "<pre",
    "<hr",
    "<table",
    "<div",
    "<nav",
    "<img",
    "\x02",
  ];
  md = md
    .split(/\n{2,}/)
    .map((chunk) => {
      const t = chunk.trim();
      if (!t) return "";
      if (BLOCK_TAGS.some((tag) => t.startsWith(tag))) return t;
      return `<p>${t.replace(/\n/g, "<br>")}</p>`;
    })
    .filter(Boolean)
    .join("\n");

  // ── 27. Restore ──────────────────────────────────────────────────────────
  md = unstash(md);
  for (const [key, ch] of Object.entries(ESC_MAP)) md = md.split(key).join(ch);

  return md;
}

// ── Standalone preview document ───────────────────────────────────────────────
// Returns a complete HTML document string suitable for iframe srcdoc.

function markdownPreviewHtml(src) {
  const body = markdownToHtml(src);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 16px;
    background: #0d0d0d; color: #e8e8e8;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 14px; line-height: 1.6;
  }
  pre {
    background: #161616; border: 1px solid #2a2a2a;
    padding: 16px; overflow: auto;
    font-family: 'Cascadia Code','Fira Code','Consolas',monospace;
    font-size: 13px; line-height: 1.5;
    margin: 0; white-space: pre-wrap; word-break: break-all;
  }
  code {
    font-family: 'Cascadia Code','Fira Code','Consolas',monospace;
    background: #1e1e1e; padding: 2px 5px; border-radius: 3px; font-size: 0.9em;
  }
  pre code { background: none; padding: 0; border-radius: 0; }
  h1,h2,h3,h4,h5,h6 { margin-top:1.2em; margin-bottom:0.4em; color:#e8e8e8; font-weight:600; }
  h1 { font-size:1.8em; border-bottom:1px solid #2a2a2a; padding-bottom:0.3em; }
  h2 { font-size:1.4em; border-bottom:1px solid #2a2a2a; padding-bottom:0.2em; }
  a { color:#4f8ef7; } a:hover { color:#6ba3ff; }
  blockquote { border-left:3px solid #4f8ef7; margin:0; padding-left:16px; color:#888; }
  ul,ol { padding-left:1.5em; } li { margin:0.2em 0; }
  hr { border:none; border-top:1px solid #2a2a2a; margin:1.5em 0; }
  img { max-width:100%; }
  del { color:#888; }
  p { margin:0.6em 0; }
  table { border-collapse:collapse; width:100%; }
  th,td { border:1px solid #2a2a2a; padding:8px 12px; text-align:left; }
  th { background:#161616; }

  /* ==mark== */
  mark { background:#ffeb3b; color:#111; padding:0 2px; border-radius:2px; }

  /* !>spoiler */
  .spoiler {
    background:#333; color:transparent; border-radius:2px;
    cursor:pointer; user-select:none;
    transition:color 200ms,background 200ms; padding:0 3px;
  }
  .spoiler:hover, .spoiler.revealed { background:#2a2a2a; color:#e8e8e8; }

  /* !!! admonitions */
  .admonition {
    border-left:4px solid #4f8ef7; background:#161616;
    padding:10px 14px; margin:1em 0; border-radius:0 3px 3px 0;
  }
  .admonition-title {
    font-weight:600; margin-bottom:4px; font-size:0.9em;
    text-transform:uppercase; letter-spacing:0.04em; color:#4f8ef7;
  }
  .admonition-body { color:#c8c8c8; font-size:0.95em; }
  .admonition-info    { border-color:#4f8ef7; }
  .admonition-info    .admonition-title { color:#4f8ef7; }
  .admonition-note    { border-color:#888; }
  .admonition-note    .admonition-title { color:#aaa; }
  .admonition-warning { border-color:#f0c060; }
  .admonition-warning .admonition-title { color:#f0c060; }
  .admonition-danger  { border-color:#e05c5c; }
  .admonition-danger  .admonition-title { color:#e05c5c; }
  .admonition-greentext { border-color:#4caf50; background:#0d1f0e; }
  .admonition-greentext .admonition-title { color:#4caf50; }

  /* task list checkboxes */
  input[type="checkbox"] { accent-color:#4f8ef7; margin-right:5px; cursor:default; }

  /* [TOC] */
  .toc {
    background:#161616; border:1px solid #2a2a2a;
    padding:12px 16px; margin:1em 0; display:inline-block; min-width:200px;
  }
  .toc ul { margin:0; padding-left:1.2em; list-style:disc; }
  .toc > ul { padding-left:0; list-style:none; }
  .toc li { margin:3px 0; font-size:0.9em; }
  .toc a { color:#4f8ef7; text-decoration:none; }
  .toc a:hover { text-decoration:underline; }

  /* float clear */
  [style*="clear:both"] { display:block; }
</style>
</head>
<body>
${body}
<script>
  document.querySelectorAll('.spoiler').forEach(function(el){
    el.addEventListener('click', function(){ el.classList.toggle('revealed'); });
  });
  // Intercept all anchor clicks: hash-only links scroll in-page; all others are
  // blocked entirely to prevent the srcdoc iframe from navigating away (which
  // would clone the preview content and loop forever).
  document.addEventListener('click', function(e) {
    var a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    var href = a.getAttribute('href') || '';
    if (href.startsWith('#') && href.length > 1) {
      var target = document.getElementById(href.slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }
  });
</script>
</body>
</html>`;
}
