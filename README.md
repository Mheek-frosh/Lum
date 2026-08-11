# CodeMike

A complete, responsive CodeMike design and engineering studio website.

## Run locally

```bash
npm start
```

Then open `http://127.0.0.1:4173`.

No package installation or build step is required. The project uses a small built-in Node static server, separate HTML/CSS/JavaScript source files, Google Onest, the two supplied hero assets, and Lenis from its pinned CDN module. If that CDN is blocked, the interaction layer falls back gracefully so the page and navigation remain usable.

## Project structure

- `index.html` — semantic page structure and content
- `styles.css` — adaptive layout, responsive design, and motion
- `app.js` — loader, liquid reveal, carousel, overlays, form, clock, and scroll effects
- `server.mjs` — dependency-free local development server
