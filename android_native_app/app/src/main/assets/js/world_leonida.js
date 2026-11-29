/* ============================================================================
   VICE LEONIDA: WORLD BUILDERS
   1. Fixed & Textured Act 1 Intro City (No overlapping buildings or bugs!)
   2. Full 7-Region GTA VI Leonida Map (Matching uploaded map: Mount Kalaga,
      Grassrivers, Port Gellhorn, Ambrosia, The Everglades, Vice City, Leonida Keys)
   3. High-Res Coastline Radar Minimap & Fullscreen Map Viewer
   ============================================================================ */

(function (global) {
  'use strict';

  // --- HELPER: CLEAR ALL WORLD OBJECTS & ENTITIES WHEN SWITCHING ACTS ---
  function resetDynamicWorld(scene, keepPlayer = true) {
    WorldPhysics.clear();
    SkySystem.nightMaterials.length = 0;

    Entities.npcs.forEach(n => scene.remove(n.group));
    Entities.npcs.length = 0;
    Entities.enemies.length = 0;

    Entities.vehicles.forEach(v => scene.remove(v.group));
    Entities.vehicles.length = 0;

    Entities.cops.forEach(c => scene.remove(c.group));
    Entities.cops.length = 0;

    Entities.policeCars.length = 0;

    Entities.projectiles.forEach(p => scene.remove(p.group));
    Entities.projectiles.length = 0;

    Entities.grenades.forEach(g => scene.remove(g.group));
    Entities.grenades.length = 0;

    if (Entities.chopper) {
      scene.remove(Entities.chopper.group);
      if (Entities.chopper.spotlight && Entities.chopper.spotlight.target) {
        scene.remove(Entities.chopper.spotlight.target);
      }
      Entities.chopper = null;
    }

    if (global._activeWorldGroup) {
      scene.remove(global._activeWorldGroup);
      global._activeWorldGroup = null;
    }
    RageBaitTraps.clear(scene);
  }

  // --- SHARED BUILDING / PROP BUILDERS (HIGH-SPEC TEXTURED, ZERO BLANK BOXES) ---
  function addTexturedRoad(parent, x, z, w, len, isVertical, lanes = 2) {
    const tex = TexFactory.asphalt(lanes).clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, Math.max(1, Math.round(len / 24)));
    const roadMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.05 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, len), roadMat);
    mesh.rotation.x = -Math.PI / 2;
    if (!isVertical) mesh.rotation.z = Math.PI / 2;
    const baseY = WorldPhysics.getGroundHeight(x, z);
    mesh.position.set(x, Math.max(0.06, baseY + 0.06), z);
    mesh.receiveShadow = true;
    parent.add(mesh);
  }

  function addStuntRamp(parent, x, z, w, len, height, axis = 'z', dir = 1) {
    const grp = new THREE.Group();
    const y0 = Math.max(0, WorldPhysics.getGroundHeight(x, z));
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.35, roughness: 0.4 });
    const slopeAng = Math.atan2(height, len);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, Math.hypot(len, height)), rampMat);
    slab.position.set(x, y0 + height * 0.45, z);
    if (axis === 'z') slab.rotation.x = dir > 0 ? -slopeAng : slopeAng;
    else {
      slab.rotation.y = Math.PI / 2;
      slab.rotation.x = dir > 0 ? -slopeAng : slopeAng;
    }
    slab.castShadow = true;
    slab.receiveShadow = true;
    parent.add(slab);

    WorldPhysics.rampZones.push({
      minX: x - w / 2, maxX: x + w / 2,
      minZ: z - len / 2, maxZ: z + len / 2,
      axis, dir, height, baseY: y0
    });
  }

  function addBridge(parent, x, z, w, len, deckY, rampAxis = 'z') {
    const tex = TexFactory.asphalt(2).clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, Math.max(1, Math.round(len / 20)));
    const deckMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });

    const baseY = 0.2;
    const rampLen = Math.min(28, len * 0.25);
    const midLen = Math.max(2, len - 2 * rampLen);
    const rise = deckY - baseY;
    const hyp = Math.hypot(rampLen, rise);
    const slopeAng = Math.atan2(rise, rampLen);
    const rampCenterY = baseY + rise * 0.5 - 0.5;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(rampAxis === 'z' ? w : midLen, 1.0, rampAxis === 'z' ? midLen : w),
      deckMat
    );
    deck.position.set(x, deckY - 0.5, z);
    deck.receiveShadow = true;
    deck.castShadow = true;
    parent.add(deck);

    // Side guardrails & support pillars + sloped 3D approach ramps matching getGroundHeight!
    if (rampAxis === 'z') {
      const ramp1 = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, hyp), deckMat);
      ramp1.position.set(x, rampCenterY, z - len / 2 + rampLen / 2);
      ramp1.rotation.x = -slopeAng;
      ramp1.receiveShadow = true;
      ramp1.castShadow = true;

      const ramp2 = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, hyp), deckMat);
      ramp2.position.set(x, rampCenterY, z + len / 2 - rampLen / 2);
      ramp2.rotation.x = slopeAng;
      ramp2.receiveShadow = true;
      ramp2.castShadow = true;
      parent.add(ramp1, ramp2);

      [-w / 2 + 0.4, w / 2 - 0.4].forEach(ox => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, midLen), railMat);
        rail.position.set(x + ox, deckY + 0.55, z);
        parent.add(rail);
      });
      WorldPhysics.addBoxCollider(x - w / 2 - 0.3, x - w / 2 + 0.8, z - len / 2, z + len / 2, 'bridge_rail', deckY + 3);
      WorldPhysics.addBoxCollider(x + w / 2 - 0.8, x + w / 2 + 0.3, z - len / 2, z + len / 2, 'bridge_rail', deckY + 3);
      for (let pz = z - midLen / 2 + 12; pz <= z + midLen / 2 - 12; pz += 36) {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, deckY + 12, 8), pillarMat);
        pil.position.set(x, (deckY - 12) / 2, pz);
        parent.add(pil);
      }
      WorldPhysics.bridgeDecks.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - len / 2, maxZ: z + len / 2, deckY, baseY, rampAxis: 'z' });
    } else {
      const ramp1 = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.0, w), deckMat);
      ramp1.position.set(x - len / 2 + rampLen / 2, rampCenterY, z);
      ramp1.rotation.z = slopeAng;
      ramp1.receiveShadow = true;
      ramp1.castShadow = true;

      const ramp2 = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.0, w), deckMat);
      ramp2.position.set(x + len / 2 - rampLen / 2, rampCenterY, z);
      ramp2.rotation.z = -slopeAng;
      ramp2.receiveShadow = true;
      ramp2.castShadow = true;
      parent.add(ramp1, ramp2);

      [-w / 2 + 0.4, w / 2 - 0.4].forEach(oz => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(midLen, 1.1, 0.6), railMat);
        rail.position.set(x, deckY + 0.55, z + oz);
        parent.add(rail);
      });
      WorldPhysics.addBoxCollider(x - len / 2, x + len / 2, z - w / 2 - 0.3, z - w / 2 + 0.8, 'bridge_rail', deckY + 3);
      WorldPhysics.addBoxCollider(x - len / 2, x + len / 2, z + w / 2 - 0.8, z + w / 2 + 0.3, 'bridge_rail', deckY + 3);
      for (let px = x - midLen / 2 + 12; px <= x + midLen / 2 - 12; px += 36) {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, deckY + 12, 8), pillarMat);
        pil.position.set(px, (deckY - 12) / 2, z);
        parent.add(pil);
      }
      WorldPhysics.bridgeDecks.push({ minX: x - len / 2, maxX: x + len / 2, minZ: z - w / 2, maxZ: z + w / 2, deckY, baseY, rampAxis: 'x' });
    }
  }

  function addPalmTree(parent, x, z) {
    const gy = WorldPhysics.getGroundHeight(x, z);
    if (gy < 0) return;
    const grp = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 8.5, 8), new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }));
    trunk.position.y = 4.25;
    trunk.castShadow = true;
    grp.add(trunk);

    const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.4, 4), frondMat);
      frond.rotation.x = Math.PI * 0.65;
      frond.position.set(0, 8.3, 1.9);
      const wrap = new THREE.Group();
      wrap.rotation.y = (i * Math.PI * 2) / 6;
      wrap.add(frond);
      grp.add(wrap);
    }
    grp.position.set(x, gy, z);
    parent.add(grp);
    WorldPhysics.addBoxCollider(x - 0.55, x + 0.55, z - 0.55, z + 0.55, 'tree', gy + 10);
  }

  function addPineTree(parent, x, z) {
    const gy = WorldPhysics.getGroundHeight(x, z);
    if (gy < 0.2) return;
    const grp = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 4.2, 7), new THREE.MeshStandardMaterial({ color: 0x452719 }));
    trunk.position.y = 2.1;
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.0, 8), leafMat);
    c1.position.y = 5.4;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.2, 8), leafMat);
    c2.position.y = 8.0;
    c2.castShadow = true;
    grp.add(trunk, c1, c2);
    grp.position.set(x, gy, z);
    parent.add(grp);
    WorldPhysics.addBoxCollider(x - 0.55, x + 0.55, z - 0.55, z + 0.55, 'tree', gy + 10);
  }

  function addSkyscraper(parent, x, z, w, h, d, tintHex = '#1e3a5f', accentHex = '#38bdf8') {
    const gy = Math.max(0, WorldPhysics.getGroundHeight(x, z));
    const tex = TexFactory.skyscraperFacade(tintHex, accentHex).clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, Math.round(w / 14)), Math.max(1, Math.round(h / 24)));
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.25,
      metalness: 0.55,
      emissive: 0x0c4a6e,
      emissiveMap: tex,
      emissiveIntensity: 0.4
    });
    SkySystem.nightMaterials.push({ mat, baseIntensity: 1.15 });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, gy + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    // Rooftop crown & neon beacon
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 1.4, d + 0.8), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
    roofTrim.position.set(x, gy + h + 0.7, z);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.5, d * 0.85), new THREE.MeshBasicMaterial({ color: accentHex }));
    beacon.position.set(x, gy + h + 1.5, z);
    parent.add(roofTrim, beacon);

    WorldPhysics.addBoxCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 'skyscraper', gy + h + 2);
  }

  function addWalkInBuilding(parent, opts) {
    const { id, x, z, w, h, d, wallHex, trimHex, signCol, name, purpose, doorWidth = 8, action } = opts;
    const gy = Math.max(0, WorldPhysics.getGroundHeight(x, z));
    const facadeTex = TexFactory.buildingFacade(wallHex || '#e2e8f0', trimHex || '#0ea5e9', signCol || '#38bdf8');
    const wallMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.65, metalness: 0.1 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    const grp = new THREE.Group();
    const wt = 1.2;

    // Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, d - 1), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.09;
    floor.receiveShadow = true;
    grp.add(floor);

    // Back, Left, Right solid walls
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, wt), wallMat);
    back.position.set(0, h / 2, -d / 2 + wt / 2);
    back.castShadow = true; back.receiveShadow = true;
    WorldPhysics.addBoxCollider(x - w / 2, x + w / 2, z - d / 2, z - d / 2 + wt, id + '_back', gy + h);

    const left = new THREE.Mesh(new THREE.BoxGeometry(wt, h, d), wallMat);
    left.position.set(-w / 2 + wt / 2, h / 2, 0);
    left.castShadow = true; left.receiveShadow = true;
    WorldPhysics.addBoxCollider(x - w / 2, x - w / 2 + wt, z - d / 2, z + d / 2, id + '_left', gy + h);

    const right = new THREE.Mesh(new THREE.BoxGeometry(wt, h, d), wallMat);
    right.position.set(w / 2 - wt / 2, h / 2, 0);
    right.castShadow = true; right.receiveShadow = true;
    WorldPhysics.addBoxCollider(x + w / 2 - wt, x + w / 2, z - d / 2, z + d / 2, id + '_right', gy + h);

    // Front wall with open walkable entrance facing +Z
    const postW = (w - doorWidth) / 2;
    const fL = new THREE.Mesh(new THREE.BoxGeometry(postW, h, wt), wallMat);
    fL.position.set(-w / 2 + postW / 2, h / 2, d / 2 - wt / 2);
    fL.castShadow = true;
    WorldPhysics.addBoxCollider(x - w / 2, x - w / 2 + postW, z + d / 2 - wt, z + d / 2, id + '_fl', gy + h);

    const fR = new THREE.Mesh(new THREE.BoxGeometry(postW, h, wt), wallMat);
    fR.position.set(w / 2 - postW / 2, h / 2, d / 2 - wt / 2);
    fR.castShadow = true;
    WorldPhysics.addBoxCollider(x + w / 2 - postW, x + w / 2, z + d / 2 - wt, z + d / 2, id + '_fr', gy + h);

    const lintelH = Math.max(2, h - 5.5);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, lintelH, wt), wallMat);
    lintel.position.set(0, h - lintelH / 2, d / 2 - wt / 2);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 1.2, d + 1.2), roofMat);
    roof.position.set(0, h + 0.6, 0);
    roof.castShadow = true;

    // Rooftop AC detail + Glowing Signboard + Doorstep Neon Marker
    const neonMat = new THREE.MeshStandardMaterial({ color: signCol || '#00f3ff', emissive: signCol || '#00f3ff', emissiveIntensity: 0.8 });
    SkySystem.nightMaterials.push({ mat: neonMat, baseIntensity: 1.1 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.55, 0.3), neonMat);
    strip.position.set(0, h + 0.4, d / 2 + 0.35);

    const signTex = TexFactory.signCanvas(name, '#0f172a', signCol || '#38bdf8', purpose);
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.85, 22), 3.0, 0.4), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(0, h + 2.2, d / 2 + 0.4);

    // Interactive glowing doorway ring right at entrance
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 20), new THREE.MeshBasicMaterial({ color: signCol || '#00f3ff', side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.14, d / 2 - 2.0);

    grp.add(back, left, right, fL, fR, lintel, roof, strip, signMesh, ring);
    grp.position.set(x, gy, z);
    parent.add(grp);

    WorldPhysics.buildingZones.push({
      id, name, purpose, x, z, entryX: x, entryZ: z + d / 2 + 2, action, radius: Math.max(9, d / 2 + 1)
    });
  }

  // ============================================================================
  // ACT 1: FIXED & TEXTURED INTRO CITY (BEFORE EVENING CREEPER)
  // ============================================================================
  function buildIntroWorld(scene) {
    resetDynamicWorld(scene);
    const root = new THREE.Group();
    global._activeWorldGroup = root;
    WorldPhysics.terrainFn = () => 0;

    // Textured Grass & Beach
    const grassTex = TexFactory.grass().clone(); grassTex.needsUpdate = true; grassTex.repeat.set(90, 90);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    root.add(ground);

    const sandTex = TexFactory.sand().clone(); sandTex.needsUpdate = true; sandTex.repeat.set(16, 80);
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(130, 1400), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.95 }));
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(-185, 0.04, 0);
    beach.receiveShadow = true;
    root.add(beach);

    const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 1600), new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.88 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(-590, 0.08, 0);
    root.add(water);

    // Clean Textured Streets (ZERO trees or buildings in the street!)
    addTexturedRoad(root, -100, 0, 22, 620, true, 4);  // Ocean Drive
    addTexturedRoad(root, 0, 0, 22, 620, true, 4);     // Central Ave
    addTexturedRoad(root, 110, 0, 22, 620, true, 4);   // East Ave
    for (let cz = -200; cz <= 200; cz += 100) {
      addTexturedRoad(root, 5, cz, 260, 20, false, 2);
    }

    // Properly Placed Walkable/Drivable Stunt Ramps
    addStuntRamp(root, -96, -65, 8, 14, 3.8, 'z', 1);
    addStuntRamp(root, 4, 40, 8, 14, 4.0, 'z', 1);

    // Palms planted strictly on sidewalks/grass strips (skip cross street intersections!)
    for (let pz = -260; pz <= 260; pz += 32) {
      if (Math.abs(pz % 100) < 16) continue;
      addPalmTree(root, -116, pz);
      addPalmTree(root, -84, pz);
      addPalmTree(root, 16, pz);
      addPalmTree(root, 94, pz);
    }

    // Textured Walk-in Buildings (All cleanly spaced off streets & driveways!)
    addWalkInBuilding(root, { id: 'safehouse', x: -55, z: -134, w: 28, h: 11, d: 22, wallHex: '#f8fafc', trimHex: '#e11d48', signCol: '#ff007f', name: 'OCEAN VIEW SAFEHOUSE', purpose: 'SAVE & REST', action: 'safehouse_save' });
    addWalkInBuilding(root, { id: 'burger_shot', x: -55, z: -42, w: 26, h: 10, d: 22, wallHex: '#fee2e2', trimHex: '#dc2626', signCol: '#ffaa00', name: 'BURGER SHOT', purpose: 'EAT TO HEAL', action: 'heal_player' });
    addWalkInBuilding(root, { id: 'gas_store', x: -55, z: 58, w: 26, h: 10, d: 22, wallHex: '#fef3c7', trimHex: '#d97706', signCol: '#facc15', name: 'GAS & GO', purpose: 'ROB STORE', action: 'rob_gas' });
    addWalkInBuilding(root, { id: 'bank', x: 55, z: -48, w: 32, h: 18, d: 26, wallHex: '#e2e8f0', trimHex: '#1e293b', signCol: '#22c55e', name: 'VICE NATIONAL BANK', purpose: 'BANK VAULT', action: 'rob_bank' });
    addWalkInBuilding(root, { id: 'police_hq', x: 55, z: 54, w: 30, h: 14, d: 24, wallHex: '#dbeafe', trimHex: '#1d4ed8', signCol: '#38bdf8', name: 'VCPD HEADQUARTERS', purpose: 'POLICE HQ', action: 'police_station' });
    addWalkInBuilding(root, { id: 'club_malibu', x: -55, z: 152, w: 30, h: 12, d: 24, wallHex: '#f5d0fe', trimHex: '#9333ea', signCol: '#ff00aa', name: 'CLUB MALIBU', purpose: 'NIGHTCLUB', action: 'club_dance' });
    addWalkInBuilding(root, { id: 'ammu_nation', x: 55, z: -138, w: 28, h: 11, d: 22, wallHex: '#fed7aa', trimHex: '#9a3412', signCol: '#fb923c', name: 'AMMU-NATION', purpose: 'BUY AMMO ($200)', action: 'ammu_nation' });
    addWalkInBuilding(root, { id: 'pay_n_spray', x: -55, z: -178, w: 28, h: 12, d: 22, wallHex: '#e0f2fe', trimHex: '#0284c7', signCol: '#38bdf8', name: "PAY 'N' SPRAY", purpose: 'REPAIR & CLEAR HEAT', action: 'pay_n_spray' });

    // Non-overlapping Scenic Skyline Skyscrapers placed safely on City Blocks!
    addSkyscraper(root, 152, -142, 26, 48, 26, '#1e3a5f', '#38bdf8');
    addSkyscraper(root, 152, -48, 28, 62, 26, '#312e81', '#ff007f');
    addSkyscraper(root, 152, 54, 26, 44, 26, '#0f172a', '#22d3ee');
    addSkyscraper(root, 152, 152, 28, 56, 26, '#1e293b', '#facc15');
    addSkyscraper(root, -155, -142, 24, 38, 24, '#3b0764', '#f472b6');

    // South Airport Runway (z = 220..440)
    const rwMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(42, 260), rwMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(0, 0.08, 340);
    runway.receiveShadow = true;
    root.add(runway);
    for (let z = 225; z <= 455; z += 22) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 11), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.1, z);
      root.add(dash);
    }

    // Perimeter Boundary Barriers (North, South, East — Ocean is West)
    WorldPhysics.addBoxCollider(-260, 260, -340, -330, 'north_bound');
    WorldPhysics.addBoxCollider(-260, 260, 485, 495, 'south_bound');
    WorldPhysics.addBoxCollider(230, 240, -340, 495, 'east_bound');

    scene.add(root);

    // Spawn Rage-Bait Traps, Civilians, Cars & Airport Planes
    RageBaitTraps.spawnAct1Traps(scene);
    for (let i = 0; i < 14; i++) {
      const sx = [-84, -18, 18, 92][i % 4];
      const sz = -160 + i * 24;
      new HumanNPC(scene, sx, sz);
    }

    new RealVehicle(scene, { x: -40, z: -102, type: 'car', color: 0xf43f5e, name: 'Cheetah Classic', rotY: Math.PI / 2 });
    new RealVehicle(scene, { x: -72, z: -102, type: 'bike', color: 0xdc2626, name: 'Sanchez 450', rotY: Math.PI / 2 });
    new RealVehicle(scene, { x: 46, z: 32, type: 'cop', name: 'VCPD Cruiser' });
    new RealVehicle(scene, { x: -12, z: 240, type: 'plane', name: 'Stunt Dodo' });
    new RealVehicle(scene, { x: 14, z: 240, type: 'jet', name: 'P-996 Lazer Jet' });

    new PoliceCarAI(scene, 95, 115);
    Entities.chopper = new PoliceHelicopter(scene);
  }

  // ============================================================================
  // ACT 3: REALISTIC GTA VI LEONIDA OPEN WORLD (ALL 7 REGIONS FROM USER MAP!)
  // ============================================================================
  function leonidaTerrainHeight(x, z) {
    // 1. OCEAN CHECK vs LEONIDA PENINSULA + KEYS ARCHIPELAGO
    // North Mountain Massif (Mount Kalaga): z in [-1050..-640]
    if (z < -640) {
      if (x < -480 || x > 440 || z < -1040) return -3.5;
      const dx = (x + 60) / 480;
      const dz = (z + 850) / 220;
      const mask = Math.max(0, 1 - (dx * dx * 0.7 + dz * dz * 0.6));
      const peak1 = Math.exp(-((x + 120) ** 2 + (z + 860) ** 2) / 26000) * 68;
      const peak2 = Math.exp(-((x - 130) ** 2 + (z + 820) ** 2) / 22000) * 54;
      const ridges = Math.sin(x * 0.025) * Math.cos(z * 0.03) * 8 + 8;
      // Smooth Mountain Highway Switchback Trail from Grassrivers (-20,-640) up to Summit (-80,-860)
      const prog = THREE.MathUtils.clamp((-640 - z) / 220, 0, 1);
      const trailX = THREE.MathUtils.lerp(-20, -80, prog);
      const trailDist = Math.abs(x - trailX);
      const trailBlend = Math.exp(-(trailDist * trailDist) / 480) * (1 - prog * 0.15);
      const trailH = 2.6 + prog * 49.4;
      // Flatten Mountain Summit Helipad / Road Clearing at (-80, -860)
      const summitFlat = Math.exp(-((x + 80) ** 2 + (z + 860) ** 2) / 1400);
      const rawH = mask * (ridges + peak1 + peak2);
      const terrainMix = rawH * (1 - trailBlend) + trailH * trailBlend;
      return terrainMix * (1 - summitFlat) + 52 * summitFlat;
    }

    // 2. LEONIDA KEYS SOUTHERN ISLANDS (Curving southwestward below Z = +610)
    if (z > 610) {
      const islands = [
        { x: 420, z: 680, rx: 58, rz: 45 },
        { x: 260, z: 770, rx: 68, rz: 46 },
        { x: 40, z: 870, rx: 78, rz: 50 },
        { x: -180, z: 950, rx: 88, rz: 62 }
      ];
      for (let isl of islands) {
        const d2 = ((x - isl.x) / isl.rx) ** 2 + ((z - isl.z) / isl.rz) ** 2;
        if (d2 < 1.0) return 1.8 * (1 - d2 * 0.6);
      }
      return -3.5; // Crystal turquoise sea between keys!
    }

    // 3. VICE BEACH BARRIER ISLAND (East side x in [385..545], z in [-140..570])
    if (x >= 385 && x <= 545 && z >= -160 && z <= 580) {
      if (x > 495) return Math.max(-3.5, 0.4 - (x - 495) * 0.082); // Smooth sandy beach slope into turquoise surf!
      return 0.4;
    }
    // STARFISH / VENETIAN ISLAND in Vice Bay (x in [275..355], z in [60..320])
    if (x >= 275 && x <= 355 && z >= 60 && z <= 320) {
      return 0.5;
    }
    // VICE BAY WATER CHANNEL separating Mainland Vice City (x=250) from Barrier Strip (x=385)
    if (x > 255 && x < 385 && z >= -140 && z <= 580) {
      return -2.8;
    }

    // 4. PORT GELLHORN BAY HARBOR INDENT (Northeast z in [-520..-240], x > 360)
    if (x > 395 && z < -160) return -3.2;

    // 5. MAINLAND WEST COAST (Everglades coastline curving nicely)
    const westCoastX = -460 + Math.sin(z * 0.004) * 75 + (z > 220 ? (z - 220) * 0.42 : 0);
    if (x < westCoastX) return -3.5;

    // 6. MAINLAND EAST EDGE (outside Port Gellhorn & Vice City)
    if (x > 545) return -3.5;

    // 7. GRASSRIVERS WINDING RIVER (Z around -520)
    const riverZ = -520 + Math.sin(x * 0.012) * 38;
    if (z > -640 && z < -420 && Math.abs(z - riverZ) < 18 && Math.abs(x + 20) > 18) {
      return -1.4;
    }

    // 8. AMBROSIA INLAND LAKE (Central lake near x = -40, z = -190)
    if (Math.hypot((x + 40) * 0.85, z + 190) < 42) {
      return -1.8;
    }

    // 9. ROLLING HILLS IN AMBROSIA & GRASSRIVERS (Keep Vice City & Airport completely flat!)
    if (x >= 20 && z >= -160 && z <= 610) {
      return 0.25; // Flat Vice City & Escobar Airport basin
    }
    if (x >= 160 && z >= -540 && z <= -180) {
      return 0.25; // Flat Port Gellhorn dock basin
    }
    // Gentle hills in Ambrosia & Everglades transition
    const hillNoise = (Math.sin(x * 0.014) + Math.cos(z * 0.015)) * 2.4 + 2.6;
    if (x < -140 && z > -150) return Math.max(0.1, hillNoise * 0.25); // Low Everglades marsh
    return Math.max(0.2, hillNoise);
  }

  function buildLeonidaWorld(scene) {
    resetDynamicWorld(scene);
    const root = new THREE.Group();
    global._activeWorldGroup = root;
    WorldPhysics.terrainFn = leonidaTerrainHeight;

    // 1. CONTINUOUS SCULPTED TERRAIN MESH (Heightmapped for Mount Kalaga, Hills, Valleys, Coast & Islands!)
    const segs = 120;
    const size = 2300;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    const colors = [];
    const colGrass = new THREE.Color(0x2f6d3a);
    const colMarsh = new THREE.Color(0x264c2c);
    const colSand = new THREE.Color(0xe5c887);
    const colRock = new THREE.Color(0x646b73);
    const colCity = new THREE.Color(0x475569);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = leonidaTerrainHeight(vx, vz);
      posAttr.setY(i, vy);

      let c = colGrass.clone();
      if (vy > 26) c.copy(colRock);
      else if (vy > 14) c.lerp(colRock, (vy - 14) / 14);
      else if (vy < 0.15) c.copy(colSand);
      else if (vx > 50 && vz > -140 && vz < 560) c.copy(colCity);
      else if (vx < -140 && vz > -160) c.copy(colMarsh);
      colors.push(c.r, c.g, c.b);
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    root.add(terrainMesh);

    // 2. CRYSTAL TURQUOISE OCEAN PLANE (y = 0)
    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.86
    });
    const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400), oceanMat);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = -0.15;
    oceanMesh.receiveShadow = true;
    root.add(oceanMesh);

    // 3. STATEWIDE HIGHWAY & BRIDGE NETWORK MATCHING LEONIDA MAP
    // A. Vice Beach Coastal Strip (Ocean Drive)
    addTexturedRoad(root, 445, 220, 22, 660, true, 4);
    // B. Mainland Vice City North-South Avenues
    addTexturedRoad(root, 150, 190, 24, 680, true, 4);
    addTexturedRoad(root, 230, 140, 20, 560, true, 2);
    // C. Vice City Cross Bridges spanning Bay <-> Venetian Island <-> Ocean Beach!
    addBridge(root, 305, 190, 18, 125, 4.2, 'x'); // Mainland <-> Starfish Island
    addBridge(root, 391, 190, 18, 78, 4.2, 'x');  // Starfish Island <-> Vice Beach (clears Coast Hwy 434!)
    addBridge(root, 340, -10, 18, 220, 4.5, 'x'); // North Causeway
    // D. Highway North from Vice City -> Port Gellhorn
    addTexturedRoad(root, 260, -240, 22, 340, true, 4);
    // E. Highway East-West through Ambrosia & Everglades
    addTexturedRoad(root, -90, 40, 20, 480, false, 2);
    addTexturedRoad(root, -40, -320, 22, 540, false, 2);
    // F. Grassrivers River Bridge up to Mount Kalaga
    addBridge(root, -20, -520, 18, 120, 4.5, 'z');
    addTexturedRoad(root, -20, -640, 18, 200, true, 2);

    // G. OVERSEAS HIGHWAY BRIDGES LINKING LEONIDA KEYS (South Archipelago!)
    addBridge(root, 430, 610, 18, 130, 5.2, 'z');  // Vice Beach -> Key 1
    addBridge(root, 340, 725, 18, 165, 5.5, 'x');  // Key 1 -> Key 2
    addBridge(root, 150, 820, 18, 200, 5.8, 'x');  // Key 2 -> Key 3
    addBridge(root, -70, 910, 18, 210, 5.8, 'x');  // Key 3 -> Keys Finale Island!

    // 4. REGION 1 — VICE CITY & VICE BEACH (Southeast Coast)
    addWalkInBuilding(root, { id: 'safehouse_vb', x: 422, z: 220, w: 28, h: 12, d: 22, wallHex: '#fdf2f8', trimHex: '#ec4899', signCol: '#ff007f', name: 'OCEAN VIEW HOTEL', purpose: 'SAFEHOUSE • SAVE GAME', action: 'safehouse_save' });
    addWalkInBuilding(root, { id: 'club_malibu_vc', x: 422, z: 120, w: 30, h: 12, d: 24, wallHex: '#faf5ff', trimHex: '#9333ea', signCol: '#e879f9', name: 'CLUB MALIBU', purpose: 'VIP LOUNGE', action: 'club_dance' });
    addWalkInBuilding(root, { id: 'burger_vc', x: 112, z: 150, w: 26, h: 10, d: 22, wallHex: '#fef2f2', trimHex: '#dc2626', signCol: '#facc15', name: 'BURGER SHOT', purpose: 'EAT & HEAL', action: 'heal_player' });
    addWalkInBuilding(root, { id: 'bank_vc', x: 112, z: 230, w: 34, h: 20, d: 28, wallHex: '#f1f5f9', trimHex: '#1e293b', signCol: '#22c55e', name: 'VICE NATIONAL BANK', purpose: 'VAULT HEIST', action: 'rob_bank' });
    addWalkInBuilding(root, { id: 'vcpd_vc', x: 192, z: 140, w: 32, h: 15, d: 26, wallHex: '#eff6ff', trimHex: '#1d4ed8', signCol: '#38bdf8', name: 'VCPD HEADQUARTERS', purpose: 'POLICE HQ', action: 'police_station' });
    addWalkInBuilding(root, { id: 'ammu_vc', x: 192, z: 240, w: 26, h: 11, d: 22, wallHex: '#fff7ed', trimHex: '#9a3412', signCol: '#fb923c', name: 'AMMU-NATION', purpose: 'WEAPONS & AMMO ($200)', action: 'ammu_nation' });
    addWalkInBuilding(root, { id: 'pns_vc', x: 192, z: 50, w: 30, h: 12, d: 22, wallHex: '#f0f9ff', trimHex: '#0284c7', signCol: '#38bdf8', name: "PAY 'N' SPRAY", purpose: 'REPAIR & CLEAR HEAT', action: 'pay_n_spray' });

    // Vice City Towering Reflective Skyline
    addSkyscraper(root, 112, 60, 28, 72, 28, '#0f2942', '#00f3ff');
    addSkyscraper(root, 112, -20, 30, 88, 28, '#2e1065', '#ff007f');
    addSkyscraper(root, 192, -30, 28, 66, 26, '#1e293b', '#38bdf8');
    addSkyscraper(root, 315, 130, 26, 48, 26, '#172554', '#facc15'); // Starfish Mansion Tower
    addSkyscraper(root, 472, 60, 24, 38, 26, '#831843', '#fb7185');  // Art-Deco Hotel
    addSkyscraper(root, 472, 280, 24, 42, 26, '#0c4a6e', '#22d3ee'); // Beachfront Resort

    // Escobar International Airport (South Mainland Vice City x = -10..150, z = 440..580)
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(46, 230), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }));
    rw.rotation.x = -Math.PI / 2;
    rw.rotation.z = Math.PI / 2;
    rw.position.set(45, 0.36, 495);
    rw.receiveShadow = true;
    root.add(rw);
    // Airport Runway Center Dashes & Threshold Markings
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let dx = -56; dx <= 146; dx += 14) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.3), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(dx, 0.39, 495);
      root.add(dash);
    }
    [-64, 154].forEach(ex => {
      for (let dz = -14; dz <= 14; dz += 7) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), dashMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(ex, 0.39, 495 + dz);
        root.add(bar);
      }
    });
    addWalkInBuilding(root, { id: 'airport_term', x: 55, z: 430, w: 38, h: 15, d: 24, wallHex: '#e2e8f0', trimHex: '#0284c7', signCol: '#38bdf8', name: 'VICE INTL AIRPORT', purpose: 'AIRFIELD & JETS', action: 'airport_visit' });

    // Vice Beach Beachfront Umbrellas, Loungers & Glowing Neon Streetlamps
    const umbColors = [0xff007f, 0x06b6d4, 0xfacc15, 0xf97316];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.5 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let bz = -20; bz <= 440; bz += 55) {
      const col = umbColors[Math.abs(Math.floor(bz / 55)) % umbColors.length];
      const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), poleMat);
      uPole.position.set(492, 1.7, bz);
      const uTop = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.9, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
      uTop.position.set(492, 3.15, bz);
      const lounger = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 2.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
      lounger.position.set(490.2, 0.55, bz);
      root.add(uPole, uTop, lounger);

      // Streetlamp along Ocean Drive
      const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6.2, 6), poleMat);
      sPole.position.set(457.5, 3.35, bz + 15);
      const sBulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), lampMat);
      sBulb.position.set(456.8, 6.45, bz + 15);
      root.add(sPole, sBulb);
    }

    // 5. REGION 2 — PORT GELLHORN (Northeast Industrial Port)
    addWalkInBuilding(root, { id: 'port_gellhorn_dock', x: 295, z: -360, w: 36, h: 14, d: 28, wallHex: '#cbd5e1', trimHex: '#334155', signCol: '#f59e0b', name: 'PORT GELLHORN DOCKS', purpose: 'SHIPPING YARD', action: 'cargo_docks' });
    addSkyscraper(root, 235, -300, 24, 34, 24, '#334155', '#f59e0b');
    addSkyscraper(root, 325, -280, 26, 28, 24, '#475569', '#38bdf8');
    // Cargo Containers & Dock Cranes at Port Gellhorn
    [0xdc2626, 0x0284c7, 0x16a34a, 0xd97706].forEach((col, i) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.2, 13), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }));
      c.position.set(350 + (i % 2) * 8, 2.3, -340 - Math.floor(i / 2) * 18);
      c.castShadow = true;
      root.add(c);
      WorldPhysics.addBoxCollider(c.position.x - 2.8, c.position.x + 2.8, c.position.z - 6.5, c.position.z + 6.5, 'container', 5);
    });

    // 6. REGION 3 — AMBROSIA (Central Heartland Town)
    addWalkInBuilding(root, { id: 'ambrosia_motel', x: -115, z: -260, w: 28, h: 10, d: 22, wallHex: '#fef3c7', trimHex: '#92400e', signCol: '#facc15', name: 'AMBROSIA DINER & MOTEL', purpose: 'HEARTLAND SAFEHOUSE', action: 'safehouse_save' });

    // 7. REGION 4 — THE EVERGLADES (Southwest Swamp Cabins & Cypress)
    addWalkInBuilding(root, { id: 'everglades_shack', x: -310, z: 160, w: 22, h: 8, d: 18, wallHex: '#a87d52', trimHex: '#451a03', signCol: '#4ade80', name: 'EVERGLADES BOATHOUSE', purpose: 'SWAMP HIDEOUT', action: 'rob_gas' });

    // 8. REGION 5 — GRASSRIVERS & REGION 6 — MOUNT KALAGA (North Highlands & Summit)
    addWalkInBuilding(root, { id: 'kalaga_outpost', x: -80, z: -860, w: 26, h: 10, d: 22, wallHex: '#94a3b8', trimHex: '#1e293b', signCol: '#ef4444', name: 'MT. KALAGA OUTPOST', purpose: 'MOUNTAIN SUMMIT', action: 'safehouse_save' });

    // 9. REGION 7 — LEONIDA KEYS (Southern Island Mansion Finale)
    addWalkInBuilding(root, { id: 'keys_mansion', x: -180, z: 945, w: 34, h: 14, d: 26, wallHex: '#fff1f2', trimHex: '#be123c', signCol: '#ff007f', name: 'LEONIDA KEYS VILLA', purpose: 'SOUTHERN SAFEHOUSE', action: 'safehouse_save' });

    // Populate Lush Palms along Vice City & Keys, and Pine Forests on Mount Kalaga & Ambrosia!
    for (let pz = -100; pz <= 500; pz += 38) {
      addPalmTree(root, 472, pz);
      addPalmTree(root, 412, pz);
      addPalmTree(root, 134, pz);
    }
    [
      [420, 695], [270, 785], [50, 885], [-160, 975], [-210, 935]
    ].forEach(([kx, kz]) => addPalmTree(root, kx, kz));

    for (let i = 0; i < 45; i++) {
      const px = -320 + (i * 67) % 520;
      const pz = -930 + (i * 43) % 580;
      if (Math.hypot(px + 80, pz + 860) > 32 && Math.abs(px + 20) > 22) {
        addPineTree(root, px, pz);
      }
    }

    // Stunt Ramps on Venetian Bridge & Beach
    addStuntRamp(root, 445, 380, 10, 16, 4.2, 'z', 1);
    addStuntRamp(root, 295, 190, 10, 14, 3.6, 'x', -1);

    // Outer Ocean Boundaries (keeps player & map dot cleanly inside Leonida waters)
    WorldPhysics.addBoxCollider(-620, 620, -1080, -1070, 'ocean_north');
    WorldPhysics.addBoxCollider(-620, 620, 1070, 1080, 'ocean_south');
    WorldPhysics.addBoxCollider(-620, -610, -1080, 1080, 'ocean_west');
    WorldPhysics.addBoxCollider(590, 600, -1080, 1080, 'ocean_east');

    scene.add(root);

    // Populate Realistic Pedestrians across Vice City, Port Gellhorn, Ambrosia, Keys
    for (let i = 0; i < 20; i++) {
      const spots = [
        [435, 180 + i * 18],
        [136, 40 + i * 22],
        [275, -330],
        [-95, -240],
        [-165, 965]
      ];
      const sp = spots[i % spots.length];
      new HumanNPC(scene, sp[0] + (Math.random() - 0.5) * 16, sp[1] + (Math.random() - 0.5) * 16);
    }

    // Spawn Fleet Across All Regions of Leonida!
    new RealVehicle(scene, { x: 432, z: 245, type: 'car', color: 0xf43f5e, name: 'Vice Cheetah Classic' });
    new RealVehicle(scene, { x: 410, z: 248, type: 'bike', color: 0x06b6d4, name: 'Leonida Superbike' });
    new RealVehicle(scene, { x: 145, z: 185, type: 'car', color: 0xfacc15, name: 'Banshee 900R' });
    new RealVehicle(scene, { x: 182, z: 162, type: 'cop', name: 'VCPD Cruiser' });
    new RealVehicle(scene, { x: -25, z: 495, type: 'plane', name: 'Escobar Stunt Plane', rotY: Math.PI / 2 });
    new RealVehicle(scene, { x: 25, z: 495, type: 'jet', name: 'Leonida Hydra Jet', rotY: Math.PI / 2 });
    new RealVehicle(scene, { x: 270, z: -340, type: 'car', color: 0x3b82f6, name: 'Gellhorn Muscle GT' });
    new RealVehicle(scene, { x: -102, z: -242, type: 'bike', color: 0x16a34a, name: 'Kalaga Dirt Enduro' });
    new RealVehicle(scene, { x: -290, z: 175, type: 'car', color: 0x64748b, name: 'Everglades Ranger 4x4' });
    new RealVehicle(scene, { x: -158, z: 965, type: 'car', color: 0xe11d48, name: 'Keys Exotic Roadster' });

    new PoliceCarAI(scene, 175, 110);
    new PoliceCarAI(scene, 275, -310);
    Entities.chopper = new PoliceHelicopter(scene);
  }

  // --- REGION NAME DETECTOR FOR HUD ---
  function getCurrentRegionName(pos) {
    if (GameState.act === 'minecraft') return 'MINECRAFT REALM';
    if (GameState.act !== 'leonida') return 'STARTER VICE DISTRICT';
    const x = pos.x, z = pos.z;
    if (z < -650) return 'MOUNT KALAGA';
    if (z < -400) return 'GRASSRIVERS';
    if (x > 170 && z < -160) return 'PORT GELLHORN';
    if (z > 610) return 'LEONIDA KEYS';
    if (x < -120 && z > -160) return 'THE EVERGLADES';
    if (x >= 50 && z >= -160) return 'VICE CITY';
    return 'AMBROSIA';
  }

  // --- SATELLITE RADAR MINIMAP RENDERER (ACCURATE COASTLINES + REGIONS!) ---
  function renderRadarMinimap(activePos, heading, waypoint) {
    const canvas = document.getElementById('minimap');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (GameState.act === 'minecraft') {
      ctx.fillStyle = '#1b4d1b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(w / 2 - 4, h / 2 - 4, 8, 8);
      return;
    }

    // Ocean blue sea backdrop
    ctx.fillStyle = '#072a4a';
    ctx.fillRect(0, 0, w, h);

    const scale = GameState.act === 'leonida' ? 0.08 : 0.25;
    const cx = w / 2, cy = h / 2;
    const mapX = (wx) => cx + (wx - activePos.x) * scale;
    const mapY = (wz) => cy + (wz - activePos.z) * scale;

    if (GameState.act === 'leonida') {
      // Draw Leonida Peninsula Shape matching user's uploaded GTA VI map!
      ctx.fillStyle = '#2f6a3c';
      ctx.beginPath();
      ctx.moveTo(mapX(-420), mapY(-960));
      ctx.lineTo(mapX(300), mapY(-960));
      ctx.lineTo(mapX(380), mapY(-580));
      ctx.lineTo(mapX(380), mapY(-200));
      ctx.lineTo(mapX(250), mapY(-120));
      ctx.lineTo(mapX(250), mapY(560));
      ctx.lineTo(mapX(-80), mapY(590));
      ctx.lineTo(mapX(-440), mapY(340));
      ctx.lineTo(mapX(-480), mapY(-300));
      ctx.closePath();
      ctx.fill();

      // Vice Beach Strip & Starfish Island
      ctx.fillRect(mapX(385), mapY(-140), 135 * scale, 700 * scale);
      ctx.fillRect(mapX(275), mapY(60), 80 * scale, 260 * scale);

      // Leonida Keys Chain
      [[420, 680], [260, 770], [40, 870], [-180, 950]].forEach(([kx, kz]) => {
        ctx.beginPath();
        ctx.arc(mapX(kx), mapY(kz), 60 * scale, 0, Math.PI * 2);
        ctx.fill();
      });

      // Inland Lake & Grassrivers River
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(mapX(-40), mapY(-190), 38 * scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#2d6a36';
      ctx.fillRect(mapX(-240), mapY(-340), 480 * scale, 820 * scale);
    }

    // Building landmarks
    WorldPhysics.buildingZones.forEach(b => {
      ctx.fillStyle = b.action === 'safehouse_save' ? '#ff007f' : (b.action === 'rob_bank' ? '#22c55e' : '#38bdf8');
      ctx.fillRect(mapX(b.x) - 2.5, mapY(b.z) - 2.5, 5, 5);
    });

    // Police pulsing blips when wanted
    if (GameState.wantedLevel > 0) {
      const flash = Date.now() % 360 < 180;
      Entities.policeCars.forEach(p => {
        ctx.fillStyle = flash ? '#ff0044' : '#00f3ff';
        ctx.beginPath();
        ctx.arc(mapX(p.vehicle.group.position.x), mapY(p.vehicle.group.position.z), 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Active Mission GPS Waypoint
    if (waypoint) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(mapX(waypoint.x), mapY(waypoint.z), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Player Direction Arrow at center (0 rad = +Z South/Down on north-up radar)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 5.5);
    ctx.lineTo(3.8, -4.2);
    ctx.lineTo(-3.8, -4.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  let _missionBeacon = null;
  function updateMissionBeacon(scene, wp, timeNow) {
    if (!wp || GameState.act === 'minecraft' || GameState.act === 'portal' || GameState.inMenu) {
      if (_missionBeacon) _missionBeacon.visible = false;
      return;
    }
    if (!_missionBeacon || _missionBeacon.parent !== scene) {
      _missionBeacon = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 2.1, 140, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 70;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.4, 3.2, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.3, 0),
        new THREE.MeshBasicMaterial({ color: 0xfde047, wireframe: false })
      );
      diamond.position.y = 6.5;
      _missionBeacon.add(beam, ring, diamond);
      scene.add(_missionBeacon);
    }
    _missionBeacon.visible = true;
    const gy = Math.max(0.2, WorldPhysics.getGroundHeight(wp.x, wp.z));
    _missionBeacon.position.set(wp.x, gy, wp.z);
    if (_missionBeacon.children[2]) {
      _missionBeacon.children[2].rotation.y = (timeNow || 0) * 0.003;
      _missionBeacon.children[2].position.y = 6.5 + Math.sin((timeNow || 0) * 0.004) * 1.1;
    }
  }

  global.buildIntroWorld = buildIntroWorld;
  global.buildLeonidaWorld = buildLeonidaWorld;
  global.getCurrentRegionName = getCurrentRegionName;
  global.renderRadarMinimap = renderRadarMinimap;
  global.updateMissionBeacon = updateMissionBeacon;
})(window);
