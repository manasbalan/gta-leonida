# Grand Theft Auto VI: Leonida

Clean repository layout with just two folders:

- `.github/workflows/` — automated **GitHub Pages** web hosting (`deploy-web.yml`) and **Android APK** build (`build-apk.yml`)
- `gta/` — full 3D open-world game (`index.html`, `js/`, `three.min.js`, `manifest.json`, `sw.js`, fonts, icons, audio, local launcher `server.py` / `play.bat`, and Android icons `android_res/`)

## 🌐 Launch Live on GitHub Pages
1. Push `main` to GitHub.
2. Enable **Settings -> Pages -> Source: GitHub Actions**.
3. Open **Actions -> Deploy Web Game to GitHub Pages** for your live `https://<username>.github.io/<repo>/` URL.

## 💻 Play Locally on PC
Run `gta/play.bat` or `python gta/server.py` inside `gta/`.
