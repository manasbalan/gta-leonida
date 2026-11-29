# Grand Theft Auto VI: Leonida (Web Edition)

Pure 3D WebGL / PWA open-world web game built with Three.js and Web Audio API.

## 🌐 Play Live on the Web (GitHub Pages)

- **Already live under `/gta/` (branch mode):**
  `https://manasbalan.github.io/gta-leonida/gta/`
- **Root URL (`https://manasbalan.github.io/gta-leonida/`):**
  1. Open **Settings -> Pages** on GitHub.
  2. Under **Build and deployment -> Source**, switch from **Deploy from a branch** to **GitHub Actions**.
  3. Re-run **Deploy Web Game to GitHub Pages** in the **Actions** tab (or push any commit to `main`).

## 📁 Repository Layout
- `.github/workflows/deploy-web.yml` — Automated GitHub Pages deployment workflow
- `gta/` — Static web game (`index.html`, `js/`, `three.min.js`, `manifest.json`, `sw.js`, fonts, icons, audio, and local dev launcher `server.py`)

## 💻 Play Locally on PC
```bash
cd gta
python server.py
```
