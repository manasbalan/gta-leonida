/* ============================================================================
   VICE LEONIDA: STORYLINE, ROAST QUEUE (PRESERVED), PARACHUTE, CONTROLS,
   DRAG-TO-EXCHANGE WEAPON WHEEL, FULLSCREEN MAP, SAVE/LOAD & MAIN GAME LOOP
   ============================================================================ */

(function (global) {
  'use strict';

  // --- THREE.JS SCENE & RENDERER SETUP ---
  const getW = () => Math.max(window.innerWidth || document.documentElement.clientWidth || 0, 360);
  const getH = () => Math.max(window.innerHeight || document.documentElement.clientHeight || 0, 270);

  const container = document.getElementById('game-container');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x5eb8ff);
  scene.fog = new THREE.FogExp2(0x88ccff, 0.0011);

  const camera = new THREE.PerspectiveCamera(65, getW() / getH(), 0.25, 2200);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(getW(), getH());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  function updateViewportSize() {
    const w = getW(), h = getH();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', updateViewportSize);
  window.addEventListener('orientationchange', () => setTimeout(updateViewportSize, 150));

  SkySystem.init(scene);

  // --- PLAYER & INITIAL ACT 1 BUILD ---
  const player = new HumanCharacter(true);
  scene.add(player.group);
  global.player = player;
  global.camera = camera;

  buildIntroWorld(scene);
  player.group.position.set(-55, 0, -108); // Clean open driveway in front of Ocean View Safehouse!

  // Camera state (Clean 360 Orbit looking forward from behind player, zero wall clipping!)
  let camOrbitYaw = 0;
  let camOrbitPitch = 0.22;
  let camTargetYaw = 0;
  let camTargetPitch = 0.22;
  let camDragPointerId = null;
  let camDragLastX = 0;
  let camDragLastY = 0;

  // --- PRESERVED CUSTOM ROBBERY & KILL ROASTS (ACT 1) ---
  const DEV_ROBBERY_QUOTES = [
    'Picha karane engilum verude vidu',
    'Adum mukki',
    'Valla panikum poda daridravasi',
    'Enthina bro ithrayum aathirthi'
  ];
  let _lastRobberyQuoteTime = 0;

  global.onPersonRobbed = function () {
    if (GameState.act !== 'intro') return;
    const now = performance.now();
    if (now - _lastRobberyQuoteTime > 12000) {
      _lastRobberyQuoteTime = now;
      const q = DEV_ROBBERY_QUOTES[Math.floor(Math.random() * DEV_ROBBERY_QUOTES.length)];
      DialogueQueue.enqueue({ speaker: 'Game Dev', message: q, duration: 8500 });
    }
  };

  global.onPersonKilled = function (victimType) {
    if (GameState.act !== 'intro') return;
    if (!GameState.hasKilledFirstPerson) {
      GameState.hasKilledFirstPerson = true;
      DialogueQueue.enqueue({
        speaker: 'Game Dev',
        message: 'maan what did he even do to you',
        duration: 8500
      });
    }
  };

  let _lastCrashRoastTime = 0;
  global.onVehicleSevereCrash = function (vehicle) {
    if (GameState.act !== 'intro') return;
    const now = performance.now();
    if (now - _lastCrashRoastTime > 20000) {
      _lastCrashRoastTime = now;
      DialogueQueue.enqueue({
        speaker: 'Game Dev',
        message: vehicle.isPlane ? 'Vimanam parathaan ariyillel enthina keriyath?' : 'Odikan areelengil nadannu podu',
        duration: 8000
      });
    }
  };

  // --- HUD HELPERS ---
  global.addCash = function (amt) {
    GameState.cash = Math.max(0, GameState.cash + amt);
    const el = document.getElementById('cash-val');
    if (el) el.innerText = GameState.cash.toLocaleString();
  };

  global.updateHealthUI = function () {
    const pct = Math.max(0, (GameState.health / GameState.maxHealth) * 100);
    const bar = document.getElementById('health-bar');
    const num = document.getElementById('health-num');
    if (bar) bar.style.width = pct + '%';
    if (num) num.innerText = Math.max(0, Math.round(GameState.health));
  };

  global.damagePlayer = function (amt) {
    if (GameState.isDead || GameState.isBusted || GameState.isPaused) return;
    GameState.health -= amt;
    global.updateHealthUI();
    if (GameState.health <= 0) global.killPlayer();
  };

  // Notice: 5-Star Auto-Jail Escort REMOVED per user request! Normal GTA pursuit up to 5 Stars.
  global.setWantedLevel = function (stars) {
    GameState.wantedLevel = Math.max(0, Math.min(5, stars));
    GameState.wantedTimer = 24;
    document.querySelectorAll('.wanted-star').forEach((el, idx) => {
      el.classList.toggle('active', idx < GameState.wantedLevel);
    });
    Sound.updateSiren(GameState.wantedLevel > 0);
  };

  global.killPlayer = function (onRespawn) {
    if (GameState.isDead || GameState.isBusted) return;
    GameState.isDead = true;
    Sound.playOof();
    if (GameState.inVehicle) global.toggleVehicle();

    const ds = document.getElementById('death-screen');
    const title = document.getElementById('death-title');
    const desc = document.getElementById('death-desc');
    if (title) { title.innerText = 'WASTED'; title.style.color = '#dc2626'; }
    const bill = Math.min(GameState.cash, 200);
    if (desc) desc.innerText = bill > 0 ? `Wasted! -$${bill} Hospital Bill` : 'Wasted! Respawning at Safehouse';
    if (ds) ds.style.display = 'flex';

    setTimeout(() => {
      GameState.isDead = false;
      GameState.health = 100;
      GameState.cash = Math.max(0, GameState.cash - bill);
      global.setWantedLevel(0);
      global.updateHealthUI();
      global.addCash(0);

      const cp = GameState.act === 'leonida'
        ? (GameState.activeCheckpoint || { x: 422, z: 245 })
        : { x: -55, z: -108 };
      const gy = Math.max(0, WorldPhysics.getGroundHeight(cp.x, cp.z));
      player.group.position.set(cp.x, gy, cp.z);
      player.group.rotation.y = 0;
      GameState.isSwimming = false;
      // If died mid-mission gunfight, reset chapter ambush so returning respawns full squad cleanly
      if (GameState.act === 'leonida' && _spawnedChTag) {
        const rem = Entities.enemies.filter(e => !e.isDead && e.missionTag === _spawnedChTag).length;
        if (rem > 0) {
          Entities.npcs = Entities.npcs.filter(n => {
            if (n.missionTag === _spawnedChTag) { scene.remove(n.group); return false; }
            return true;
          });
          Entities.enemies = Entities.enemies.filter(e => e.missionTag !== _spawnedChTag);
          _spawnedChTag = '';
        }
      }
      if (ds) ds.style.display = 'none';

      if (typeof onRespawn === 'function') {
        setTimeout(onRespawn, 350);
      } else if (GameState.act === 'intro') {
        DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Ninte oru karyam... hospital bill njan kodukano?', duration: 7000 });
      }
    }, 2400);
  };

  global.bustPlayer = function () {
    if (GameState.isBusted || GameState.isDead) return;
    GameState.isBusted = true;
    try {
      policeCatchAudio.currentTime = 0;
      policeCatchAudio.play().catch(() => {});
    } catch (e) {}
    Sound.playSiren();
    if (GameState.inVehicle) global.toggleVehicle();

    const ds = document.getElementById('death-screen');
    const title = document.getElementById('death-title');
    const desc = document.getElementById('death-desc');
    if (title) { title.innerText = 'BUSTED'; title.style.color = '#00f3ff'; }
    const bail = Math.min(GameState.cash, 100);
    if (desc) desc.innerText = bail > 0 ? `Arrested by Police! -$${bail} Bail` : 'Arrested by Police!';
    if (ds) ds.style.display = 'flex';

    setTimeout(() => {
      GameState.isBusted = false;
      GameState.health = 100;
      GameState.cash = Math.max(0, GameState.cash - bail);
      global.setWantedLevel(0);
      global.updateHealthUI();
      global.addCash(0);

      const rel = GameState.act === 'leonida' ? { x: 192, z: 162 } : { x: 55, z: 75 };
      const gy = Math.max(0, WorldPhysics.getGroundHeight(rel.x, rel.z));
      player.group.position.set(rel.x, gy, rel.z);
      GameState.isSwimming = false;
      if (GameState.act === 'leonida' && _spawnedChTag) {
        const rem = Entities.enemies.filter(e => !e.isDead && e.missionTag === _spawnedChTag).length;
        if (rem > 0) {
          Entities.npcs = Entities.npcs.filter(n => {
            if (n.missionTag === _spawnedChTag) { scene.remove(n.group); return false; }
            return true;
          });
          Entities.enemies = Entities.enemies.filter(e => e.missionTag !== _spawnedChTag);
          _spawnedChTag = '';
        }
      }
      if (ds) ds.style.display = 'none';

      if (GameState.act === 'intro') {
        DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Policeinte kayyil poi koduthu... nannayi', duration: 7000 });
      }
    }, 2400);
  };

  // --- MISSION & STORY CAMPAIGN SYSTEM ---
  const IntroMissions = [
    { id: 1, title: 'VISIT BURGER SHOT', desc: 'Eat at Burger Shot (-55, -42) or explore before sunset!', tx: -55, tz: -42 },
    { id: 2, title: 'BANK HEIST', desc: 'Hit Vice National Bank (55, -48) and watch for Evening!', tx: 55, tz: -48 }
  ];

  // Serious 8-Chapter GTA VI Leonida Storyline across ALL 7 Map Regions!
  const LeonidaChapters = [
    { id: 1, region: 'Vice City', title: 'CH 1: LEONIDA ARRIVAL', desc: 'Touch down in Vice Beach. Eat & gear up at Burger Shot (112, 150) or Ammu-Nation (192, 240).', tx: 112, tz: 150 },
    { id: 2, region: 'Vice City', title: 'CH 2: VICE NATIONAL VAULT', desc: 'Hit Vice National Bank (112, 230), crack the vault & lose heat at Pay N Spray (192, 50)!', tx: 112, tz: 230 },
    { id: 3, region: 'Port Gellhorn', title: 'CH 3: PORT GELLHORN DOCKS', desc: 'Drive North-East to Port Gellhorn Docks (295, -360) & neutralize 4 Cartel Enforcers!', tx: 295, tz: -360 },
    { id: 4, region: 'Ambrosia', title: 'CH 4: AMBROSIA AMBUSH', desc: 'Head to Ambrosia Diner ( -115, -260) in central Leonida & eliminate the 5 Syndicate Hitmen!', tx: -115, tz: -260 },
    { id: 5, region: 'The Everglades', title: 'CH 5: EVERGLADES RUN', desc: 'Track smugglers into The Everglades Boathouse (-310, 160) & clear 5 Swamp Militia!', tx: -310, tz: 160 },
    { id: 6, region: 'Mount Kalaga', title: 'CH 6: MOUNT KALAGA SUMMIT', desc: 'Ascend north past Grassrivers to Mount Kalaga Outpost (-80, -860) & take out the Cartel Lieutenant!', tx: -80, tz: -860 },
    { id: 7, region: 'Vice City', title: 'CH 7: TOP GUN AIR PATROL', desc: 'Take off from Vice Intl Airport (55, 430) & fly through 4 coastal air rings above Vice Bay!', tx: -25, tz: 495 },
    { id: 8, region: 'Leonida Keys', title: 'CH 8: LEONIDA KEYS FINALE', desc: 'Cross the Overseas Highway bridges South to Leonida Keys Villa (-180, 945) & claim Leonida!', tx: -180, tz: 945 }
  ];

  let activeSkyRings = [];
  let skyRingGroup = null;
  function setupTopGunRings() {
    if (skyRingGroup) scene.remove(skyRingGroup);
    skyRingGroup = new THREE.Group();
    const pts = [
      new THREE.Vector3(240, 48, 380),
      new THREE.Vector3(350, 56, 200),
      new THREE.Vector3(340, 62, 10),
      new THREE.Vector3(180, 52, 160)
    ];
    activeSkyRings = pts.map(p => {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(14, 1.1, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0x00f3ff })
      );
      m.position.copy(p);
      m.lookAt(p.x + 20, p.y, p.z - 40);
      skyRingGroup.add(m);
      return { pos: p, mesh: m, passed: false };
    });
    scene.add(skyRingGroup);
  }

  function updateMissionHUD() {
    const tagEl = document.getElementById('mission-tag');
    const txtEl = document.getElementById('mission-text');
    if (GameState.act === 'leonida') {
      const ch = LeonidaChapters[GameState.leonidaChapter - 1] || LeonidaChapters[0];
      if (tagEl) tagEl.innerText = `CH ${ch.id}/8`;
      if (txtEl) txtEl.innerText = ch.desc;
    } else if (GameState.act === 'minecraft') {
      if (tagEl) tagEl.innerText = 'MINECRAFT';
      if (txtEl) txtEl.innerText = 'Mine blocks, place blocks or detonate TNT before portal opens!';
    } else {
      const m = IntroMissions[GameState.currentMission - 1] || IntroMissions[0];
      if (tagEl) tagEl.innerText = `TASK ${m.id}`;
      if (txtEl) txtEl.innerText = m.desc;
    }
  }

  function getActiveWaypoint() {
    if (GameState.act === 'leonida') {
      if (GameState.leonidaChapter === 2 && GameState.leonidaStep === 1) return { x: 192, z: 50 };
      const ch = LeonidaChapters[GameState.leonidaChapter - 1] || LeonidaChapters[0];
      return { x: ch.tx, z: ch.tz };
    }
    if (GameState.act === 'intro') {
      const m = IntroMissions[GameState.currentMission - 1] || IntroMissions[0];
      return { x: m.tx, z: m.tz };
    }
    return null;
  }

  function advanceLeonidaChapter(nextCh) {
    GameState.leonidaChapter = nextCh;
    GameState.leonidaStep = 0;
    updateMissionHUD();
    const ch = LeonidaChapters[nextCh - 1];
    if (ch) {
      ToastManager.show(`⭐ NEW CHAPTER: ${ch.title}`);
      if (!GameState.unlockedRegions.includes(ch.region)) GameState.unlockedRegions.push(ch.region);
      if (nextCh === 7) setupTopGunRings();
    }
    SaveManager.saveGame(player, `Chapter ${nextCh}`);
  }

  // Handle Enemy Eliminations for Chapters 3, 4, 5, 6, 8
  global.onEnemyEliminated = function (enemy) {
    if (GameState.act !== 'leonida' || !enemy.missionTag) return;
    const remaining = Entities.enemies.filter(e => !e.isDead && e.missionTag === enemy.missionTag).length;
    ToastManager.show(`💀 Targets remaining: ${remaining}`);
    if (remaining === 0) {
      Sound.playCash();
      if (enemy.missionTag === 'ch3_port') {
        global.addCash(15000);
        DialogueQueue.enqueue({ speaker: 'Jason', message: 'Port Gellhorn docks are clear. Grabbed the manifest — Ambrosia diner is next.', duration: 6500, onComplete: () => advanceLeonidaChapter(4) });
      } else if (enemy.missionTag === 'ch4_ambrosia') {
        global.addCash(20000);
        DialogueQueue.enqueue({ speaker: 'Lucia', message: 'Syndicate ambush handled. Their smugglers fled southwest into The Everglades.', duration: 6500, onComplete: () => advanceLeonidaChapter(5) });
      } else if (enemy.missionTag === 'ch5_everglades') {
        global.addCash(25000);
        DialogueQueue.enqueue({ speaker: 'Jason', message: 'Everglades militia wiped out. Cartel boss is hiding at the Mount Kalaga summit!', duration: 6500, onComplete: () => advanceLeonidaChapter(6) });
      } else if (enemy.missionTag === 'ch6_kalaga') {
        global.addCash(35000);
        DialogueQueue.enqueue({ speaker: 'Lucia', message: 'Mount Kalaga outpost secured! Head south to Escobar Intl Airport for air patrol.', duration: 6500, onComplete: () => advanceLeonidaChapter(7) });
      } else if (enemy.missionTag === 'ch8_keys') {
        global.addCash(100000);
        SaveManager.saveGame(player, 'Story Complete');
        DialogueQueue.enqueue({
          speaker: 'Lucia & Jason',
          message: 'Leonida is ours! From Vice Beach to Mount Kalaga and the Keys — story complete!',
          subtext: 'CAMPAIGN COMPLETED • +$100,000 BONUS • FREE ROAM SAVED!',
          duration: 12000
        });
      }
    }
  };

  // --- BUILDING INTERACTIONS (ACT 1 + LEONIDA) ---
  function executeBuildingAction(z) {
    if (z.action === 'safehouse_save') {
      GameState.health = 100;
      global.updateHealthUI();
      GameState.activeCheckpoint = { id: z.id, name: z.name, x: z.entryX, z: z.entryZ };
      SaveManager.saveGame(player, z.name);
      ToastManager.show(`🏠 ${z.name}: Full Health & Game Saved!`);
    } else if (z.action === 'heal_player') {
      GameState.health = 100;
      global.updateHealthUI();
      Sound.playCash();
      ToastManager.show('🍔 BURGER SHOT: Full Health Restored!');
      if (GameState.act === 'intro' && GameState.currentMission === 1) {
        GameState.currentMission = 2;
        updateMissionHUD();
        if (!GameState.hasAnsweredExamQuestion) {
          GameState.hasAnsweredExamQuestion = true;
          DialogueQueue.enqueue({
            speaker: 'Game Dev',
            message: 'Mission 1 kazhinju! Pakshe ente exam question solve cheyyathe pokalle...',
            duration: 4800,
            onComplete: () => showExamModal()
          });
        }
      } else if (GameState.act === 'leonida' && GameState.leonidaChapter === 1) {
        DialogueQueue.enqueue({
          speaker: 'Lucia',
          message: 'Ready to make real money. Vice National Bank is just a block south — let’s hit the vault.',
          duration: 6000,
          onComplete: () => advanceLeonidaChapter(2)
        });
      }
    } else if (z.action === 'rob_gas') {
      global.addCash(1500);
      global.setWantedLevel(Math.min(5, GameState.wantedLevel + 2));
      Sound.playCash();
      ToastManager.show('💰 ROBBED REGISTER! +$1,500 • Police Dispatched!');
    } else if (z.action === 'rob_bank') {
      global.addCash(25000);
      global.setWantedLevel(4);
      Sound.playCash();
      ToastManager.show('💎 BANK VAULT CRACKED! +$25,000 • 4-STAR WANTED!');
      if (GameState.act === 'intro') {
        DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Valla panikum poda daridravasi', duration: 8000 });
      } else if (GameState.act === 'leonida' && GameState.leonidaChapter === 2) {
        GameState.leonidaStep = 1;
        updateMissionHUD();
        DialogueQueue.enqueue({
          speaker: 'Jason',
          message: 'Vault is empty and VCPD is swarming! Get to Pay N Spray up the street to ditch the heat!',
          duration: 6500
        });
      }
    } else if (z.action === 'pay_n_spray') {
      if (GameState.inVehicle && GameState.currentVehicle) {
        GameState.currentVehicle.health = GameState.currentVehicle.maxHealth;
      }
      global.setWantedLevel(0);
      Sound.playCash();
      ToastManager.show("🚗 PAY 'N' SPRAY: Repaired & Wanted Level Cleared!");
      if (GameState.act === 'leonida' && GameState.leonidaChapter === 2 && GameState.leonidaStep === 1) {
        DialogueQueue.enqueue({
          speaker: 'Lucia',
          message: 'Heat is off. Our next move is up north at Port Gellhorn Docks.',
          duration: 6000,
          onComplete: () => advanceLeonidaChapter(3)
        });
      }
    } else if (z.action === 'police_station') {
      global.setWantedLevel(3);
      ToastManager.show('🚨 RESTRICTED VCPD HQ! 3-STAR SWAT ALERT!');
    } else if (z.action === 'club_dance') {
      GameState.health = Math.min(100, GameState.health + 25);
      global.updateHealthUI();
      ToastManager.show('💃 CLUB MALIBU: Vibe + Health +25!');
      if (GameState.act === 'intro') {
        DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Dance kalikkan alla mission cheyyan paranjath!', duration: 8000 });
      }
    } else if (z.action === 'ammu_nation') {
      if (GameState.cash < 200) {
        ToastManager.show('❌ Need $200 for Full Ammo Crate!');
      } else {
        global.addCash(-200);
        GameState.ammo.pistol += 60;
        GameState.ammo.smg += 150;
        GameState.ammo.shotgun += 24;
        GameState.ammo.rifle += 90;
        GameState.ammo.rpg += 6;
        GameState.ammo.grenade += 5; // Fixed plural bug!
        Sound.playCash();
        Sound.playGunshot('pistol');
        player.updateWeaponBadge();
        ToastManager.show('🔫 AMMU-NATION: All Ammo Refilled! -$200');
      }
    } else if (z.action === 'cargo_docks') {
      ToastManager.show('⚓ PORT GELLHORN INDUSTRIAL DOCKS');
    } else if (z.action === 'airport_visit') {
      ToastManager.show('✈️ VICE INTL AIRPORT — Check Runway for Jets!');
    }
  }

  // --- ACT 1 -> ACT 2 (MINECRAFT 15s) -> ACT 3 (STRAIGHT SKY DROP + PARACHUTE + LEONIDA) ---
  global.enterMinecraftRealm = function () {
    if (global.ActiveIntroTRex) global.ActiveIntroTRex.despawn(true);
    GameState.act = 'minecraft';
    if (GameState.inVehicle) global.toggleVehicle();
    global.setWantedLevel(0);
    DialogueQueue.clear();

    // Hide city world visually during Minecraft adventure
    if (global._activeWorldGroup) global._activeWorldGroup.visible = false;
    Entities.npcs.forEach(n => n.group.visible = false);
    Entities.vehicles.forEach(v => v.group.visible = false);

    // Offset Minecraft realm safely away or rebuild
    MinecraftRealm.build(scene);
    player.group.position.set(0.5, MinecraftRealm.getTopY(0.5, 0.5) + 0.5, 0.5);
    player.group.rotation.y = 0;
    GameState.isAiming = false;

    document.getElementById('mc-ui').style.display = 'flex';
    document.getElementById('foot-actions').style.display = 'flex';
    document.getElementById('btn-enter').style.display = 'none';
    document.getElementById('btn-weapon-swap').style.display = 'none';
    document.getElementById('crosshair').style.display = 'none';
    updateMissionHUD();
    ToastManager.show('⛏️ WELCOME TO MINECRAFT REALM! Mine, Place Blocks & Ignite TNT!');
  };

  global.finishPortalToLeonida = function () {
    if (global.ActiveIntroTRex) global.ActiveIntroTRex.despawn(true);
    document.getElementById('mc-ui').style.display = 'none';
    document.getElementById('crosshair').style.display = 'none';
    document.getElementById('btn-enter').style.display = 'flex';
    document.getElementById('btn-weapon-swap').style.display = 'flex';
    MinecraftRealm.clear(scene);

    // Switch seamlessly into REALISTIC GTA VI LEONIDA OPEN WORLD!
    GameState.act = 'leonida';
    GameState.timeOfDay = 10.5; // Bright clear Leonida morning for dramatic skydiving view!
    buildLeonidaWorld(scene);

    // Clear silly Act 1 roasts/jokes and start serious GTA VI Leonida!
    DialogueQueue.clear();
    GameState.leonidaChapter = 1;
    GameState.leonidaStep = 0;
    updateMissionHUD();

    // Start Sky-Drop at 260m directly above Ocean Beach / Vice City!
    GameState.isSwimming = false;
    player.group.position.set(432, 260, 235);
    player.group.rotation.set(0, Math.PI, 0);
    player.velocity.set(0, -14, 0);
    camOrbitPitch = 0.25;
    camTargetPitch = 0.25;
    GameState.isParachuting = true;
    GameState.parachuteDeployed = false;
    document.getElementById('parachute-btn-wrap').style.display = 'flex';
    document.getElementById('foot-actions').style.display = 'none';
    ToastManager.show('🪂 SKYDROP OVER GTA VI LEONIDA! Tap OPEN PARACHUTE!');
  };

  function deployParachute() {
    if (!GameState.isParachuting || GameState.parachuteDeployed) return;
    GameState.parachuteDeployed = true;
    Sound.playParachute();
    player.velocity.y = Math.max(player.velocity.y, -11);
    document.getElementById('parachute-btn-wrap').style.display = 'none';
    ToastManager.show('🪂 PARACHUTE DEPLOYED! Glide onto Vice Beach!');
  }

  // --- EXAM MODAL (PRESERVED QUIZ TEXT & RESPONSES!) ---
  function showExamModal() {
    const m = document.getElementById('exam-modal');
    if (m) { m.style.display = 'flex'; GameState.isPaused = true; }
  }
  global.answerExamQuestion = function (option) {
    const m = document.getElementById('exam-modal');
    if (m) { m.style.display = 'none'; GameState.isPaused = false; }
    if (option === 4) {
      Sound.playCash();
      DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Aaah my bad...! Sthalam mari poi!', subtext: 'DEVELOPER FAILED • YOU DEFEATED THE EXAM!', duration: 9000 });
    } else if (option === 3) {
      Sound.playOof();
      DialogueQueue.enqueue({ speaker: 'Game Dev', message: ' Excellent! Ennalum negative engane kiiti ', duration: 8000 });
    } else {
      Sound.playWhistle();
      DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Wrong one', duration: 6000 });
    }
  };

  // --- VEHICLE ENTER / EXIT (BUG-FIXED: No instant cop bust, clears scope!) ---
  global.toggleVehicle = function () {
    if (GameState.act === 'minecraft' || GameState.isParachuting) return;
    if (GameState.inVehicle && GameState.currentVehicle) {
      const v = GameState.currentVehicle;
      v.driver = null;
      GameState.inVehicle = false;
      GameState.currentVehicle = null;

      const exitX = v.group.position.x + (v.isBike ? 1.6 : 2.8);
      const exitZ = v.group.position.z;
      const safe = WorldPhysics.moveWithSlide(v.group.position.x, v.group.position.z, exitX, exitZ, 0.5, v.group.position.y);
      const gy = Math.max(0, WorldPhysics.getGroundHeight(safe.x, safe.z));
      player.group.position.set(safe.x, gy, safe.z);
      player.group.scale.set(1, 1, 1);
      player.velocity.set(0, 0, 0);
      player.group.visible = true;

      document.getElementById('vehicle-hud').style.display = 'none';
      document.getElementById('car-pedals').style.display = 'none';
      document.getElementById('plane-controls').style.display = 'none';
      document.getElementById('tank-controls').style.display = 'none';
      document.getElementById('foot-actions').style.display = 'flex';
      ToastManager.show(`Exited ${v.name}`);
      return;
    }

    let nearest = null;
    let bestScore = 6.5;
    Entities.vehicles.forEach(v => {
      if (v.isDead) return;
      const d = Math.hypot(player.group.position.x - v.group.position.x, player.group.position.z - v.group.position.z);
      if (d - v.radius < bestScore && Math.abs(player.group.position.y - v.group.position.y) < 4) {
        bestScore = d - v.radius;
        nearest = v;
      }
    });
    if (!nearest) return;

    // Clear 4X Scope cleanly before entering!
    if (GameState.isAiming) toggleAimScope(false);

    nearest.driver = player;
    GameState.inVehicle = true;
    GameState.currentVehicle = nearest;
    document.getElementById('vehicle-hud').style.display = 'flex';
    document.getElementById('foot-actions').style.display = 'none';
    Sound.playHorn();

    if (nearest.isPolice) {
      Entities.policeCars.forEach(pc => { if (pc.vehicle === nearest) pc.disabled = true; });
      global.setWantedLevel(Math.max(1, GameState.wantedLevel));
      ToastManager.show('🚨 Hijacked VCPD Cruiser!');
      if (GameState.act === 'intro') {
        DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Police vandiyum kondu evidekk... Patunna paniki poya pore!', duration: 8500 });
      }
    }

    if (nearest.isPlane) {
      document.getElementById('plane-controls').style.display = 'flex';
      document.getElementById('car-pedals').style.display = 'none';
      document.getElementById('tank-controls').style.display = 'none';
      global.setWantedLevel(Math.max(3, GameState.wantedLevel));
      ToastManager.show(`✈️ Piloting ${nearest.name}`);

      // Act 1 Airplane Theft Sequence (Proper queued reading time before blast!)
      if (GameState.act === 'intro' && !GameState.hasStolenFirstPlane) {
        GameState.hasStolenFirstPlane = true;
        DialogueQueue.enqueue({
          speaker: 'Game Dev',
          message: 'Adu kond ninak enda karyam',
          duration: 5000,
          onComplete: () => {
            if (GameState.act === 'intro' && GameState.inVehicle && GameState.currentVehicle && GameState.currentVehicle.isPlane) {
              const plane = GameState.currentVehicle;
              global.toggleVehicle();
              createExplosion(scene, plane.group.position.clone(), 16, 0);
              plane.takeDamage(999);
              global.killPlayer(() => {
                DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Valla avashyam undayno task cheyda pore ', duration: 9000 });
              });
            }
          }
        });
      }
    } else if (nearest.isTank) {
      document.getElementById('car-pedals').style.display = 'flex';
      document.getElementById('plane-controls').style.display = 'none';
      document.getElementById('tank-controls').style.display = 'flex';
      ToastManager.show('💣 Driving Rhino Tank!');
    } else {
      document.getElementById('car-pedals').style.display = 'flex';
      document.getElementById('plane-controls').style.display = 'none';
      document.getElementById('tank-controls').style.display = 'none';
      ToastManager.show(`🚗 Driving: ${nearest.name}`);
    }
  };

  // --- ACTIONS & SHOOTING (3D PITCH + SOFT AIM ASSIST + PRESERVED EMPTY-AMMO ROASTS!) ---
  let _isHoldingFire = false;
  let _autoFireTimer = 0;
  let _savedCamPitch = 0.22;

  function findSoftAimTarget(origin, forward) {
    let best = null;
    let bestScore = 0.72; // ~44 deg front cone
    const checkList = [];
    Entities.npcs.forEach(n => {
      if (!n.isDead && n.group.visible && (n.isHostile || GameState.wantedLevel > 0)) checkList.push(n);
    });
    Entities.cops.forEach(c => {
      if (!c.isDead && c.group.visible) checkList.push(c);
    });
    if (global.ActiveCreeper && !global.ActiveCreeper.isDead) checkList.push(global.ActiveCreeper);

    const toTgt = new THREE.Vector3();
    for (let t of checkList) {
      toTgt.set(t.group.position.x - origin.x, (t.group.position.y + 1.15) - origin.y, t.group.position.z - origin.z);
      const dist = toTgt.length();
      if (dist > 28 || dist < 0.8) continue;
      toTgt.divideScalar(dist);
      const dot = forward.dot(toTgt);
      if (dot > bestScore) {
        bestScore = dot;
        best = toTgt.clone();
      }
    }
    return best;
  }

  function handleAction() {
    if (GameState.isPaused || GameState.inMenu) return;

    if (GameState.act === 'minecraft') {
      MinecraftRealm.interact(camera, player.group.position, player.group.rotation.y, 'auto');
      return;
    }

    if (GameState.isSwimming) {
      ToastManager.show('🌊 Swim back onto shore before shooting!');
      return;
    }

    const pPos = player.group.position;
    let interacted = false;
    WorldPhysics.buildingZones.forEach(z => {
      if (Math.hypot(pPos.x - z.x, pPos.z - z.z) < z.radius) {
        executeBuildingAction(z);
        interacted = true;
      }
    });
    if (interacted && (GameState.currentWeapon === 'fists' || GameState.currentWeapon === 'knife')) return;

    const w = GameState.currentWeapon;
    if (w === 'fists' || w === 'knife') {
      player.triggerPunch();
      const dmg = w === 'knife' ? 100 : 24;
      Entities.npcs.forEach(n => {
        if (!n.isDead && Math.hypot(pPos.x - n.group.position.x, pPos.z - n.group.position.z) < 2.6) n.takeDamage(dmg, w);
      });
      Entities.cops.forEach(c => {
        if (!c.isDead && c.group.visible && Math.hypot(pPos.x - c.group.position.x, pPos.z - c.group.position.z) < 2.6) c.takeDamage(dmg, w);
      });
      if (global.ActiveCreeper && !global.ActiveCreeper.isDead && Math.hypot(pPos.x - global.ActiveCreeper.group.position.x, pPos.z - global.ActiveCreeper.group.position.z) < 2.8) {
        global.ActiveCreeper.takeDamage(dmg);
      }
      return;
    }

    const emptyRoasts = {
      pistol: 'Ammo teernada ',
      smg: 'Ammo teernu ',
      shotgun: 'Haaa aduta gun eduku ',
      rifle: 'Adum teernu ',
      grenade: 'Allelum grenede ninak ullad alla ',
      rpg: 'Ada gommale '
    };
    if ((GameState.ammo[w] || 0) <= 0) {
      ToastManager.show(`OUT OF ${w.toUpperCase()} AMMO!`);
      if (GameState.act === 'intro' && emptyRoasts[w]) {
        DialogueQueue.enqueue({ speaker: 'Game Dev', message: emptyRoasts[w], duration: 7000 });
      }
      player.setWeapon('fists');
      return;
    }

    GameState.ammo[w]--;
    player.updateWeaponBadge();

    // True 3D aim direction using camOrbitPitch when scoped + soft mobile aim assist un-scoped!
    const aimAngle = GameState.isAiming ? camOrbitYaw : player.group.rotation.y;
    const pitch = GameState.isAiming ? -Math.sin(camOrbitPitch) : 0;
    const horiz = GameState.isAiming ? Math.cos(camOrbitPitch) : 1;
    let forward = new THREE.Vector3(Math.sin(aimAngle) * horiz, pitch, Math.cos(aimAngle) * horiz).normalize();
    const spawnPos = pPos.clone().add(new THREE.Vector3(0, GameState.isAiming ? 1.62 : 1.38, 0)).addScaledVector(forward, 0.9);
    if (!GameState.isAiming) {
      const assisted = findSoftAimTarget(spawnPos, forward);
      if (assisted) forward = assisted;
    }

    if (w === 'grenade') {
      Sound.playPunch();
      new ActiveGrenade(scene, spawnPos, forward);
    } else if (w === 'rpg') {
      Sound.playGunshot('rifle');
      new Projectile(scene, spawnPos, forward, { isRocket: true });
    } else if (w === 'shotgun') {
      Sound.playShotgun();
      for (let i = 0; i < 6; i++) {
        const spr = forward.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.14)).normalize();
        new Projectile(scene, spawnPos, spr, { damage: 22 });
      }
    } else {
      Sound.playGunshot(w);
      new Projectile(scene, spawnPos, forward, { damage: w === 'rifle' ? 42 : 28 });
    }
  }

  function toggleAimScope(forceState) {
    const prev = GameState.isAiming;
    GameState.isAiming = typeof forceState === 'boolean' ? forceState : !GameState.isAiming;
    const scope = document.getElementById('weapon-scope');
    const btnAim = document.getElementById('btn-aim');
    if (GameState.isAiming) {
      if (!prev) _savedCamPitch = camTargetPitch;
      camTargetPitch = 0.0;
      camOrbitPitch = 0.0;
      if (scope) scope.style.display = 'block';
      camera.fov = 28;
      if (btnAim) btnAim.style.background = '#ff007f';
    } else {
      if (prev) camTargetPitch = THREE.MathUtils.clamp(_savedCamPitch, -0.25, 0.55);
      if (scope) scope.style.display = 'none';
      camera.fov = 65;
      if (btnAim) btnAim.style.background = '';
    }
    camera.updateProjectionMatrix();
  }

  // --- INPUT CONTROLS (MULTI-TOUCH + HOLD & DRAG WEAPON EXCHANGE!) ---
  const keys = { forward: false, backward: false, left: false, right: false, jump: false, handbrake: false };
  const keysFromPedals = { forward: false, backward: false };
  global.joyTouchId = null;
  global.joyVector = { x: 0, y: 0 };

  function isInputFocused() {
    const ae = document.activeElement;
    return ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
  }

  window.addEventListener('keydown', (e) => {
    if (isInputFocused()) return;
    if (e.code === 'KeyM') {
      const mm = document.getElementById('map-modal');
      if (mm && mm.style.display === 'flex') closeFullMap();
      else if (!GameState.inMenu) global.openFullMap();
      return;
    }
    if (e.code === 'Escape') {
      const mm = document.getElementById('map-modal');
      if (mm && mm.style.display === 'flex') {
        closeFullMap(); return;
      }
      togglePauseMenu(); return;
    }
    if (GameState.isPaused || GameState.inMenu) return;
    Sound.init();
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.forward = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.backward = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'Space') {
      keys.jump = true;
      keys.handbrake = true;
      if (GameState.isParachuting) deployParachute();
    }
    if (e.code === 'ShiftLeft') GameState.isSprinting = true;
    if (e.code === 'KeyE') global.toggleVehicle();
    if (e.code === 'KeyF') {
      if (!e.repeat) { _isHoldingFire = true; _autoFireTimer = 0.13; handleAction(); }
    }
    if (e.code === 'KeyQ') player.cycleWeapon(1);
    if (e.code === 'KeyH') Sound.playHorn();
    if (e.code === 'KeyR') {
      GameState.radioPlaying = !GameState.radioPlaying;
      ToastManager.show(GameState.radioPlaying ? '📻 Radio: ON' : '📻 Radio: OFF');
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.forward = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.backward = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'Space') { keys.jump = false; keys.handbrake = false; }
    if (e.code === 'KeyF') _isHoldingFire = false;
    if (e.code === 'ShiftLeft') GameState.isSprinting = false;
  });

  // Prevent long-press mobile context menus from interrupting simultaneous two-thumb combat
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // Virtual Joystick (Independent pointerId so user can shoot/swap guns/drag camera simultaneously!)
  const joyZone = document.getElementById('joystick-zone');
  const joyBase = document.getElementById('joystick-base');
  const joyKnob = document.getElementById('joystick-knob');
  let joyOrigin = { x: 0, y: 0 };

  if (joyZone) {
    joyZone.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });
    joyZone.addEventListener('pointerdown', (e) => {
      if (global.joyTouchId !== null || GameState.isPaused) return;
      e.preventDefault();
      global.joyTouchId = e.pointerId;
      try { joyZone.setPointerCapture(e.pointerId); } catch (err) {}
      const rect = joyZone.getBoundingClientRect();
      const half = Math.max(36, (joyBase ? joyBase.offsetWidth : 110) * 0.5);
      joyBase.style.bottom = 'auto';
      joyBase.style.left = `${Math.max(6, e.clientX - rect.left - half)}px`;
      joyBase.style.top = `${Math.max(6, e.clientY - rect.top - half)}px`;
      joyOrigin = { x: e.clientX, y: e.clientY };
      updateJoystick(e.clientX, e.clientY);
      Sound.init();
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId === global.joyTouchId) updateJoystick(e.clientX, e.clientY);
    });
    const endJoy = (e) => {
      if (e.pointerId !== global.joyTouchId) return;
      global.joyTouchId = null;
      global.joyVector = { x: 0, y: 0 };
      joyKnob.style.transform = 'translate3d(0,0,0)';
      joyBase.style.top = '';
      joyBase.style.bottom = '';
      joyBase.style.left = '';
      if (!keysFromPedals.forward) keys.forward = false;
      if (!keysFromPedals.backward) keys.backward = false;
      keys.left = false;
      keys.right = false;
    };
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);
  }

  function updateJoystick(cx, cy) {
    let dx = cx - joyOrigin.x;
    let dy = cy - joyOrigin.y;
    const maxD = 44;
    const dist = Math.hypot(dx, dy);
    if (dist > maxD) { dx = (dx / dist) * maxD; dy = (dy / dist) * maxD; }
    joyKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    global.joyVector.x = dx / maxD;
    global.joyVector.y = dy / maxD;
    keys.forward = global.joyVector.y < -0.22 || keysFromPedals.forward;
    keys.backward = global.joyVector.y > 0.22 || keysFromPedals.backward;
    keys.left = global.joyVector.x < -0.22;
    keys.right = global.joyVector.x > 0.22;
  }

  function bindPointerBtn(id, onDown, onUp) {
    const el = document.getElementById(id);
    if (!el) return;
    const activePtrs = new Set();
    el.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      activePtrs.add(e.pointerId);
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add('active');
      Sound.init();
      if (onDown) onDown(e);
    });
    const up = (e) => {
      activePtrs.delete(e.pointerId);
      if (activePtrs.size === 0) {
        el.classList.remove('active');
        if (onUp) onUp(e);
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  bindPointerBtn('btn-enter', () => global.toggleVehicle());
  bindPointerBtn('btn-punch', () => { _isHoldingFire = true; _autoFireTimer = 0.13; handleAction(); }, () => { _isHoldingFire = false; });
  bindPointerBtn('btn-jump', () => { keys.jump = true; }, () => { keys.jump = false; });
  bindPointerBtn('btn-sprint', () => { GameState.isSprinting = true; }, () => { GameState.isSprinting = false; });
  bindPointerBtn('btn-aim', () => toggleAimScope());
  bindPointerBtn('btn-tank-fire', () => { if (GameState.currentVehicle) GameState.currentVehicle.fireTankCannon(); });
  bindPointerBtn('btn-plane-fire', () => { if (GameState.currentVehicle) GameState.currentVehicle.fireJetWeapons(); });
  bindPointerBtn('btn-gas', () => { keys.forward = true; keysFromPedals.forward = true; }, () => { keysFromPedals.forward = false; if (global.joyVector.y >= -0.22) keys.forward = false; });
  bindPointerBtn('btn-reverse', () => { keys.backward = true; keysFromPedals.backward = true; }, () => { keysFromPedals.backward = false; if (global.joyVector.y <= 0.22) keys.backward = false; });
  bindPointerBtn('btn-plane-gas', () => { keys.forward = true; keysFromPedals.forward = true; }, () => { keysFromPedals.forward = false; if (global.joyVector.y >= -0.22) keys.forward = false; });
  bindPointerBtn('btn-pitch-up', () => { keys.jump = true; keys.forward = true; keysFromPedals.forward = true; }, () => { keys.jump = false; keysFromPedals.forward = false; if (global.joyVector.y >= -0.22) keys.forward = false; });
  bindPointerBtn('btn-pitch-down', () => { keys.backward = true; keysFromPedals.backward = true; }, () => { keysFromPedals.backward = false; if (global.joyVector.y <= 0.22) keys.backward = false; });
  bindPointerBtn('btn-handbrake', () => { keys.handbrake = true; }, () => { keys.handbrake = false; });
  bindPointerBtn('btn-horn', () => Sound.playHorn());
  bindPointerBtn('btn-parachute', () => deployParachute());

  // HOLD & DRAG WEAPON EXCHANGE BAR (Works seamlessly while holding joystick/screen with other thumb!)
  (function setupDragWeaponWheel() {
    const btnSwap = document.getElementById('btn-weapon-swap');
    const strip = document.getElementById('weapon-drag-strip');
    if (!btnSwap || !strip) return;

    const weapons = [
      { id: 'fists', icon: '👊', label: 'Fists' },
      { id: 'knife', icon: '🔪', label: 'Knife' },
      { id: 'pistol', icon: '🔫', label: 'Pistol' },
      { id: 'smg', icon: '⚡', label: 'SMG' },
      { id: 'shotgun', icon: '💥', label: 'Shotgun' },
      { id: 'rifle', icon: '🪖', label: 'Rifle' },
      { id: 'rpg', icon: '🚀', label: 'RPG' },
      { id: 'grenade', icon: '💣', label: 'Grenade' }
    ];

    let swapPtr = null;
    let startX = 0;
    let startY = 0;
    let activeIdx = 0;

    function highlightStrip(idx) {
      strip.innerHTML = weapons.map((w, i) =>
        `<div class="w-pill ${i === idx ? 'selected' : ''}"><span>${w.icon}</span><small>${w.label}</small></div>`
      ).join('');
    }

    btnSwap.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });
    btnSwap.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
    btnSwap.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      swapPtr = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      activeIdx = Math.max(0, weapons.findIndex(w => w.id === GameState.currentWeapon));
      try { btnSwap.setPointerCapture(e.pointerId); } catch (err) {}
      strip.style.display = 'flex';
      highlightStrip(activeIdx);
      Sound.init();
    });

    btnSwap.addEventListener('pointermove', (e) => {
      if (e.pointerId !== swapPtr) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const offsetSteps = Math.round((-dx - dy) / 34);
      const base = Math.max(0, weapons.findIndex(w => w.id === GameState.currentWeapon));
      const newIdx = ((base + offsetSteps) % weapons.length + weapons.length) % weapons.length;
      if (newIdx !== activeIdx) {
        activeIdx = newIdx;
        highlightStrip(activeIdx);
        Sound.playBlockPop(620);
      }
    });

    const releaseSwap = (e) => {
      if (e.pointerId !== swapPtr) return;
      swapPtr = null;
      strip.style.display = 'none';
      const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (moved < 12) {
        player.cycleWeapon(1);
      } else {
        player.setWeapon(weapons[activeIdx].id);
        Sound.playBlockPop(540);
        ToastManager.show(`${weapons[activeIdx].icon} EQUIPPED ${weapons[activeIdx].label.toUpperCase()}`);
      }
    };
    btnSwap.addEventListener('pointerup', releaseSwap);
    btnSwap.addEventListener('pointercancel', releaseSwap);
  })();

  // Minecraft Hotbar Controls
  document.querySelectorAll('.mc-slot').forEach((el, idx) => {
    el.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      MinecraftRealm.selectSlot(idx);
    });
  });
  bindPointerBtn('btn-mc-mine', () => MinecraftRealm.interact(camera, player.group.position, player.group.rotation.y, 'mine'));
  bindPointerBtn('btn-mc-place', () => MinecraftRealm.interact(camera, player.group.position, player.group.rotation.y, 'place'));

  // Free Multi-Touch Camera Orbit Drag anywhere on open screen!
  window.addEventListener('pointerdown', (e) => {
    if (GameState.inMenu || GameState.isPaused) return;
    if (e.target.closest('#joystick-zone, #mobile-actions, #top-bar, #minimap-wrapper, #mission-banner, #btn-cheats, #btn-parachute, #shop-prompt-container, #cheat-modal, #tasks-modal, #exam-modal, #map-modal, #mc-ui, #narrative-dialog, #portrait-rotate-overlay, button')) return;
    if (e.clientX < window.innerWidth * 0.34 && e.clientY > window.innerHeight * 0.5) return;
    if (camDragPointerId === null) {
      camDragPointerId = e.pointerId;
      camDragLastX = e.clientX;
      camDragLastY = e.clientY;
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== camDragPointerId) return;
    const dx = e.clientX - camDragLastX;
    const dy = e.clientY - camDragLastY;
    camDragLastX = e.clientX;
    camDragLastY = e.clientY;
    camTargetYaw -= dx * 0.0055;
    camTargetPitch = THREE.MathUtils.clamp(camTargetPitch + dy * 0.005, -0.25, 1.15);
  });
  const endCam = (e) => { if (e.pointerId === camDragPointerId) camDragPointerId = null; };
  window.addEventListener('pointerup', endCam);
  window.addEventListener('pointercancel', endCam);

  // --- MENUS, SAVE/LOAD, CHEATS & FULLSCREEN LEONIDA MAP ---
  const mainMenu = document.getElementById('main-menu-overlay');
  const btnStart = document.getElementById('btn-start-game');
  const btnLoad = document.getElementById('btn-load-save');
  const btnSaveMenu = document.getElementById('btn-save-game');

  function setMenuVisible(show) {
    GameState.inMenu = show;
    GameState.isPaused = show;
    if (mainMenu) mainMenu.classList.toggle('hidden', !show);
    if (show) ToastManager.hide();
    const dlg = document.getElementById('narrative-dialog');
    if (dlg && DialogueQueue._current) {
      dlg.style.display = show ? 'none' : 'block';
    }
    const topHud = document.getElementById('top-bar');
    const mobAct = document.getElementById('mobile-actions');
    const missBan = document.getElementById('mission-banner');
    const joy = document.getElementById('joystick-zone');
    const mini = document.getElementById('minimap-wrapper');
    const chBtn = document.getElementById('btn-cheats');
    [topHud, mobAct, missBan, joy, mini, chBtn].forEach(el => {
      if (el) el.style.visibility = show ? 'hidden' : 'visible';
    });
    if (!show && btnStart) btnStart.innerText = '▶ RESUME GAME';
  }
  setMenuVisible(true);

  if (btnLoad) {
    btnLoad.style.display = SaveManager.hasSave() ? 'flex' : 'none';
    btnLoad.addEventListener('click', () => {
      const data = SaveManager.loadData();
      if (!data) return;
      Sound.init();
      GameState.character = data.character || 'Lucia';
      player.setGender(GameState.character === 'Lucia');
      GameState.cash = data.cash ?? 500;
      GameState.health = data.health ?? 100;
      GameState.ammo = Object.assign(GameState.ammo, data.ammo || {});
      GameState.timeOfDay = data.timeOfDay ?? 11.5;
      GameState.leonidaChapter = data.leonidaChapter || 1;
      GameState.leonidaStep = data.leonidaStep || 0;
      GameState.activeCheckpoint = data.activeCheckpoint || GameState.activeCheckpoint;
      global.addCash(0);
      global.updateHealthUI();
      player.setWeapon(data.currentWeapon || 'fists');

      if (data.act === 'leonida') {
        GameState.act = 'leonida';
        buildLeonidaWorld(scene);
        const pos = data.pos || { x: 422, y: 0.4, z: 245 };
        player.group.position.set(pos.x, Math.max(0.4, WorldPhysics.getGroundHeight(pos.x, pos.z)), pos.z);
        if (GameState.leonidaChapter === 7) setupTopGunRings();
      } else {
        GameState.act = 'intro';
        buildIntroWorld(scene);
        const pos = data.pos || { x: -55, y: 0, z: -108 };
        player.group.position.set(pos.x, 0, pos.z);
      }
      updateMissionHUD();
      setMenuVisible(false);
      ToastManager.show(`📂 LOADED SAVE (${data.note})!`);
    });
  }

  function tryLockLandscape() {
    const isMobileTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    if (!isMobileTouch) return;
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        rootEl.requestFullscreen({ navigationUI: 'hide' }).then(() => {
          try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {}
        }).catch(() => {
          try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {}
        });
      } else if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } catch (e) {}
  }

  const btnLockLand = document.getElementById('btn-lock-landscape');
  if (btnLockLand) {
    btnLockLand.addEventListener('click', () => {
      tryLockLandscape();
      updateViewportSize();
    });
  }

  let _introStartedOnce = false;
  function startOrResumeGame() {
    Sound.init();
    try { if (global.dinoScreamAudio) global.dinoScreamAudio.load(); } catch (e) {}
    tryLockLandscape();
    setMenuVisible(false);
    if (!_introStartedOnce) {
      _introStartedOnce = true;
      updateMissionHUD();
      ToastManager.show('🌴 WELCOME TO VICE CITY! WATCH THE SKY TURN TO EVENING...');
      DialogueQueue.enqueue({
        speaker: 'Game Dev',
        message: "Don't expect too much, cause the developer is having exam ;)",
        subtext: 'Enjoy the game !',
        duration: 7000
      });
    }
  }
  if (btnStart) btnStart.addEventListener('click', startOrResumeGame);
  if (btnSaveMenu) btnSaveMenu.addEventListener('click', () => {
    SaveManager.saveGame(player);
    if (btnLoad) btnLoad.style.display = 'flex';
  });

  const btnMenuChar = document.getElementById('btn-menu-char');
  if (btnMenuChar) {
    btnMenuChar.addEventListener('click', () => {
      const toJason = GameState.character === 'Lucia';
      GameState.character = toJason ? 'Jason' : 'Lucia';
      player.setGender(!toJason);
      document.getElementById('char-name').innerText = GameState.character.toUpperCase();
      btnMenuChar.innerText = `👤 CHARACTER: ${GameState.character.toUpperCase()}`;
    });
  }

  const btnMenuRadio = document.getElementById('btn-menu-audio');
  if (btnMenuRadio) {
    btnMenuRadio.addEventListener('click', () => {
      GameState.radioPlaying = !GameState.radioPlaying;
      btnMenuRadio.innerText = `📻 RADIO: VICE FM (${GameState.radioPlaying ? 'ON' : 'OFF'})`;
    });
  }

  const btnMenuCtrl = document.getElementById('btn-menu-controls');
  const ctrlModal = document.getElementById('controls-modal');
  const btnCloseCtrl = document.getElementById('btn-close-controls');
  if (btnMenuCtrl && ctrlModal) btnMenuCtrl.addEventListener('click', () => { ctrlModal.style.display = ctrlModal.style.display === 'flex' ? 'none' : 'flex'; });
  if (btnCloseCtrl && ctrlModal) btnCloseCtrl.addEventListener('click', () => { ctrlModal.style.display = 'none'; });

  function togglePauseMenu() {
    setMenuVisible(!GameState.inMenu);
  }
  const menuToggle = document.getElementById('menu-toggle');
  if (menuToggle) menuToggle.addEventListener('click', togglePauseMenu);

  // Cheats Modal
  const cheatModal = document.getElementById('cheat-modal');
  document.getElementById('btn-cheats').addEventListener('click', () => {
    cheatModal.classList.add('open');
    GameState.isPaused = true;
  });
  document.getElementById('btn-close-cheats').addEventListener('click', () => {
    cheatModal.classList.remove('open');
    GameState.isPaused = false;
  });

  function runCheat(code) {
    code = (code || '').toUpperCase().trim();
    if (code === 'TURTLE') {
      GameState.health = 100; global.addCash(5000); global.updateHealthUI();
      ToastManager.show('⚡ CHEAT: FULL HEALTH + $5,000!');
    } else if (code === 'GUNSGUNSGUNS') {
      Object.assign(GameState.ammo, { pistol: 999, smg: 999, shotgun: 120, rifle: 999, rpg: 40, grenade: 30 });
      player.setWeapon('rifle');
      ToastManager.show('⚡ CHEAT: ALL WEAPONS & AMMO MAXED!');
    } else if (code === 'PANZER') {
      const baseYaw = player.group.rotation.y;
      let tx = player.group.position.x + Math.sin(baseYaw) * 8;
      let tz = player.group.position.z + Math.cos(baseYaw) * 8;
      const py = player.group.position.y;
      const isClear = (cx, cz) => {
        if (WorldPhysics.getGroundHeight(cx, cz) < -0.5) return false;
        return !WorldPhysics.solidBoxes.some(b => py <= (b.maxY || 100) && cx >= b.minX - 3.2 && cx <= b.maxX + 3.2 && cz >= b.minZ - 3.2 && cz <= b.maxZ + 3.2);
      };
      if (!isClear(tx, tz)) {
        for (let ang = 0; ang < Math.PI * 2; ang += Math.PI / 4) {
          const cx = player.group.position.x + Math.sin(baseYaw + ang) * 8;
          const cz = player.group.position.z + Math.cos(baseYaw + ang) * 8;
          if (isClear(cx, cz)) { tx = cx; tz = cz; break; }
        }
      }
      new RealVehicle(scene, { x: tx, z: tz, type: 'tank', name: 'Rhino Tank', rotY: baseYaw });
      ToastManager.show('⚡ CHEAT: RHINO TANK DEPLOYED!');
    } else if (code === 'LAWYERUP') {
      global.setWantedLevel(0);
      ToastManager.show('⚡ CHEAT: WANTED LEVEL CLEARED!');
    } else if (code === 'BRINGITON') {
      global.setWantedLevel(5);
      ToastManager.show('⚡ CHEAT: 5-STAR HEAT!');
    } else if (code === 'EVENING' || code === 'CREEPER') {
      GameState.timeOfDay = 17.25;
      ToastManager.show('🌇 SET TIME TO EVENING!');
    } else if (code === 'NIGHT') {
      GameState.timeOfDay = 21.5;
      ToastManager.show('🌙 SET TIME TO NIGHT!');
    } else if (code === 'DAY') {
      GameState.timeOfDay = 12.0;
      ToastManager.show('☀️ SET TIME TO DAY!');
    } else if (code === 'LEONIDA') {
      global.finishPortalToLeonida();
    } else {
      ToastManager.show('INVALID CHEAT CODE');
    }
    if (GameState.act === 'intro') {
      DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Cheat code adichu kalikan aano ithra kashtapettu code cheythe?', duration: 7000 });
    }
  }
  document.querySelectorAll('.cheat-btn[data-cheat]').forEach(b => {
    b.addEventListener('click', () => {
      runCheat(b.getAttribute('data-cheat'));
      cheatModal.classList.remove('open');
      GameState.isPaused = false;
    });
  });
  const submitCheatBtn = document.getElementById('btn-submit-cheat');
  const cheatInput = document.getElementById('cheat-text-input');
  if (submitCheatBtn && cheatInput) {
    submitCheatBtn.addEventListener('click', () => {
      runCheat(cheatInput.value);
      cheatInput.value = '';
      cheatModal.classList.remove('open');
      GameState.isPaused = false;
    });
  }

  // Fullscreen Leonida Map Viewer
  global.openFullMap = function () {
    const mm = document.getElementById('map-modal');
    if (!mm) return;
    mm.style.display = 'flex';
    GameState.isPaused = true;
    drawFullLeonidaMap();
  };
  global.closeFullMap = function () {
    const mm = document.getElementById('map-modal');
    if (mm) mm.style.display = 'none';
    GameState.isPaused = false;
  };
  function drawFullLeonidaMap() {
    const c = document.getElementById('full-map-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.fillStyle = '#072a4a';
    ctx.fillRect(0, 0, W, H);
    const toX = (wx) => ((wx + 600) / 1200) * W;
    const toY = (wz) => ((wz + 1080) / 2160) * H;

    if (GameState.act === 'leonida') {
      ctx.fillStyle = '#2d6a36';
      ctx.beginPath();
      ctx.moveTo(toX(-420), toY(-960));
      ctx.lineTo(toX(300), toY(-960));
      ctx.lineTo(toX(380), toY(-580));
      ctx.lineTo(toX(380), toY(-200));
      ctx.lineTo(toX(250), toY(-120));
      ctx.lineTo(toX(250), toY(560));
      ctx.lineTo(toX(-80), toY(590));
      ctx.lineTo(toX(-440), toY(340));
      ctx.lineTo(toX(-480), toY(-300));
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(toX(385), toY(-140), toX(525) - toX(385), toY(570) - toY(-140));
      ctx.fillRect(toX(275), toY(60), toX(355) - toX(275), toY(320) - toY(60));
      [[420, 680], [260, 770], [40, 870], [-180, 950]].forEach(([kx, kz]) => {
        ctx.beginPath(); ctx.arc(toX(kx), toY(kz), 18, 0, Math.PI * 2); ctx.fill();
      });

      ctx.font = 'bold 13px Arial';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      [
        ['MOUNT KALAGA', -80, -860],
        ['GRASSRIVERS', -60, -540],
        ['PORT GELLHORN', 285, -350],
        ['AMBROSIA', -80, -240],
        ['THE EVERGLADES', -300, 140],
        ['VICE CITY', 310, 210],
        ['LEONIDA KEYS', 10, 860]
      ].forEach(([lbl, lx, lz]) => {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(toX(lx) - 62, toY(lz) - 10, 124, 18);
        ctx.fillStyle = '#facc15';
        ctx.fillText(lbl, toX(lx), toY(lz) + 4);
      });
    } else {
      ctx.fillStyle = '#2d6a36';
      ctx.fillRect(toX(-240), toY(-340), toX(240) - toX(-240), toY(480) - toY(-340));
    }

    const p = (GameState.inVehicle && GameState.currentVehicle) ? GameState.currentVehicle.group.position : player.group.position;
    const pDotX = Math.max(10, Math.min(W - 10, toX(p.x)));
    const pDotY = Math.max(10, Math.min(H - 10, toY(p.z)));
    ctx.fillStyle = '#ff007f';
    ctx.beginPath(); ctx.arc(pDotX, pDotY, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.stroke();

    const wp = getActiveWaypoint();
    if (wp) {
      const wDotX = Math.max(10, Math.min(W - 10, toX(wp.x)));
      const wDotY = Math.max(10, Math.min(H - 10, toY(wp.z)));
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(wDotX, wDotY, 7, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
    }
  }

  // Tasks Modal
  global.openTasksModal = function () {
    const modal = document.getElementById('tasks-modal');
    const list = document.getElementById('tasks-list');
    if (!modal || !list) return;
    GameState.isPaused = true;
    const arr = GameState.act === 'leonida' ? LeonidaChapters : IntroMissions;
    const cur = GameState.act === 'leonida' ? GameState.leonidaChapter : GameState.currentMission;
    list.innerHTML = arr.map(m => {
      const active = m.id === cur;
      const done = m.id < cur;
      return `<div style="padding:10px 12px;border-radius:10px;background:${active ? 'rgba(0,243,255,0.16)' : 'rgba(255,255,255,0.05)'};border:1px solid ${active ? '#00f3ff' : (done ? '#22c55e' : '#334155')};">
        <div style="font-weight:900;color:${active ? '#facc15' : (done ? '#4ade80' : '#94a3b8')};">${done ? '✔' : (active ? '⭐' : '🔒')} ${m.title}</div>
        <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">${m.desc}</div>
      </div>`;
    }).join('');
    modal.style.display = 'flex';
  };
  global.closeTasksModal = function () {
    const modal = document.getElementById('tasks-modal');
    if (modal) modal.style.display = 'none';
    GameState.isPaused = false;
  };

  // Menu Cat Sound Attempt on startup
  window.addEventListener('DOMContentLoaded', tryPlayMenuCatOnce);
  const _firstTap = () => {
    if (GameState.inMenu) tryPlayMenuCatOnce();
    window.removeEventListener('pointerdown', _firstTap);
  };
  window.addEventListener('pointerdown', _firstTap);

  // --- CHECK & SPAWN STORY ENCOUNTERS FOR LEONIDA CHAPTERS ---
  let _spawnedChTag = '';
  function checkLeonidaChapterTriggers(activePos) {
    if (GameState.act !== 'leonida') return;
    const ch = GameState.leonidaChapter;

    if (ch === 3 && _spawnedChTag !== 'ch3_port' && Math.hypot(activePos.x - 295, activePos.z + 360) < 60) {
      _spawnedChTag = 'ch3_port';
      ToastManager.show('⚔️ CARTEL DOCK ENFORCERS SPOTTED AT PORT GELLHORN!');
      for (let i = 0; i < 4; i++) {
        new HumanNPC(scene, 285 + i * 7, -340 + (i % 2) * 10, { isHostile: true, health: 75, missionTag: 'ch3_port' });
      }
    } else if (ch === 4 && _spawnedChTag !== 'ch4_ambrosia' && Math.hypot(activePos.x + 115, activePos.z + 260) < 55) {
      _spawnedChTag = 'ch4_ambrosia';
      ToastManager.show('⚔️ SYNDICATE AMBUSH AT AMBROSIA DINER!');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        new HumanNPC(scene, -115 + Math.cos(a) * 18, -260 + Math.sin(a) * 18, { isHostile: true, health: 80, missionTag: 'ch4_ambrosia' });
      }
    } else if (ch === 5 && _spawnedChTag !== 'ch5_everglades' && Math.hypot(activePos.x + 310, activePos.z - 160) < 55) {
      _spawnedChTag = 'ch5_everglades';
      ToastManager.show('🐊 SWAMP MILITIA DEFENDING EVERGLADES HIDEOUT!');
      for (let i = 0; i < 5; i++) {
        new HumanNPC(scene, -325 + i * 8, 145 + (i % 2) * 14, { isHostile: true, health: 85, missionTag: 'ch5_everglades' });
      }
    } else if (ch === 6 && _spawnedChTag !== 'ch6_kalaga' && Math.hypot(activePos.x + 80, activePos.z + 860) < 65) {
      _spawnedChTag = 'ch6_kalaga';
      ToastManager.show('🏔️ MOUNT KALAGA SUMMIT: ELIMINATE THE CARTEL LIEUTENANT!');
      new HumanNPC(scene, -80, -845, { isHostile: true, isSyndicateBoss: true, health: 180, missionTag: 'ch6_kalaga' });
      for (let i = 0; i < 4; i++) {
        new HumanNPC(scene, -95 + i * 10, -840, { isHostile: true, health: 85, missionTag: 'ch6_kalaga' });
      }
    } else if (ch === 7) {
      if (GameState.inVehicle && GameState.currentVehicle && GameState.currentVehicle.isPlane) {
        activeSkyRings.forEach(sr => {
          if (!sr.passed && activePos.distanceTo(sr.pos) < 16) {
            sr.passed = true;
            sr.mesh.material.color.setHex(0x22c55e);
            Sound.playCash();
            const count = activeSkyRings.filter(r => r.passed).length;
            ToastManager.show(`✈️ AIR RING ${count}/4 CLEARED!`);
            if (count >= 4) {
              if (skyRingGroup) scene.remove(skyRingGroup);
              global.addCash(30000);
              DialogueQueue.enqueue({
                speaker: 'Jason',
                message: 'Airspace is ours! One last job: race South across the Overseas Bridges to Leonida Keys!',
                duration: 6500,
                onComplete: () => advanceLeonidaChapter(8)
              });
            }
          }
        });
      }
    } else if (ch === 8 && _spawnedChTag !== 'ch8_keys' && Math.hypot(activePos.x + 180, activePos.z - 945) < 70) {
      _spawnedChTag = 'ch8_keys';
      ToastManager.show('👑 LEONIDA KEYS VILLA: DEFEAT THE CARTEL KINGPIN!');
      new HumanNPC(scene, -180, 965, { isHostile: true, isSyndicateBoss: true, health: 240, missionTag: 'ch8_keys' });
      for (let i = 0; i < 6; i++) {
        new HumanNPC(scene, -205 + i * 10, 970, { isHostile: true, health: 95, missionTag: 'ch8_keys' });
      }
    }
  }

  // --- WATER RIPPLES & SPLASH RINGS ---
  const waterRipples = [];
  function spawnWaterRipple(x, z, maxR = 1.6) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.45, 16),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, -0.11, z);
    scene.add(mesh);
    waterRipples.push({ mesh, life: 0.85, maxLife: 0.85, maxScale: maxR * 2.2 });
  }

  // --- MAIN SIMULATION & RENDER LOOP ---
  let lastTime = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.08);
    lastTime = now;

    try {
      const activePos = (GameState.inVehicle && GameState.currentVehicle) ? GameState.currentVehicle.group.position : player.group.position;
      SkySystem.update(dt, scene, activePos);

      const rotEl = document.getElementById('portrait-rotate-overlay');
      const isPortraitBlocked = rotEl && getComputedStyle(rotEl).display !== 'none';

      if (!GameState.inMenu && !GameState.isPaused && !isPortraitBlocked) {
        let isMoving = false;

        // ACT 1 ONLY: SUDDEN 80M REAR REALISTIC T-REX WITH AUDIO (NEVER AFTER MINECRAFT!)
        if (GameState.act === 'intro' && !GameState.hasTriggeredIntroDino && GameState.timeOfDay >= 13.35 && GameState.timeOfDay < 16.9 && !DialogueQueue._current) {
          GameState.hasTriggeredIntroDino = true;
          global.ActiveIntroTRex = new IntroTRex(scene, activePos, camOrbitYaw);
        }

        // ACT 1 EVENING -> SPAWN MINECRAFT CREEPER!
        if (GameState.act === 'intro' && !GameState.creeperTriggered && GameState.timeOfDay >= 17.2) {
          if (global.ActiveIntroTRex) global.ActiveIntroTRex.despawn(true);
          GameState.creeperTriggered = true;
          DialogueQueue.enqueue({
            speaker: 'Game Dev',
            message: 'Wait... sunset aayi! Look around carefully... something blocky is stalking in the evening!',
            subtext: 'EVENING CREEPER ALERT (16-BLOCK SIGHT RANGE)',
            duration: 5000,
            onComplete: () => {
              const cpPos = player.group.position.clone().add(new THREE.Vector3(Math.sin(camOrbitYaw) * 28, 0, Math.cos(camOrbitYaw) * 28));
              cpPos.y = Math.max(0, WorldPhysics.getGroundHeight(cpPos.x, cpPos.z));
              global.ActiveCreeper = new MinecraftCreeper(scene, cpPos);
              ToastManager.show('🟩 A MINECRAFT CREEPER APPEARED IN THE DISTANCE!');
            }
          });
        }

        if (GameState.act === 'intro') {
          RageBaitTraps.update(dt, scene, activePos);
          if (global.ActiveIntroTRex) {
            global.ActiveIntroTRex.update(dt, activePos);
          }
          if (global.ActiveCreeper) {
            global.ActiveCreeper.update(dt, activePos);
          }
        }

        if (GameState.act === 'minecraft' || GameState.act === 'portal') {
          MinecraftRealm.update(dt, scene, player);
        }

        // Hold-to-fire automatic SMG / Rifle loop
        if (_isHoldingFire && !GameState.inVehicle && !GameState.isParachuting && !GameState.isSwimming && GameState.act !== 'minecraft') {
          const hw = GameState.currentWeapon;
          if (hw === 'smg' || hw === 'rifle') {
            _autoFireTimer -= dt;
            if (_autoFireTimer <= 0) {
              _autoFireTimer = hw === 'smg' ? 0.11 : 0.14;
              handleAction();
            }
          }
        }

        // PARACHUTE / SKYDIVING GRAVITY PHYSICS!
        if (GameState.isParachuting) {
          isMoving = true;
          const rawFloorY = WorldPhysics.getGroundHeight(player.group.position.x, player.group.position.z);
          const inWaterDrop = rawFloorY < -0.75;
          const touchY = inWaterDrop ? -0.78 : Math.max(0.2, rawFloorY);
          const maxFall = GameState.parachuteDeployed ? -11.5 : -42.0;
          const grav = GameState.parachuteDeployed ? 6.0 : 18.0;
          player.velocity.y = Math.max(maxFall, player.velocity.y - grav * dt);

          // Auto-open safety parachute at 95m if player didn't tap button yet
          if (!GameState.parachuteDeployed && player.group.position.y < touchY + 95) {
            deployParachute();
          }

          // Glide steering
          let moveX = 0, moveZ = 0;
          if (global.joyTouchId !== null) { moveX = global.joyVector.x; moveZ = -global.joyVector.y; }
          else {
            if (keys.forward) moveZ += 1; if (keys.backward) moveZ -= 1;
            if (keys.right) moveX += 1; if (keys.left) moveX -= 1;
          }
          const glideFwd = GameState.parachuteDeployed ? 22 : 12;
          const steerAngle = camOrbitYaw + Math.atan2(-moveX, Math.max(0.35, moveZ));
          player.group.rotation.y = camOrbitYaw;
          player.group.position.x += Math.sin(steerAngle) * glideFwd * dt;
          player.group.position.z += Math.cos(steerAngle) * glideFwd * dt;
          player.group.position.y += player.velocity.y * dt;

          if (player.group.position.y <= touchY + 0.3) {
            player.group.position.y = touchY;
            player.velocity.set(0, 0, 0);
            GameState.isParachuting = false;
            GameState.parachuteDeployed = false;
            document.getElementById('parachute-btn-wrap').style.display = 'none';
            document.getElementById('foot-actions').style.display = 'flex';
            if (inWaterDrop) {
              GameState.isSwimming = true;
              Sound.playSplash(0.95);
              if (typeof spawnWaterRipple === 'function') spawnWaterRipple(player.group.position.x, player.group.position.z, 3.2);
              ToastManager.show('🌊 SPLASHED DOWN IN VICE BAY! SWIM TO SHORE!');
            } else {
              ToastManager.show('🌴 LANDED IN VICE CITY, LEONIDA!');
            }
            DialogueQueue.enqueue({
              speaker: 'Lucia',
              message: 'We made it to Leonida. No more games — time to take over Vice City, Port Gellhorn, Mount Kalaga and the Keys!',
              subtext: 'GTA VI STORY STARTED • PROGRESS SAVED!',
              duration: 7500,
              onComplete: () => SaveManager.saveGame(player, 'Arrived in Leonida')
            });
          }
        }
        // PLAYER ON-FOOT MOVEMENT + VOXEL / TERRAIN GRAVITY + REAL SWIMMING PHYSICS
        else if (!GameState.inVehicle && GameState.act !== 'portal' && !MinecraftRealm.portalActive) {
          let moveX = 0, moveZ = 0;
          if (global.joyTouchId !== null && (global.joyVector.x !== 0 || global.joyVector.y !== 0)) {
            moveX = global.joyVector.x; moveZ = -global.joyVector.y;
          } else {
            if (keys.forward) moveZ += 1; if (keys.backward) moveZ -= 1;
            if (keys.right) moveX += 1; if (keys.left) moveX -= 1;
          }
          const mag = Math.hypot(moveX, moveZ);
          if (mag > 0.12) {
            isMoving = true;
            const inputAng = Math.atan2(-moveX, moveZ);
            const targetHeading = camOrbitYaw + inputAng;
            let diff = targetHeading - player.group.rotation.y;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            player.group.rotation.y += diff * (1.0 - Math.exp(-16 * dt));

            const baseSpd = GameState.isSwimming
              ? (GameState.isSprinting ? 7.2 : 4.8)
              : (GameState.isSprinting ? player.speed * 1.55 : player.speed);
            const spd = baseSpd * Math.min(1, mag * 1.15);
            const nx = player.group.position.x + Math.sin(targetHeading) * spd * dt;
            const nz = player.group.position.z + Math.cos(targetHeading) * spd * dt;

            if (GameState.act === 'minecraft') {
              // Voxel collision check with padding so limbs never clip blocks!
              const curY = player.group.position.y;
              const blockedMc = (tx, tz) => {
                for (let ox of [-0.32, 0.32]) {
                  for (let oz of [-0.32, 0.32]) {
                    if (MinecraftRealm.isSolidAt(tx + ox, curY + 0.5, tz + oz) || MinecraftRealm.isSolidAt(tx + ox, curY + 1.4, tz + oz)) return true;
                  }
                }
                return false;
              };
              if (!blockedMc(nx, player.group.position.z) && Math.abs(nx) <= 8.5) player.group.position.x = nx;
              if (!blockedMc(player.group.position.x, nz) && Math.abs(nz) <= 8.5) player.group.position.z = nz;
            } else {
              const res = WorldPhysics.moveWithSlide(player.group.position.x, player.group.position.z, nx, nz, 0.55, player.group.position.y);
              player.group.position.x = res.x;
              player.group.position.z = res.z;
            }

            // Car-like smooth screen rotation when steering/walking sideways (on foot or swimming)
            if (!GameState.isAiming && camDragPointerId === null && moveZ >= -0.25) {
              let cDiff = player.group.rotation.y - camTargetYaw;
              while (cDiff < -Math.PI) cDiff += Math.PI * 2;
              while (cDiff > Math.PI) cDiff -= Math.PI * 2;
              const followRate = Math.abs(moveX) > 0.2 ? (1.3 + Math.abs(moveX) * 1.6) : 1.0;
              camTargetYaw += cDiff * (1.0 - Math.exp(-followRate * dt));
            }
          }

          if (GameState.isAiming && !GameState.isSwimming) {
            player.group.rotation.y = camOrbitYaw;
          }

          // Vertical Gravity Physics & Real 3D Ocean Swimming
          const floorY = (GameState.act === 'minecraft')
            ? MinecraftRealm.getTopY(player.group.position.x, player.group.position.z)
            : WorldPhysics.getGroundHeight(player.group.position.x, player.group.position.z);

          if (GameState.act === 'leonida' && floorY < -0.75) {
            if (!GameState.isSwimming && player.group.position.y <= 0.45) {
              GameState.isSwimming = true;
              if (GameState.isAiming) toggleAimScope(false);
              Sound.playSplash(Math.min(1, 0.5 + Math.abs(player.velocity.y) * 0.04));
              if (typeof spawnWaterRipple === 'function') spawnWaterRipple(player.group.position.x, player.group.position.z, 2.6);
              if (!global._lastSwimToastTime || now - global._lastSwimToastTime > 6000) {
                global._lastSwimToastTime = now;
                ToastManager.show('🌊 SWIMMING! Drag joystick to swim back to Vice Beach');
              }
            }
            if (GameState.isSwimming) {
              player.isGrounded = false;
              const surfaceY = -0.78 + Math.sin(now * 0.004) * 0.025;
              if (player.group.position.y > surfaceY + 0.15) {
                player.velocity.y = Math.max(-10, player.velocity.y - 18 * dt);
                player.group.position.y += player.velocity.y * dt;
              } else {
                player.velocity.y *= 0.85;
                player.group.position.y = THREE.MathUtils.lerp(player.group.position.y, surfaceY, 1.0 - Math.exp(-8 * dt));
              }
              if (isMoving && (!global._lastRippleT || now - global._lastRippleT > 340)) {
                global._lastRippleT = now;
                if (typeof spawnWaterRipple === 'function') spawnWaterRipple(player.group.position.x, player.group.position.z, 1.6);
              }
            } else {
              // Still airborne above water — fall naturally into water surface!
              player.velocity.y -= 24 * dt;
              player.group.position.y += player.velocity.y * dt;
            }
          } else {
            if (GameState.isSwimming) {
              GameState.isSwimming = false;
              Sound.playSplash(0.45);
              player.group.position.y = Math.max(floorY, -0.75);
              player.velocity.y = 0;
              player.isGrounded = true;
            }
            if (keys.jump && player.isGrounded) {
              player.velocity.y = 8.8;
              player.isGrounded = false;
            }
            if (!player.isGrounded || player.group.position.y > floorY + 0.05) {
              player.velocity.y -= 24 * dt;
              player.group.position.y += player.velocity.y * dt;
              if (player.group.position.y <= floorY) {
                player.group.position.y = floorY;
                player.velocity.y = 0;
                player.isGrounded = true;
              }
            } else {
              player.group.position.y = floorY;
            }

            // Act 1 Deep Water Rescue
            if (GameState.act === 'intro' && floorY < -1.8) {
              player.group.position.set(-140, 0, player.group.position.z);
              DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Neenthil ariyillel enthina kadalil chaadunne?', duration: 7500 });
            }
          }
        }

        // FIXED AFK ROAST (Checked AFTER isMoving is computed!)
        if (GameState.act === 'intro' && !isMoving && !keys.jump && !keys.forward && !keys.backward) {
          global._afkIdleTimer = (global._afkIdleTimer || 0) + dt;
          if (global._afkIdleTimer > 32 && !global._shownIdleRoast) {
            global._shownIdleRoast = true;
            DialogueQueue.enqueue({ speaker: 'Game Dev', message: 'Urangi poyo? Task cheyyano vendayo?', duration: 7000 });
          }
        } else {
          global._afkIdleTimer = 0;
          global._shownIdleRoast = false;
        }

        player.animate(dt, isMoving, GameState.inVehicle);

        // Update Vehicles, NPCs, Police, Projectiles, Grenades, Explosions
        if (GameState.act !== 'minecraft') {
          Entities.vehicles.forEach(v => v.update(dt, (v === GameState.currentVehicle) ? keys : null));
          Entities.npcs.forEach(n => n.update(dt, activePos));
          Entities.cops.forEach(c => c.update(dt, activePos));
          Entities.policeCars.forEach(pc => pc.update(dt, activePos));
          if (Entities.chopper) Entities.chopper.update(dt, activePos);
          checkLeonidaChapterTriggers(activePos);

          // Wanted evasion cooldown
          if (GameState.wantedLevel > 0) {
            let near = false;
            Entities.cops.forEach(c => { if (!c.isDead && c.group.visible && Math.hypot(activePos.x - c.group.position.x, activePos.z - c.group.position.z) < 28) near = true; });
            Entities.policeCars.forEach(u => { if (Math.hypot(activePos.x - u.vehicle.group.position.x, activePos.z - u.vehicle.group.position.z) < 34) near = true; });
            if (near) GameState.wantedTimer = 20;
            else {
              GameState.wantedTimer -= dt;
              if (GameState.wantedTimer <= 0) {
                global.setWantedLevel(GameState.wantedLevel - 1);
                if (GameState.wantedLevel > 0) GameState.wantedTimer = 20;
              }
            }
          }
        }

        for (let i = Entities.grenades.length - 1; i >= 0; i--) Entities.grenades[i].update(dt);
        for (let i = Entities.projectiles.length - 1; i >= 0; i--) Entities.projectiles[i].update(dt);
        for (let i = Entities.explosions.length - 1; i >= 0; i--) {
          const e = Entities.explosions[i];
          e.life -= dt;
          const prog = 1 - e.life / e.totalLife;
          const r = 0.6 + (e.maxRadius - 0.6) * prog;
          e.mesh.scale.set(r, r, r);
          e.mesh.material.opacity = Math.max(0, 1 - prog);
          if (e.life <= 0) {
            scene.remove(e.mesh);
            Entities.explosions.splice(i, 1);
          }
        }

        // Interactive Shop Prompt Check
        let nearShop = null;
        WorldPhysics.buildingZones.forEach(z => {
          if (Math.hypot(activePos.x - z.x, activePos.z - z.z) < z.radius) nearShop = z;
        });
        const shopWrap = document.getElementById('shop-prompt-container');
        if (shopWrap) {
          if (nearShop && GameState.act !== 'minecraft' && !GameState.isParachuting) {
            shopWrap.style.display = 'block';
            const st = document.getElementById('shop-prompt-text');
            if (st) st.innerText = `${nearShop.name} — ${nearShop.purpose}`;
          } else {
            shopWrap.style.display = 'none';
          }
        }

        // Update water ripple rings
        for (let i = waterRipples.length - 1; i >= 0; i--) {
          const r = waterRipples[i];
          r.life -= dt;
          const p = 1 - r.life / r.maxLife;
          const sc = 1 + p * r.maxScale;
          r.mesh.scale.set(sc, sc, 1);
          r.mesh.material.opacity = Math.max(0, 0.72 * (1 - p));
          if (r.life <= 0) {
            scene.remove(r.mesh);
            r.mesh.geometry.dispose();
            r.mesh.material.dispose();
            waterRipples.splice(i, 1);
          }
        }

        // Update HUD Region, Mission Waypoint Distance & 3D Sky Beacon!
        const regEl = document.getElementById('hud-region');
        if (regEl) regEl.innerText = getCurrentRegionName(activePos);
        const wp = getActiveWaypoint();
        if (typeof global.updateMissionBeacon === 'function') {
          global.updateMissionBeacon(scene, wp, now);
        }
        const distEl = document.getElementById('mission-dist');
        if (distEl) {
          distEl.innerText = wp ? `(${Math.round(Math.hypot(activePos.x - wp.x, activePos.z - wp.z))}m)` : '';
        }
        if (GameState.inVehicle && GameState.currentVehicle) {
          const v = GameState.currentVehicle;
          const spdEl = document.getElementById('vehicle-speed');
          const extEl = document.getElementById('vehicle-extra');
          if (spdEl) spdEl.innerText = Math.round(Math.abs(v.speed) * 2.6);
          if (extEl) extEl.innerText = v.isPlane ? `MPH • ALT ${Math.round(v.altitude * 3)}FT` : 'MPH';
        }
      }

      // CAMERA SYSTEM (Safe wall-collision avoidance + smooth look!)
      if (GameState.inMenu) {
        const t = now * 0.00025;
        const focus = GameState.act === 'leonida' ? { x: 422, z: 220 } : { x: -55, z: -108 };
        camera.position.set(focus.x + Math.sin(t) * 65, 34, focus.z + Math.cos(t) * 65);
        camera.lookAt(focus.x, 4, focus.z);
      } else {
        const damp = 1.0 - Math.exp(-14 * dt);
        camOrbitYaw += (camTargetYaw - camOrbitYaw) * damp;
        camOrbitPitch += (camTargetPitch - camOrbitPitch) * damp;

        if (GameState.inVehicle && GameState.currentVehicle && camDragPointerId === null && Math.abs(GameState.currentVehicle.speed) > 4) {
          let vDiff = GameState.currentVehicle.group.rotation.y - camTargetYaw;
          while (vDiff < -Math.PI) vDiff += Math.PI * 2;
          while (vDiff > Math.PI) vDiff -= Math.PI * 2;
          camTargetYaw += vDiff * (1.0 - Math.exp(-3.2 * dt));
        }

        if (GameState.isAiming && !GameState.inVehicle) {
          player.group.visible = false;
          const fx = Math.sin(camOrbitYaw), fz = Math.cos(camOrbitYaw), py = Math.sin(camOrbitPitch);
          const eyePos = new THREE.Vector3(activePos.x + fx * 0.25, activePos.y + 1.65, activePos.z + fz * 0.25);
          camera.position.copy(eyePos);
          camera.lookAt(eyePos.x + fx * 80, eyePos.y - py * 80, eyePos.z + fz * 80);
        } else {
          player.group.visible = true;
          const dist = GameState.isParachuting ? 11.5 : (GameState.inVehicle && GameState.currentVehicle ? (GameState.currentVehicle.isPlane ? 22 : 10.5) : 6.2);
          const hBase = GameState.isParachuting ? 3.2 : (GameState.inVehicle ? 3.2 : 2.1);
          const horizD = dist * Math.cos(camOrbitPitch);
          const vertH = hBase + dist * Math.sin(camOrbitPitch);
          const desired = new THREE.Vector3(
            activePos.x - Math.sin(camOrbitYaw) * horizD,
            activePos.y + Math.max(0.9, vertH),
            activePos.z - Math.cos(camOrbitYaw) * horizD
          );
          const lookTarget = new THREE.Vector3(activePos.x, activePos.y + (GameState.inVehicle ? 1.4 : 1.35), activePos.z);
          const safeCam = WorldPhysics.resolveCameraPosition(lookTarget, desired);
          camera.position.lerp(safeCam, 1.0 - Math.exp(-16 * dt));

          if (GameState._jumpscareShake > 0) {
            camera.position.x += (Math.random() - 0.5) * GameState._jumpscareShake;
            camera.position.y += (Math.random() - 0.5) * GameState._jumpscareShake;
          }
          camera.lookAt(lookTarget);
        }
      }
    } catch (err) {
      console.error('[ViceLeonida] loop error:', err);
    }

    try {
      const rp = (GameState.inVehicle && GameState.currentVehicle) ? GameState.currentVehicle.group.position : player.group.position;
      const hd = GameState.inVehicle ? GameState.currentVehicle.group.rotation.y : player.group.rotation.y;
      renderRadarMinimap(rp, hd, getActiveWaypoint());
      renderer.render(scene, camera);
    } catch (rErr) {
      console.error('[ViceLeonida] render error:', rErr);
    }
  }

  animate();

  // Shop Action button
  const shopActionBtn = document.getElementById('btn-shop-action');
  if (shopActionBtn) {
    shopActionBtn.addEventListener('click', () => {
      const pPos = (GameState.inVehicle && GameState.currentVehicle) ? GameState.currentVehicle.group.position : player.group.position;
      let hit = null;
      WorldPhysics.buildingZones.forEach(z => { if (Math.hypot(pPos.x - z.x, pPos.z - z.z) < z.radius) hit = z; });
      if (hit) executeBuildingAction(hit);
    });
  }
})(window);
