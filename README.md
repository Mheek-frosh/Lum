# codewithmike

Freelance software developer site for shipping websites, web apps, and product interfaces.

## Run locally

```bash
npm start
```

Then open `http://127.0.0.1:4173`.

No package installation or build step is required. The project uses a small built-in Node static server, Google Onest, local project assets, and Lenis from its pinned CDN module. If that CDN is blocked, the interaction layer falls back gracefully so the page and navigation remain usable.

## Project structure

```
Lum/
├── index.html              # Entry HTML
├── public/
│   └── assets/
│       └── images/         # Static images served at /assets/images/*
├── src/
│   ├── css/
│   │   └── styles.css      # Layout, responsive design, and motion
│   └── js/
│       └── app.js          # Loader, liquid reveal, carousel, overlays, form
├── server.mjs              # Local development server
└── package.json
```
