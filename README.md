# code-sandbox

A minimal, browser-based code snippet sandbox with a live preview. Write HTML, CSS, JavaScript, or Markdown in the editor and see the result rendered instantly in a side-by-side preview panel.

## Features

- **Three modes**
  - **HTML** — write a full HTML document and preview it directly.
  - **HTML + CSS + JS** — three split editor panes (HTML, CSS, JS) that are assembled and rendered together.
  - **Markdown** — a custom renderer that supports GitHub Markdown, Rentry extensions (colored text, admonitions, spoilers, alignment), task lists, tables, and fenced code blocks.
- **Monaco Editor** — the same editor engine that powers VS Code, with syntax highlighting, IntelliSense, and smooth cursor behavior.
- **Live preview** — an auto-run mode re-renders the output as you type.

## Requirements

- Node.js 18 or later

## Getting Started

1. Clone the repository and install dependencies:

```
git clone https://github.com/norenaboi/code-sandbox
cd code-sandbox
npm install
```

2. Optionally create a `.env` file to override the default port:

```
PORT=8080
```

3. Start the server:

```
# Production
npm start

# Development (auto-restarts on file changes)
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
code-sandbox/
├── public/
│   ├── css/
│   │   ├── main.css          # Global styles (layout, navbar, status bar)
│   │   └── settings.css      # Settings page styles
│   ├── js/
│   │   ├── main.js           # Editor initialization, run logic, resizers
│   │   ├── markdown.js       # Custom Markdown renderer
│   │   └── settings.js       # Settings page logic
│   ├── index.html            # Main sandbox page
│   └── settings.html         # Settings page
├── server.js                 # Express server (static files, /run, /api/settings)
├── package.json
└── .env                      # Optional — PORT override
```

## License

See [LICENSE](LICENSE).
