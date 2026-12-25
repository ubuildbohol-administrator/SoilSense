# Soil Health Analyzer

Upload or take a photo of soil and get an AI estimate of its type, health score, pH, N-P-K levels, crops to try and ways to improve it. Readings are estimates, not lab results.

## How it works

1. `scan.html` shrinks the photo in the browser and sends it to `/api/analyze`.
2. `api/analyze.js` (a Vercel function) asks Google's Gemini API for a reading, checks the answer and returns it. If one free model fails or takes over 4 seconds, it also asks the next of four and uses the first good answer. All four have a free tier.
3. The reading, photo and notes are saved in the visitor's browser (IndexedDB). `history.html` lists them.

`vercel.json` gives the pages clean addresses (`/scan`, `/history`, `/tips`), redirects `/analyzer` and sets caching.

There is no database, build step or npm dependency.

## Setup

1. Create a free key at https://aistudio.google.com/apikey.
2. Add it to Vercel as `GEMINI_API_KEY`: `vercel env add GEMINI_API_KEY production`.
3. Deploy: `vercel --prod`.

To run locally, copy `.env.example` to `.env.local`, add the key and run `vercel dev`.

On Gemini's free tier, Google may use submitted photos to improve its products. The scan page says so.

## Files

| Path | What it is |
|---|---|
| `index.html`, `scan.html`, `history.html`, `tips.html` | Pages |
| `assets/css/site.css` | Design tokens and shared styles |
| `assets/css/landing.css`, `assets/js/landing.js`, `assets/js/soil.js` | Landing page: dig-down layers, scanner demo, pH slider, drawn soil textures |
| `assets/js/readings.js` | Saved readings and the report view |
| `api/analyze.js` | AI endpoint |
| `test/` | `npm test` |
