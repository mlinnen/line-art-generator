# Ink & Paper — Printable Coloring Page Studio

An installable Progressive Web App (PWA) that turns text descriptions or uploaded photos into crisp, flat **2D printable coloring book pages** ready for home printers.

## Features

- **Text & Image-to-Line-Art**: Create coloring pages from a text prompt, an uploaded photo/sketch, or both together.
- **8 Curated Ink Styles**:
  - Bold & Easy Kids
  - Classic Coloring Book
  - Kawaii Cute
  - Mandala & Zentangle
  - Stained Glass
  - Whimsical Storybook
  - Botanical Field Guide
  - Dynamic Comic & Manga
- **Print-Ready 2D Page Formatting**:
  - Physical page presets: US Letter (Portrait & Landscape), A4 (Portrait & Landscape), and Square (8 × 8 in).
  - Live **Pure Black & White Ink Cleanup** with adjustable line crispness threshold to remove faint gray tints before printing.
  - Optional Single or Double coloring-book frame borders and printable bottom page title.
  - Direct browser printing (`window.print()` with zero UI chrome), **PNG**, and true-to-scale **PDF** download.
- **Offline PWA Support**: Install directly to your phone, tablet, or desktop. Generated full-resolution sheets are cached locally in IndexedDB for offline viewing and reprinting.
- **Google Sign-In & Approved Access List**: Users sign in with Google. Generation is restricted to an admin-managed email allowlist (`mike.linnen@gmail.com` bootstrapped as administrator, with an in-app **Access List** manager).

## Architecture

- **Frontend (`src/`, `public/`)**: React 19 + Vite + TypeScript + Vanilla CSS PWA hosted on GitHub Pages (`https://mlinnen.github.io/line-art-generator/`).
- **Backend (`backend/`)**: Lightweight Express API deployed on Google Cloud Run (`line-art-backend` in `us-east1`). Verifies Firebase Google ID tokens and the Firestore email allowlist, then invokes **Nano Banana 3 (`gemini-nano-banana-3`)** via Google Cloud's Gemini platform using a dedicated least-privilege service account (no stored API keys).
- **Database & Auth**: Firebase Auth (Google Sign-In) + named Firestore Enterprise database (`line-art-generator-db`) storing generation metadata and the server-managed email allowlist, secured by `firestore.rules`.

## Local Development

```bash
# Install and run frontend
npm install
npm run dev

# Install and run backend (requires ADC + access to gen-lang-client-0643789999)
cd backend
npm install
npm start
```

## Managing the Access List

Sign in as an administrator (`mike.linnen@gmail.com`) and click **Access List** in the top bar to add or remove approved Google email addresses.

## Security Rules

Prototype rules live in [`firestore.rules`](./firestore.rules) and match [`firebase-blueprint.json`](./firebase-blueprint.json). Review and adjust them before sharing broadly.
