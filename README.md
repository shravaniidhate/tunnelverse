# TunnelVerse (Editable Clone)

An editable, modular clone of **TunnelVerse** (`SanketSalviNITK/tunnelverse-demo`), reconstructed into clean ES Modules, editable CSS tokens, and structured JSON datasets—with zero build tools or external runtime dependencies required.

## Quick Start (Windows)

Run the included zero-dependency local server from this folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\server.ps1
```

Then open **http://localhost:4173/** in your browser.

---

## How to Edit & Modify Everything

1. **Curriculum, Users, 3D Models, Scenarios, Quizzes & Text (`data/*.json`)**:
   - `data/paths.json` — Learning paths (`jumbo-operator`, `site-engineer-drill-and-blast`, `shift-supervisor`, `student-foundations`) & module prerequisites
   - `data/modules.json` — All modules, 110 lessons, steps (`text`, `video`, `model3d`, `check`)
   - `data/assessments.json` — Final assessments & question banks (`single`, `multiple`, `ordering`, `numeric`, `hotspot`, `label3d`)
   - `data/scenarios.json` — 10 branching site decision scenarios
   - `data/models.json` — 8 3D equipment/method models, clickable part descriptions, animations, fallback frames
   - `data/photos.json` — Site photo library & Wikimedia Commons credits
   - `data/demo.json` — Demo organisations, teams, projects, users, crew & seed progress
   - `data/i18n.json` — All UI strings & labels
   - `data/gamification.json` — XP rules, levels & badge definitions

2. **Live In-Browser Content Studio (`/studio`)**:
   - Open `/studio` in the app to edit lessons, steps, scenarios, paths, 3D model labels, and assessment banks directly in the UI.
   - Click **Export current JSON** to download updated `.json` files, or **Save all to `data/*.json`** (enabled automatically when running `server.ps1`).

3. **Design & Branding (`styles/tokens.css`, `styles/custom.css`, `src/config.js`)**:
   - Edit `styles/tokens.css` to change colors (`--color-accent`, `--color-bg`, `--color-surface`), fonts, or spacing.
   - Edit `src/config.js` to rename the platform, adjust storage keys, or toggle demo mode.

4. **Pages & Components (`src/pages/`, `src/components/`)**:
   - All 40 routes are plain ES modules with zero compilation step—edit any file and refresh your browser.

---

## Disclaimer

All lesson content and placeholder 3D models come from the `tunnelverse-demo` pilot repository (`SOURCES.md`) for demonstration and training prototyping only.
