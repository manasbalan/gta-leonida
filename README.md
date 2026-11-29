# Grand Theft Auto VI: Leonida

A 3D open-world action adventure built for mobile browsers, PWAs, Android APKs, and desktop PCs with Three.js and procedural Web Audio.

---

## 🌐 Launch Live on the Web (GitHub Pages)

Every push to the `main` branch automatically publishes the live game via [`.github/workflows/deploy-web.yml`](.github/workflows/deploy-web.yml):

1. Push this project to your GitHub repository (`main` branch):
   ```bash
   git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO_NAME>.git
   git push -u origin main
   ```
2. On GitHub, open your repository **Settings -> Pages**.
3. Under **Build and deployment -> Source**, select **GitHub Actions**.
4. Wait ~30 seconds for **Deploy Web Game to GitHub Pages** in the **Actions** tab to turn green, then open your live URL:
   `https://<YOUR_USERNAME>.github.io/<YOUR_REPO_NAME>/`
5. Any future `git commit` + `git push` updates both the live web URL and your Android APK build automatically (Network-First Service Worker in `sw.js` ensures browsers fetch new updates on reload).

---

## 📦 Repository Contents

| File / Directory | Purpose |
| :--- | :--- |
| `index.html`, `three.min.js`, `js/` | Main 3D engine, physics, vehicles/aircraft, ocean swimming, Minecraft transition, & GTA VI Leonida story |
| `manifest.json`, `sw.js` | Subpath-safe PWA manifest & Network-First Service Worker (`Add to Home Screen` offline support) |
| `icon-192.png`, `icon-512.png`, `gta_logo.png`, `screenshot1.png`, `screenshot2.png` | Launcher icons, logo & preview screenshots |
| `pricedown.otf`, `rage.ttf`, `menu_sound.mp3`, `police_catch.mp3` | Fonts & audio assets |
| `.github/workflows/deploy-web.yml` | **Web Hosting**: Auto-deploys clean static web build to GitHub Pages |
| `.github/workflows/build-apk.yml` | **Android CI/CD**: Auto-builds installable Android `.apk` via Capacitor |
| `server.py`, `play.bat` | Local HTTP/1.1 test launcher (`python server.py`) |

---

## 🕹️ Key Features & Controls

* **Mobile Touch First + Simultaneous Multi-Touch**: Left virtual joystick, simultaneous 360° camera look drag, and Hold & Drag Weapon Exchange wheel (`👊`).
* **3-Act Experience**:
  * **Act 1**: Vice District intro with Day/Evening/Night sky transitions and Evening Minecraft Creeper blast.
  * **Act 2**: Interactive 30-second Minecraft Voxel Realm (mine blocks, place blocks, ignite TNT), dropping straight out the bottom into the open sky.
  * **Act 3**: Parachute sky-drop into **GTA VI Leonida** (Vice City, Vice Beach, Port Gellhorn, Ambrosia, The Everglades, Grassrivers, Mount Kalaga, Leonida Keys) with realistic 3D ocean swimming, cars, bikes, planes, Rhino Tank, Save/Load, and an 8-chapter campaign.
