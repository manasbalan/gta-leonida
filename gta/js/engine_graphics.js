/* ============================================================================
   VICE LEONIDA: HIGH-SPEC RENDERER, PROCEDURAL TEXTURES, DYNAMIC SKY/CLOUDS,
   DAY/EVENING/NIGHT CYCLE, AND TERRAIN/GRAVITY/CAMERA COLLISION ENGINE
   ============================================================================ */

(function (global) {
  'use strict';

  // --- PROCEDURAL HIGH-RES TEXTURE FACTORY ---
  const TexFactory = {
    _cache: {},

    _makeCanvas(w, h, drawFn, pixelArt = false) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      drawFn(ctx, w, h);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      if (pixelArt) {
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
      } else {
        tex.anisotropy = 4;
      }
      return tex;
    },

    asphalt(lanes = 2) {
      const key = 'asphalt_' + lanes;
      if (this._cache[key]) return this._cache[key];
      return (this._cache[key] = this._makeCanvas(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#2c3038';
        ctx.fillRect(0, 0, w, h);
        // Subtle asphalt grain
        for (let i = 0; i < 1800; i++) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          const v = 35 + Math.floor(Math.random() * 32);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
          ctx.fillRect(x, y, 2, 2);
        }
        // Curb edge borders
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(0, 0, 8, h);
        ctx.fillRect(w - 8, 0, 8, h);
        // Double yellow center line
        ctx.fillStyle = '#facc15';
        ctx.fillRect(w / 2 - 5, 0, 3, h);
        ctx.fillRect(w / 2 + 2, 0, 3, h);
        // Dashed lane dividers if 4-lane
        if (lanes >= 4) {
          ctx.fillStyle = '#e5e7eb';
          for (let y = 10; y < h; y += 44) {
            ctx.fillRect(w * 0.25, y, 3, 22);
            ctx.fillRect(w * 0.75, y, 3, 22);
          }
        }
      }));
    },

    grass() {
      if (this._cache.grass) return this._cache.grass;
      return (this._cache.grass = this._makeCanvas(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#2d6a36';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 2400; i++) {
          const g = 75 + Math.floor(Math.random() * 65);
          ctx.fillStyle = `rgb(${Math.floor(g * 0.45)}, ${g}, ${Math.floor(g * 0.52)})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 3, 4);
        }
      }));
    },

    sand() {
      if (this._cache.sand) return this._cache.sand;
      return (this._cache.sand = this._makeCanvas(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#e6c88a';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 1800; i++) {
          const v = 195 + Math.floor(Math.random() * 45);
          ctx.fillStyle = `rgb(${v}, ${v - 22}, ${v - 75})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
      }));
    },

    rock() {
      if (this._cache.rock) return this._cache.rock;
      return (this._cache.rock = this._makeCanvas(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#5c6066';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 900; i++) {
          const v = 65 + Math.floor(Math.random() * 65);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 6, 4);
        }
      }));
    },

    skyscraperFacade(tintHex = '#1e3a5f', accentHex = '#38bdf8') {
      const key = 'sky_' + tintHex + '_' + accentHex;
      if (this._cache[key]) return this._cache[key];
      return (this._cache[key] = this._makeCanvas(256, 512, (ctx, w, h) => {
        ctx.fillStyle = tintHex;
        ctx.fillRect(0, 0, w, h);

        const cols = 6;
        const rows = 16;
        const padX = 7;
        const padY = 6;
        const cellW = w / cols;
        const cellH = h / rows;

        for (let r = 0; r < rows; r++) {
          // Floor slab divider
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, r * cellH, w, 4);

          for (let c = 0; c < cols; c++) {
            const x = c * cellW + padX;
            const y = r * cellH + padY + 3;
            const ww = cellW - padX * 2;
            const wh = cellH - padY * 2;

            // Mix lit office rooms, cyan sky reflections, and dark rooms
            const rnd = ((r * 13 + c * 7) % 11);
            if (rnd < 3) {
              ctx.fillStyle = '#fef08a'; // Warm interior lights
            } else if (rnd === 5) {
              ctx.fillStyle = accentHex; // Neon studio accent
            } else {
              const g = ctx.createLinearGradient(x, y, x, y + wh);
              g.addColorStop(0, '#38bdf8');
              g.addColorStop(1, '#0c4a6e');
              ctx.fillStyle = g;
            }
            ctx.fillRect(x, y, ww, wh);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, ww, wh);
          }
        }
      }));
    },

    buildingFacade(wallHex = '#e2e8f0', trimHex = '#fb7185', accentHex = '#0ea5e9') {
      const key = 'bld_' + wallHex + '_' + trimHex + '_' + accentHex;
      if (this._cache[key]) return this._cache[key];
      return (this._cache[key] = this._makeCanvas(256, 256, (ctx, w, h) => {
        ctx.fillStyle = wallHex;
        ctx.fillRect(0, 0, w, h);

        // Plaster/brick micro-texture
        ctx.fillStyle = 'rgba(0,0,0,0.06)';
        for (let y = 0; y < h; y += 12) {
          ctx.fillRect(0, y, w, 1);
        }

        // Art-Deco / Commercial lower trim & upper cornice
        ctx.fillStyle = trimHex;
        ctx.fillRect(0, 0, w, 14);
        ctx.fillRect(0, h - 18, w, 18);

        // Framed windows in upper story & shopfronts below
        const cols = 4;
        const cellW = w / cols;
        for (let r = 0; r < 2; r++) {
          const rowY = r === 0 ? 34 : 112;
          for (let c = 0; c < cols; c++) {
            const x = c * cellW + 10;
            const ww = cellW - 20;
            const wh = 48;
            // Frame
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x - 3, rowY - 3, ww + 6, wh + 6);
            // Glass with reflection
            const grad = ctx.createLinearGradient(x, rowY, x + ww, rowY + wh);
            grad.addColorStop(0, '#93c5fd');
            grad.addColorStop(0.5, '#1e40af');
            grad.addColorStop(1, '#fef9c3');
            ctx.fillStyle = grad;
            ctx.fillRect(x, rowY, ww, wh);
            // Window sill
            ctx.fillStyle = accentHex;
            ctx.fillRect(x - 4, rowY + wh + 2, ww + 8, 5);
          }
        }

        // Ground floor wainscoting / panels
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.fillRect(10, 186, w - 20, 44);
      }));
    },

    signCanvas(line1, bgColor, fgColor, line2 = null) {
      return this._makeCanvas(512, 128, (ctx, w, h) => {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = fgColor;
        ctx.lineWidth = 6;
        ctx.strokeRect(5, 5, w - 10, h - 10);

        ctx.fillStyle = fgColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (line2) {
          ctx.font = '900 32px Arial, sans-serif';
          ctx.fillText(line1, w / 2, 44);
          ctx.font = 'bold 20px Arial, sans-serif';
          ctx.fillStyle = '#fef08a';
          ctx.fillText(line2, w / 2, 88);
        } else {
          ctx.font = '900 34px Arial, sans-serif';
          ctx.fillText(line1, w / 2, h / 2);
        }
      });
    },

    minecraftBlock(kind) {
      const key = 'mc_' + kind;
      if (this._cache[key]) return this._cache[key];
      return (this._cache[key] = this._makeCanvas(64, 64, (ctx, w, h) => {
        const px = 4;
        const drawNoise = (palette) => {
          for (let y = 0; y < h; y += px) {
            for (let x = 0; x < w; x += px) {
              ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
              ctx.fillRect(x, y, px, px);
            }
          }
        };
        if (kind === 'grass_top') {
          drawNoise(['#4ca634', '#55b83b', '#3e8c2a', '#62c445']);
        } else if (kind === 'grass_side') {
          drawNoise(['#79553a', '#6b4931', '#855f42', '#5b3c27']);
          for (let x = 0; x < w; x += px) {
            const drop = 16 + ((x * 7) % 12);
            for (let y = 0; y < drop; y += px) {
              ctx.fillStyle = (x + y) % 8 === 0 ? '#3e8c2a' : '#55b83b';
              ctx.fillRect(x, y, px, px);
            }
          }
        } else if (kind === 'dirt') {
          drawNoise(['#79553a', '#6b4931', '#855f42', '#5b3c27']);
        } else if (kind === 'stone' || kind === 'cobble') {
          drawNoise(['#787c82', '#686b70', '#8b9096', '#585b61']);
          if (kind === 'cobble') {
            ctx.strokeStyle = '#3f4247';
            ctx.lineWidth = 3;
            ctx.strokeRect(2, 2, 28, 28);
            ctx.strokeRect(32, 0, 30, 34);
            ctx.strokeRect(0, 32, 34, 30);
            ctx.strokeRect(34, 34, 28, 28);
          }
        } else if (kind === 'wood') {
          drawNoise(['#6b4827', '#593b1f', '#7a542f']);
          for (let x = 8; x < w; x += 14) {
            ctx.fillStyle = '#3e2712';
            ctx.fillRect(x, 0, 4, h);
          }
        } else if (kind === 'leaves') {
          drawNoise(['#2e7d32', '#388e3c', '#1b5e20', '#43a047']);
        } else if (kind === 'tnt') {
          ctx.fillStyle = '#c62828';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#fafafa';
          ctx.fillRect(0, 20, w, 24);
          ctx.fillStyle = '#111111';
          ctx.font = 'bold 18px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('TNT', w / 2, h / 2);
        } else if (kind === 'creeper_skin') {
          drawNoise(['#2eb83d', '#249430', '#38d149', '#1e7a28', '#52e062']);
        }
      }, true));
    }
  };

  // --- DYNAMIC SKY, SUN, MOON, STARS & CLOUDS SYSTEM ---
  const SkySystem = {
    sunLight: null,
    hemiLight: null,
    ambientLight: null,
    sunMesh: null,
    moonMesh: null,
    starsGroup: null,
    clouds: [],
    nightMaterials: [], // Materials whose emissive glows at dusk/night!

    init(scene) {
      // Lighting
      this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x3b6e3f, 0.78);
      scene.add(this.hemiLight);

      this.ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
      scene.add(this.ambientLight);

      this.sunLight = new THREE.DirectionalLight(0xfff5db, 1.35);
      this.sunLight.position.set(140, 220, 90);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 1024;
      this.sunLight.shadow.mapSize.height = 1024;
      this.sunLight.shadow.camera.near = 20;
      this.sunLight.shadow.camera.far = 520;
      const d = 115;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0007;
      scene.add(this.sunLight);
      scene.add(this.sunLight.target);

      // Sun Orb + Glow
      const sunGroup = new THREE.Group();
      const sunCore = new THREE.Mesh(
        new THREE.SphereGeometry(28, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })
      );
      const sunHalo = new THREE.Mesh(
        new THREE.SphereGeometry(42, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.25, fog: false })
      );
      sunGroup.add(sunCore, sunHalo);
      scene.add(sunGroup);
      this.sunMesh = sunGroup;

      // Moon Orb
      this.moonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(20, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
      );
      scene.add(this.moonMesh);

      // Starfield
      const starGeo = new THREE.BufferGeometry();
      const starPositions = [];
      for (let i = 0; i < 450; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.44;
        const r = 1350;
        starPositions.push(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi) + 80,
          r * Math.sin(phi) * Math.sin(theta)
        );
      }
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
      this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 3.5, transparent: true, opacity: 0, fog: false });
      this.starsGroup = new THREE.Points(starGeo, this.starMat);
      scene.add(this.starsGroup);

      // Fluffy Drifting 3D Clouds
      const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
      this.cloudMat = cloudMat;
      for (let i = 0; i < 28; i++) {
        const cg = new THREE.Group();
        const puffs = 3 + (i % 3);
        for (let p = 0; p < puffs; p++) {
          const rad = 14 + Math.random() * 14;
          const puff = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), cloudMat);
          puff.scale.set(1.4, 0.58, 1.0);
          puff.position.set((p - puffs / 2) * 18, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 14);
          cg.add(puff);
        }
        cg.position.set(
          (Math.random() - 0.5) * 2000,
          210 + Math.random() * 65,
          (Math.random() - 0.5) * 2000
        );
        scene.add(cg);
        this.clouds.push({ group: cg, speed: 4 + Math.random() * 6 });
      }
    },

    update(dt, scene, focusPos) {
      // Advance clock unless paused, portrait-blocked, or reading the initial Act 1 opening note
      const rotEl = document.getElementById('portrait-rotate-overlay');
      const isPortraitBlocked = rotEl && getComputedStyle(rotEl).display !== 'none';
      const pauseForWelcome = (GameState.act === 'intro' && DialogueQueue._current && DialogueQueue._current.subtext === 'Enjoy the game !');
      if (!GameState.isPaused && !GameState.inMenu && !isPortraitBlocked && !pauseForWelcome) {
        const speed = (GameState.act === 'intro') ? GameState.dayTimeSpeed : (GameState.leonidaTimeSpeed || 0.26);
        GameState.timeOfDay = (GameState.timeOfDay + dt * speed) % 24;
      }

      const h = GameState.timeOfDay;
      // Sun angle: 6 AM = 0 rad (horizon east), 12 PM = PI/2 (zenith), 18 PM = PI (horizon west)
      const dayAngle = ((h - 6) / 24) * Math.PI * 2;
      const sunHeight = Math.sin(dayAngle);
      const sunHoriz = Math.cos(dayAngle);

      const cx = focusPos ? focusPos.x : 0;
      const cz = focusPos ? focusPos.z : 0;

      if (this.sunMesh) {
        this.sunMesh.position.set(cx + sunHoriz * 950, Math.max(-180, sunHeight * 880), cz - 320);
        this.sunMesh.visible = sunHeight > -0.15;
      }
      if (this.moonMesh) {
        this.moonMesh.position.set(cx - sunHoriz * 950, Math.max(-180, -sunHeight * 880), cz + 320);
        this.moonMesh.visible = sunHeight < 0.15;
      }
      if (this.starsGroup) {
        this.starsGroup.position.set(cx, 0, cz);
      }

      // Snap directional shadow camera center to 4m grid around player to avoid shadow crawl
      const snapX = Math.round(cx / 4) * 4;
      const snapZ = Math.round(cz / 4) * 4;
      if (this.sunLight) {
        const lx = sunHoriz * 180;
        const ly = Math.max(45, Math.abs(sunHeight) * 220);
        this.sunLight.position.set(snapX + lx, ly, snapZ - 80);
        this.sunLight.target.position.set(snapX, 0, snapZ);
        this.sunLight.target.updateMatrixWorld();
      }

      // Compute sky/fog/light mood for Day, Evening Sunset, Night, Dawn
      let skyColor = new THREE.Color(0x5eb8ff);
      let fogColor = new THREE.Color(0x88ccff);
      let sunCol = new THREE.Color(0xfff5db);
      let sunInt = 1.35;
      let hemiSky = new THREE.Color(0xbae6fd);
      let ambInt = 0.36;
      let cloudCol = new THREE.Color(0xffffff);
      let starAlpha = 0;
      let nightFactor = 0;

      if (GameState.act === 'minecraft') {
        // Bright crisp Minecraft daylight
        skyColor.setHex(0x78a7ff);
        fogColor.setHex(0x9bc0ff);
        sunCol.setHex(0xffffff);
        sunInt = 1.25;
        ambInt = 0.55;
      } else if (h >= 16.5 && h < 19.2) {
        // GOLDEN / MIAMI EVENING SUNSET
        const t = (h - 16.5) / 2.7;
        const peakSunset = Math.sin(t * Math.PI);
        skyColor.setHex(0x5eb8ff).lerp(new THREE.Color(0xff5e7e), peakSunset * 0.85).lerp(new THREE.Color(0x161233), Math.max(0, t - 0.55) * 1.9);
        fogColor.copy(skyColor);
        sunCol.setHex(0xff8c42);
        sunInt = 1.15 - t * 0.65;
        hemiSky.setHex(0xfda4af);
        ambInt = 0.32 - t * 0.08;
        cloudCol.setHex(0xffb4a2);
        nightFactor = Math.max(0, (t - 0.35) * 1.5);
        starAlpha = Math.max(0, (t - 0.6) * 2.0);
      } else if (h >= 19.2 || h < 5.5) {
        // STARRY VICE CITY NIGHT
        skyColor.setHex(0x090b1e);
        fogColor.setHex(0x101330);
        sunCol.setHex(0x7dd3fc); // Cool moonlight
        sunInt = 0.48;
        hemiSky.setHex(0x312e81);
        ambInt = 0.28;
        cloudCol.setHex(0x334155);
        starAlpha = 0.95;
        nightFactor = 1.0;
      } else if (h >= 5.5 && h < 7.5) {
        // DAWN
        const t = (h - 5.5) / 2.0;
        skyColor.setHex(0x1b1f3b).lerp(new THREE.Color(0xfba677), 0.55).lerp(new THREE.Color(0x5eb8ff), t);
        fogColor.copy(skyColor);
        sunCol.setHex(0xffd29d);
        sunInt = 0.6 + t * 0.75;
        cloudCol.setHex(0xffe5d9);
        nightFactor = 1 - t;
        starAlpha = Math.max(0, (1 - t) * 0.6);
      }

      if (scene.background) scene.background.copy(skyColor);
      if (scene.fog) scene.fog.color.copy(fogColor);
      if (this.sunLight) {
        this.sunLight.color.copy(sunCol);
        this.sunLight.intensity = sunInt;
      }
      if (this.hemiLight) this.hemiLight.color.copy(hemiSky);
      if (this.ambientLight) this.ambientLight.intensity = ambInt;
      if (this.cloudMat) this.cloudMat.color.copy(cloudCol);
      if (this.starMat) this.starMat.opacity = starAlpha;

      // Update night emissive windows/neon strips
      for (let i = 0; i < this.nightMaterials.length; i++) {
        const entry = this.nightMaterials[i];
        entry.mat.emissiveIntensity = entry.baseIntensity * (0.25 + nightFactor * 0.95);
      }

      // Drift clouds smoothly around active player world
      for (let c of this.clouds) {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > cx + 1100) c.group.position.x = cx - 1100;
        if (c.group.position.z > cz + 1100) c.group.position.z -= 2200;
        if (c.group.position.z < cz - 1100) c.group.position.z += 2200;
      }

      // Format clock HUD
      const clockEl = document.getElementById('hud-clock');
      if (clockEl) {
        const hh = Math.floor(h);
        const mm = Math.floor((h - hh) * 60);
        const phaseIcon = (h >= 16.5 && h < 19.2) ? '🌇 EVENING' : ((h >= 19.2 || h < 5.5) ? '🌙 NIGHT' : (h < 7.5 ? '🌅 DAWN' : '☀️ DAY'));
        clockEl.innerText = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${phaseIcon}`;
      }
    }
  };

  // --- WORLD PHYSICS, TERRAIN HEIGHT, SOLID COLLISIONS & CAMERA WALL AVOIDANCE ---
  const WorldPhysics = {
    solidBoxes: [],
    rampZones: [],     // { minX, maxX, minZ, maxZ, dirX, dirZ, slope, baseH }
    bridgeDecks: [],   // { minX, maxX, minZ, maxZ, deckY }
    buildingZones: [],
    terrainFn: null,

    clear() {
      this.solidBoxes.length = 0;
      this.rampZones.length = 0;
      this.bridgeDecks.length = 0;
      this.buildingZones.length = 0;
      this.terrainFn = null;
    },

    addBoxCollider(minX, maxX, minZ, maxZ, name = 'wall', maxY = 100) {
      this.solidBoxes.push({ minX, maxX, minZ, maxZ, name, maxY });
    },

    getGroundHeight(x, z) {
      let h = this.terrainFn ? this.terrainFn(x, z) : 0;

      // Check elevated bridges (Overseas Highway Keys bridges & Venetian causeways)
      for (let i = 0; i < this.bridgeDecks.length; i++) {
        const br = this.bridgeDecks[i];
        if (x >= br.minX && x <= br.maxX && z >= br.minZ && z <= br.maxZ) {
          let deckH = br.deckY;
          if (br.rampAxis === 'z') {
            const len = br.maxZ - br.minZ;
            const dFromStart = z - br.minZ;
            const dFromEnd = br.maxZ - z;
            const rampLen = Math.min(28, len * 0.25);
            const t = Math.min(1, Math.min(dFromStart, dFromEnd) / rampLen);
            deckH = br.baseY + (br.deckY - br.baseY) * t;
          } else if (br.rampAxis === 'x') {
            const len = br.maxX - br.minX;
            const dFromStart = x - br.minX;
            const dFromEnd = br.maxX - x;
            const rampLen = Math.min(28, len * 0.25);
            const t = Math.min(1, Math.min(dFromStart, dFromEnd) / rampLen);
            deckH = br.baseY + (br.deckY - br.baseY) * t;
          }
          if (deckH > h) h = deckH;
        }
      }

      // Check Stunt Ramps
      for (let i = 0; i < this.rampZones.length; i++) {
        const r = this.rampZones[i];
        if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
          const progress = r.axis === 'z'
            ? (r.dir > 0 ? (z - r.minZ) / (r.maxZ - r.minZ) : (r.maxZ - z) / (r.maxZ - r.minZ))
            : (r.dir > 0 ? (x - r.minX) / (r.maxX - r.minX) : (r.maxX - x) / (r.maxX - r.minX));
          const rh = (r.baseY || 0) + Math.max(0, Math.min(1, progress)) * (r.height || 3.6);
          if (rh > h) h = rh;
        }
      }

      return h;
    },

    /**
     * Multi-axis sliding collision check returning safe next (x, z)
     */
    moveWithSlide(curX, curZ, nextX, nextZ, radius = 0.7, entityY = 0) {
      let outX = nextX;
      let outZ = nextZ;
      let hit = false;

      // Test X separately (allow moving outward if already overlapping a collider!)
      for (let i = 0; i < this.solidBoxes.length; i++) {
        const b = this.solidBoxes[i];
        if (entityY > (b.maxY || 100)) continue;
        if (outX >= b.minX - radius && outX <= b.maxX + radius &&
            curZ >= b.minZ - radius && curZ <= b.maxZ + radius) {
          const alreadyInside = curX >= b.minX - radius && curX <= b.maxX + radius;
          const boxCx = (b.minX + b.maxX) * 0.5;
          if (alreadyInside && Math.abs(outX - boxCx) > Math.abs(curX - boxCx)) continue;
          outX = curX;
          hit = true;
          break;
        }
      }

      // Test Z separately (allow moving outward if already overlapping a collider!)
      for (let i = 0; i < this.solidBoxes.length; i++) {
        const b = this.solidBoxes[i];
        if (entityY > (b.maxY || 100)) continue;
        if (outX >= b.minX - radius && outX <= b.maxX + radius &&
            outZ >= b.minZ - radius && outZ <= b.maxZ + radius) {
          const alreadyInside = outX >= b.minX - radius && outX <= b.maxX + radius &&
                                curZ >= b.minZ - radius && curZ <= b.maxZ + radius;
          const boxCz = (b.minZ + b.maxZ) * 0.5;
          if (alreadyInside && Math.abs(outZ - boxCz) > Math.abs(curZ - boxCz)) continue;
          outZ = curZ;
          hit = true;
          break;
        }
      }

      return { x: outX, z: outZ, hit };
    },

    /**
     * Prevents camera from clipping inside solid building walls!
     */
    resolveCameraPosition(targetPos, desiredCamPos) {
      const out = desiredCamPos.clone();
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const px = targetPos.x + (desiredCamPos.x - targetPos.x) * t;
        const py = targetPos.y + (desiredCamPos.y - targetPos.y) * t;
        const pz = targetPos.z + (desiredCamPos.z - targetPos.z) * t;

        // Terrain clearance
        const groundY = this.getGroundHeight(px, pz) + 0.8;
        if (py < groundY && s === steps) {
          out.y = Math.max(out.y, groundY);
        }

        // Solid building wall clearance
        for (let i = 0; i < this.solidBoxes.length; i++) {
          const b = this.solidBoxes[i];
          if (py <= (b.maxY || 40) && px >= b.minX - 0.6 && px <= b.maxX + 0.6 && pz >= b.minZ - 0.6 && pz <= b.maxZ + 0.6) {
            const safeT = Math.max(0.22, (s - 1) / steps);
            out.set(
              targetPos.x + (desiredCamPos.x - targetPos.x) * safeT,
              Math.max(groundY, targetPos.y + (desiredCamPos.y - targetPos.y) * safeT),
              targetPos.z + (desiredCamPos.z - targetPos.z) * safeT
            );
            return out;
          }
        }
      }
      return out;
    }
  };

  global.TexFactory = TexFactory;
  global.SkySystem = SkySystem;
  global.WorldPhysics = WorldPhysics;
})(window);
