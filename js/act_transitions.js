/* ============================================================================
   VICE LEONIDA: ACT 1 (FIXED INTRO + RAGE BAIT + CREEPER),
   ACT 2 (30-SECOND MINECRAFT VOXEL REALM),
   ACT 3 TRANSITION (MUZAN INFINITY CASTLE PORTAL + SKYDIVE PARACHUTE)
   ============================================================================ */

(function (global) {
  'use strict';

  // --- ACT 1 RAGE-BAIT & JUMPSCARE TRAPS ---
  const RageBaitTraps = {
    items: [],
    clear(scene) {
      this.items.forEach(t => scene.remove(t.mesh));
      this.items.length = 0;
    },
    spawnAct1Traps(scene) {
      this.clear(scene);
      const defs = [
        { x: -38, z: -62, label: '💎 FREE $50,000 CRATE', kind: 'cash_bait' },
        { x: 18, z: -20, label: '🔑 GOLDEN LAMBO KEY', kind: 'scare_bait' }
      ];
      defs.forEach(d => {
        const grp = new THREE.Group();
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 1.0, 1.4),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.65, metalness: 0.7, roughness: 0.2 })
        );
        box.position.y = 0.8;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.4, 0.08, 8, 20),
          new THREE.MeshBasicMaterial({ color: 0x22c55e })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.15;
        grp.add(box, ring);
        grp.position.set(d.x, 0, d.z);
        scene.add(grp);
        this.items.push({ mesh: grp, box, x: d.x, z: d.z, kind: d.kind, triggered: false });
      });
    },
    update(dt, scene, playerPos) {
      if (GameState.act !== 'intro') return;
      this.items.forEach(t => {
        if (t.triggered) return;
        t.box.rotation.y += 2.2 * dt;
        t.box.position.y = 0.9 + Math.sin(performance.now() * 0.004) * 0.25;
        const dist = Math.hypot(playerPos.x - t.x, playerPos.z - t.z);
        if (dist < 2.3) {
          t.triggered = true;
          t.mesh.visible = false;
          if (t.kind === 'cash_bait') {
            JumpscareEngine.trigger('horror', () => {
              ToastManager.show('🤡 BAITED! -$50 SCAM TAX! Cops alerted!');
              if (global.addCash) global.addCash(-50);
              if (global.setWantedLevel) global.setWantedLevel(Math.max(1, GameState.wantedLevel));
              DialogueQueue.enqueue({
                speaker: 'Game Dev',
                message: 'Free cash kanda udane chaadi pidicho?! Haha rage baited!',
                duration: 5500
              });
            });
          } else {
            JumpscareEngine.trigger('horror', () => {
              ToastManager.show('🤡 KEY PRANKED! No free Lambo!');
              if (global.damagePlayer) global.damagePlayer(10);
              DialogueQueue.enqueue({
                speaker: 'Game Dev',
                message: 'Free car key onnum illa mone, nadannu podu!',
                duration: 5000
              });
            });
          }
        }
      });
    }
  };

  // --- AUTHENTIC MINECRAFT CREEPER (EVENING EVENT) ---
  class MinecraftCreeper {
    constructor(scene, spawnPos) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.detectRange = 20.0; // Won't see player outside ~16-block radius!
      this.fuseStartDist = 3.9;
      this.fuseAbortDist = 6.8;
      this.speed = 5.2;
      this.health = 80;
      this.isDead = false;
      this.isFusing = false;
      this.fuseTimer = 0;
      this.fuseDuration = 1.5;
      this.spottedPlayer = false;
      this.wanderAngle = Math.random() * Math.PI * 2;
      this.wanderTimer = 2.0;
      this.animTime = 0;

      const skinTex = TexFactory.minecraftBlock('creeper_skin');
      this.mat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0 });
      const blackMat = new THREE.MeshBasicMaterial({ color: 0x090909 });

      this.bodyPivot = new THREE.Group();
      this.group.add(this.bodyPivot);

      // Tall Creeper torso
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.3, 0.45), this.mat);
      torso.position.y = 1.15;
      torso.castShadow = true;
      this.bodyPivot.add(torso);

      // Classic pixelated Creeper Head
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), this.mat);
      head.position.y = 2.2;
      head.castShadow = true;
      this.bodyPivot.add(head);

      // Iconic Creeper Face on front (+Z)
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), blackMat);
      eyeL.position.set(-0.18, 2.32, 0.41);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.18;
      const mouthTop = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.04), blackMat);
      mouthTop.position.set(0, 2.12, 0.41);
      const mouthMid = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.04), blackMat);
      mouthMid.position.set(0, 1.98, 0.41);
      const mouthL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.04), blackMat);
      mouthL.position.set(-0.14, 1.88, 0.41);
      const mouthR = mouthL.clone(); mouthR.position.x = 0.14;
      this.bodyPivot.add(eyeL, eyeR, mouthTop, mouthMid, mouthL, mouthR);

      // 4 Creeper Feet
      this.legs = [];
      [[-0.2, 0.26], [0.2, 0.26], [-0.2, -0.26], [0.2, -0.26]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.52, 0.3), this.mat);
        leg.position.set(lx, 0.26, lz);
        leg.castShadow = true;
        this.bodyPivot.add(leg);
        this.legs.push(leg);
      });

      this.group.position.copy(spawnPos);
      scene.add(this.group);
    }

    takeDamage(amt) {
      this.health -= amt;
      if (this.health <= 0 && !this.isDead) {
        this.isDead = true;
        ToastManager.show('💥 Killed the Creeper! Wait... another hiss nearby!');
        this.scene.remove(this.group);
        global.ActiveCreeper = null;
        // Respawn a sneaky one if still Act 1 evening
        setTimeout(() => {
          if (GameState.act === 'intro' && !global.ActiveCreeper && global.player) {
            const p = global.player.group.position;
            const s = new THREE.Vector3(p.x - 16, 0, p.z + 18);
            global.ActiveCreeper = new MinecraftCreeper(this.scene, s);
          }
        }, 4000);
      }
    }

    update(dt, playerPos) {
      if (this.isDead) return;
      const dx = playerPos.x - this.group.position.x;
      const dz = playerPos.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (this.isFusing) {
        this.fuseTimer += dt;
        // Swell & flash white like real Minecraft Creeper!
        const flash = Math.sin(this.fuseTimer * 28) > 0 ? 0.9 : 0.05;
        this.mat.emissiveIntensity = flash;
        const swell = 1 + (this.fuseTimer / this.fuseDuration) * 0.34;
        this.bodyPivot.scale.set(swell, 1 - (this.fuseTimer / this.fuseDuration) * 0.12, swell);

        if (dist > this.fuseAbortDist) {
          // Player ran out of blast abort distance — fuse cancelled!
          this.isFusing = false;
          this.fuseTimer = 0;
          this.mat.emissiveIntensity = 0;
          this.bodyPivot.scale.set(1, 1, 1);
          ToastManager.show('💨 Escaped Creeper fuse radius!');
          return;
        }

        if (this.fuseTimer >= this.fuseDuration) {
          this.explode(playerPos);
        }
        return;
      }

      // 1. Check Minecraft Sight Radius (~20m / 16 blocks): Outside range, it ignores you!
      if (dist > this.detectRange) {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 2.0 + Math.random() * 2.5;
          this.wanderAngle += (Math.random() - 0.5) * 2.4;
        }
        const spd = 1.8 * dt;
        const next = WorldPhysics.moveWithSlide(
          this.group.position.x, this.group.position.z,
          this.group.position.x + Math.sin(this.wanderAngle) * spd,
          this.group.position.z + Math.cos(this.wanderAngle) * spd,
          0.55, 0
        );
        this.group.position.x = next.x;
        this.group.position.z = next.z;
        this.group.rotation.y = this.wanderAngle;
        this.animTime += dt * 5;
      } else {
        // Player stepped inside Creeper detection range -> Lock on and chase!
        if (!this.spottedPlayer) {
          this.spottedPlayer = true;
          ToastManager.show('🟩 CREEPER SPOTTED YOU! RUN OR IT WILL BLOW UP!');
        }
        const ang = Math.atan2(dx, dz);
        this.group.rotation.y = ang;
        const spd = this.speed * dt;
        const next = WorldPhysics.moveWithSlide(
          this.group.position.x, this.group.position.z,
          this.group.position.x + Math.sin(ang) * spd,
          this.group.position.z + Math.cos(ang) * spd,
          0.55, 0
        );
        this.group.position.x = next.x;
        this.group.position.z = next.z;
        this.animTime += dt * 13;

        if (dist <= this.fuseStartDist) {
          this.isFusing = true;
          this.fuseTimer = 0;
          Sound.playCreeperFuse();
          ToastManager.show('💥 SSSSSS... CREEPER ABOUT TO BLOW!');
        }
      }

      const swing = Math.sin(this.animTime) * 0.55;
      if (this.legs.length === 4) {
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = -swing;
        this.legs[2].rotation.x = -swing;
        this.legs[3].rotation.x = swing;
      }
    }

    explode() {
      this.isDead = true;
      const blastPos = this.group.position.clone();
      this.scene.remove(this.group);
      global.ActiveCreeper = null;

      // Real 3D Creeper Explosion (NO full-screen jumpscare face!)
      if (typeof global.createExplosion === 'function') {
        global.createExplosion(this.scene, blastPos, 14, 0);
      } else {
        Sound.playExplosion();
      }
      ToastManager.show('💥 SSSSS... BOOOOM!! Creeper blew you into another dimension!');
      setTimeout(() => {
        if (global.enterMinecraftRealm) global.enterMinecraftRealm();
      }, 900);
    }
  }

  // --- ACT 1 FUN SURPRISE: SCULPTED REALISTIC T-REX (80m REAR POP-UP, ~2s SPRINT) ---
  class IntroTRex {
    constructor(scene, playerPos, camYaw) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.speed = 62.0; // Sprints 80m behind player -> +55m ahead (~2.15s total matching 2s audio!)
      this.traveled = 0;
      this.maxTravel = 135;
      this.runPhase = 0;
      this.hitPlayer = false;
      this.isDespawned = false;

      // Direction player camera is looking -> spawn 80m directly behind player!
      const fx = Math.sin(camYaw);
      const fz = Math.cos(camYaw);
      this.dirX = fx;
      this.dirZ = fz;

      const startX = playerPos.x - fx * 80;
      const startZ = playerPos.z - fz * 80;
      const startY = Math.max(0, WorldPhysics.getGroundHeight(startX, startZ));

      this._buildRealisticTRex();
      this.group.position.set(startX, startY, startZ);
      this.group.rotation.y = Math.atan2(fx, fz);
      scene.add(this.group);

      // Play 2-second Dino scream immediately on spawn
      try {
        if (global.dinoScreamAudio) {
          global.dinoScreamAudio.currentTime = 0;
          global.dinoScreamAudio.play().catch(() => { Sound.playExplosion(); });
        } else {
          Sound.playExplosion();
        }
      } catch (e) {}
      ToastManager.show('🦖 SOMETHING HUGE JUST ROARED BEHIND YOU!!');
    }

    _buildRealisticTRex() {
      const scale = 1.65;
      const skinMat = new THREE.MeshStandardMaterial({ color: 0x2f4b26, roughness: 0.78, metalness: 0.05 });
      const darkScaleMat = new THREE.MeshStandardMaterial({ color: 0x1e3119, roughness: 0.82 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: 0x717d56, roughness: 0.85 });
      const toothMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2200 });
      const clawMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });

      this.bodyPivot = new THREE.Group();
      this.bodyPivot.position.y = 4.2 * scale;
      this.group.add(this.bodyPivot);

      // Sculpted Muscular Barrel Torso & Underbelly
      const torso = new THREE.Mesh(new THREE.SphereGeometry(2.1 * scale, 14, 12), skinMat);
      torso.scale.set(0.95, 1.05, 1.85);
      torso.rotation.x = -0.18;
      torso.castShadow = true;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(1.7 * scale, 12, 10), bellyMat);
      belly.scale.set(0.85, 0.85, 1.6);
      belly.position.set(0, -0.45 * scale, 0.2 * scale);
      belly.rotation.x = -0.18;
      this.bodyPivot.add(torso, belly);

      // Curved Muscular Neck + Massive Sculpted Cranium
      this.headGroup = new THREE.Group();
      this.headGroup.position.set(0, 1.2 * scale, 2.85 * scale);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.95 * scale, 1.35 * scale, 2.4 * scale, 10), skinMat);
      neck.rotation.x = 0.65;
      neck.position.set(0, -0.35 * scale, -0.55 * scale);
      this.headGroup.add(neck);

      const cranium = new THREE.Mesh(new THREE.SphereGeometry(1.18 * scale, 12, 10), darkScaleMat);
      cranium.scale.set(0.92, 0.92, 1.45);
      cranium.position.set(0, 0.72 * scale, 0.55 * scale);
      cranium.castShadow = true;
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.56 * scale, 0.92 * scale, 2.1 * scale, 10), skinMat);
      snout.rotation.x = Math.PI / 2;
      snout.scale.set(1.0, 1.0, 0.78);
      snout.position.set(0, 0.62 * scale, 1.95 * scale);
      this.headGroup.add(cranium, snout);

      // Piercing Glowing Eyes
      [-0.75 * scale, 0.75 * scale].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 8, 8), eyeMat);
        eye.position.set(ex, 0.95 * scale, 1.15 * scale);
        this.headGroup.add(eye);
      });

      // Upper Teeth Row
      for (let zt = 1.2; zt <= 2.75; zt += 0.38) {
        [-0.42 * scale, 0.42 * scale].forEach(tx => {
          const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.09 * scale, 0.34 * scale, 5), toothMat);
          tooth.rotation.x = Math.PI;
          tooth.position.set(tx, 0.18 * scale, zt * scale);
          this.headGroup.add(tooth);
        });
      }

      // Articulated Snapping Lower Jaw + Teeth
      this.jaw = new THREE.Group();
      this.jaw.position.set(0, 0.15 * scale, 0.65 * scale);
      const lowerJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * scale, 0.72 * scale, 1.9 * scale, 8), bellyMat);
      lowerJaw.rotation.x = Math.PI / 2;
      lowerJaw.scale.set(1.0, 1.0, 0.58);
      lowerJaw.position.set(0, -0.1 * scale, 1.0 * scale);
      this.jaw.add(lowerJaw);
      for (let zt = 0.55; zt <= 1.85; zt += 0.42) {
        [-0.32 * scale, 0.32 * scale].forEach(tx => {
          const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.08 * scale, 0.28 * scale, 5), toothMat);
          tooth.position.set(tx, 0.12 * scale, zt * scale);
          this.jaw.add(tooth);
        });
      }
      this.headGroup.add(this.jaw);
      this.bodyPivot.add(this.headGroup);

      // Tiny Classic T-Rex Arms
      this.armL = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.12 * scale, 1.3 * scale, 8), darkScaleMat);
      this.armL.position.set(-1.35 * scale, -0.6 * scale, 1.9 * scale);
      this.armL.rotation.x = 0.7;
      this.armR = this.armL.clone();
      this.armR.position.x = 1.35 * scale;
      this.bodyPivot.add(this.armL, this.armR);

      // Sculpted Tapered Hind Legs + Clawed Feet
      const makeLeg = (side) => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 1.45 * scale, -0.4 * scale, -0.5 * scale);
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.85 * scale, 0.55 * scale, 2.3 * scale, 10), skinMat);
        thigh.position.y = -1.0 * scale;
        thigh.castShadow = true;
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.32 * scale, 2.0 * scale, 8), darkScaleMat);
        shin.position.set(0, -2.7 * scale, 0.25 * scale);
        shin.rotation.x = -0.22;
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.68 * scale, 8, 6), bellyMat);
        foot.scale.set(0.9, 0.42, 1.65);
        foot.position.set(0, -3.65 * scale, 0.75 * scale);
        legPivot.add(thigh, shin, foot);
        [-0.35, 0, 0.35].forEach(cx => {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.11 * scale, 0.45 * scale, 5), clawMat);
          claw.rotation.x = Math.PI / 2;
          claw.position.set(cx * scale, -3.72 * scale, 1.8 * scale);
          legPivot.add(claw);
        });
        return legPivot;
      };
      this.legL = makeLeg(-1);
      this.legR = makeLeg(1);
      this.bodyPivot.add(this.legL, this.legR);

      // Tapered Articulated Tail
      this.tail = new THREE.Group();
      this.tail.position.set(0, 0.1 * scale, -2.9 * scale);
      const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * scale, 1.35 * scale, 3.0 * scale, 10), skinMat);
      t1.rotation.x = Math.PI / 2;
      t1.position.z = -1.3 * scale;
      const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.75 * scale, 3.4 * scale, 8), darkScaleMat);
      t2.rotation.x = Math.PI / 2;
      t2.position.set(0, -0.15 * scale, -4.3 * scale);
      const t3 = new THREE.Mesh(new THREE.ConeGeometry(0.28 * scale, 2.2 * scale, 8), darkScaleMat);
      t3.rotation.x = -Math.PI / 2;
      t3.position.set(0, -0.25 * scale, -7.0 * scale);
      this.tail.add(t1, t2, t3);
      this.bodyPivot.add(this.tail);
    }

    update(dt, playerPos) {
      if (this.isDespawned) return;
      if (GameState.act !== 'intro') {
        this.despawn(true);
        return;
      }

      const step = this.speed * dt;
      this.traveled += step;
      this.group.position.x += this.dirX * step;
      this.group.position.z += this.dirZ * step;

      this.runPhase += dt * 16.0;
      const swing = Math.sin(this.runPhase);
      this.legL.rotation.x = swing * 0.85;
      this.legR.rotation.x = -swing * 0.85;
      this.tail.rotation.y = swing * 0.35;
      this.jaw.rotation.x = 0.25 + (Math.sin(this.runPhase * 0.8) + 1) * 0.32;

      const gy = Math.max(0, WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z));
      this.group.position.y = gy + Math.abs(swing) * 0.85;

      const dist = Math.hypot(this.group.position.x - playerPos.x, this.group.position.z - playerPos.z);
      if (dist < 36) {
        GameState._jumpscareShake = Math.max(GameState._jumpscareShake || 0, (1 - dist / 36) * 0.75);
      } else if (GameState._jumpscareShake > 0) {
        GameState._jumpscareShake = Math.max(0, GameState._jumpscareShake - dt * 2.5);
      }

      // Minor knock scare if dead center in T-Rex's path
      if (!this.hitPlayer && dist < 3.6 && !GameState.isDead) {
        this.hitPlayer = true;
        Sound.playCrash();
        if (GameState.health > 25 && global.damagePlayer) global.damagePlayer(12);
        ToastManager.show('🦖 T-REX STAMPEDE!!');
      }

      // Send NPCs flying if trampled
      Entities.npcs.forEach(n => {
        if (!n.isDead && Math.hypot(this.group.position.x - n.group.position.x, this.group.position.z - n.group.position.z) < 5.0) {
          n.takeDamage(100);
        }
      });

      if (this.traveled >= this.maxTravel) {
        this.despawn(false);
      }
    }

    despawn(silent = false) {
      if (this.isDespawned) return;
      this.isDespawned = true;
      GameState._jumpscareShake = 0;
      this.scene.remove(this.group);
      global.ActiveIntroTRex = null;
      try {
        if (global.dinoScreamAudio) {
          global.dinoScreamAudio.pause();
          global.dinoScreamAudio.currentTime = 0;
        }
      } catch (e) {}

      if (!silent && GameState.act === 'intro') {
        DialogueQueue.enqueue({
          speaker: 'Game Dev',
          message: 'Jurassic Park ninnu oru T-Rex odi vannittund! Vazhiyil ninnu maari nilkku!',
          subtext: 'ONLY IN ACT 1 • KEEP EXPLORING BEFORE EVENING',
          duration: 6000
        });
      }
    }
  }

  // --- ACT 2: 15-SECOND SILENT INTERACTIVE MINECRAFT VOXEL WORLD ---
  const MinecraftRealm = {
    group: null,
    blocks: new Map(), // "x,y,z" -> { x, y, z, type, mesh }
    meshes: [],
    tnts: [],
    mobs: [],
    selectedSlot: 0, // 0: Pickaxe, 1: Grass, 2: Wood, 3: Cobble, 4: TNT
    inventory: { grass: 16, wood: 16, cobble: 16, tnt: 4 },
    timeLeft: 15.0,
    portalGroup: null,
    portalActive: false,
    portalStarted: false,
    _mats: null,
    _boxGeo: null,
    _originY: 0,

    initMats() {
      if (this._mats) return;
      this._boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const tTop = TexFactory.minecraftBlock('grass_top');
      const tSide = TexFactory.minecraftBlock('grass_side');
      const tDirt = TexFactory.minecraftBlock('dirt');
      const tWood = TexFactory.minecraftBlock('wood');
      const tLeaves = TexFactory.minecraftBlock('leaves');
      const tCobble = TexFactory.minecraftBlock('cobble');
      const tTnt = TexFactory.minecraftBlock('tnt');

      this._mats = {
        grass: [
          new THREE.MeshLambertMaterial({ map: tSide }),
          new THREE.MeshLambertMaterial({ map: tSide }),
          new THREE.MeshLambertMaterial({ map: tTop }),
          new THREE.MeshLambertMaterial({ map: tDirt }),
          new THREE.MeshLambertMaterial({ map: tSide }),
          new THREE.MeshLambertMaterial({ map: tSide })
        ],
        dirt: new THREE.MeshLambertMaterial({ map: tDirt }),
        wood: new THREE.MeshLambertMaterial({ map: tWood }),
        leaves: new THREE.MeshLambertMaterial({ map: tLeaves }),
        cobble: new THREE.MeshLambertMaterial({ map: tCobble }),
        tnt: new THREE.MeshLambertMaterial({ map: tTnt, emissive: 0x000000 })
      };
    },

    key(x, y, z) {
      return `${x},${y},${z}`;
    },

    addBlock(x, y, z, type) {
      const k = this.key(x, y, z);
      if (this.blocks.has(k)) return;
      const mat = this._mats[type] || this._mats.dirt;
      const mesh = new THREE.Mesh(this._boxGeo, mat);
      mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { vx: x, vy: y, vz: z, type };
      this.group.add(mesh);
      const rec = { x, y, z, type, mesh };
      this.blocks.set(k, rec);
      this.meshes.push(mesh);
      return rec;
    },

    removeBlock(x, y, z) {
      const k = this.key(x, y, z);
      const rec = this.blocks.get(k);
      if (!rec) return null;
      this.group.remove(rec.mesh);
      const mIdx = this.meshes.indexOf(rec.mesh);
      if (mIdx !== -1) this.meshes.splice(mIdx, 1);
      this.blocks.delete(k);
      return rec.type;
    },

    build(scene) {
      this.clear(scene);
      this.initMats();
      this.group = new THREE.Group();
      this.timeLeft = 15.0;
      this.portalActive = false;
      this.portalStarted = false;
      this.selectedSlot = 0;
      this.inventory = { grass: 16, wood: 16, cobble: 16, tnt: 4 };

      // Build 18x18 chunk terrain [-9..8]
      for (let x = -9; x <= 8; x++) {
        for (let z = -9; z <= 8; z++) {
          const hill = (Math.abs(x) > 4 || Math.abs(z) > 4) ? Math.floor((Math.sin(x * 0.45) + Math.cos(z * 0.45) + 2) * 0.7) : 0;
          this.addBlock(x, -2, z, 'cobble');
          this.addBlock(x, -1, z, 'dirt');
          for (let h = 0; h <= hill; h++) {
            this.addBlock(x, h, z, h === hill ? 'grass' : 'dirt');
          }
        }
      }

      // Build 3 Pixel Oak Trees
      [[-5, -5], [5, -6], [-6, 5]].forEach(([tx, tz]) => {
        const baseY = this.getTopY(tx, tz);
        for (let ty = baseY; ty < baseY + 4; ty++) this.addBlock(tx, ty, tz, 'wood');
        for (let lx = -1; lx <= 1; lx++) {
          for (let lz = -1; lz <= 1; lz++) {
            this.addBlock(tx + lx, baseY + 3, tz + lz, 'leaves');
            this.addBlock(tx + lx, baseY + 4, tz + lz, 'leaves');
          }
        }
        this.addBlock(tx, baseY + 5, tz, 'leaves');
      });

      // Small Cobblestone Hut + TNT Pile
      for (let y = 1; y <= 3; y++) {
        this.addBlock(4, y, 4, 'cobble');
        this.addBlock(5, y, 4, 'cobble');
        this.addBlock(6, y, 4, 'cobble');
      }
      this.addBlock(3, 1, 3, 'tnt');
      this.addBlock(3, 1, 4, 'tnt');

      // Blocky Square Minecraft Sun & Clouds overhead
      const mcSun = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 2), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      mcSun.position.set(45, 75, -55);
      this.group.add(mcSun);
      for (let i = 0; i < 6; i++) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
        c.position.set(-40 + i * 18, 42 + (i % 2) * 4, -20 + (i % 3) * 14);
        this.group.add(c);
      }

      // Cute Voxel Pink Pig Mob wandering around
      for (let m = 0; m < 2; m++) {
        const pig = new THREE.Group();
        const pink = new THREE.MeshLambertMaterial({ color: 0xf9a8d4 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.3), pink);
        body.position.y = 0.65;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), pink);
        head.position.set(0, 0.85, 0.7);
        const snout = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.14), new THREE.MeshLambertMaterial({ color: 0xf472b6 }));
        snout.position.set(0, 0.78, 1.08);
        pig.add(body, head, snout);
        pig.position.set(-2 + m * 5, 1, -3 + m * 6);
        this.group.add(pig);
        this.mobs.push({ mesh: pig, angle: Math.random() * 6, timer: 2 });
      }

      scene.add(this.group);
      this.updateHotbarUI();
    },

    clear(scene) {
      if (this.group) scene.remove(this.group);
      if (this.portalGroup) scene.remove(this.portalGroup);
      this.blocks.clear();
      this.meshes.length = 0;
      this.tnts.length = 0;
      this.mobs.length = 0;
      this.group = null;
      this.portalGroup = null;
    },

    getTopY(x, z) {
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      for (let y = 15; y >= -5; y--) {
        if (this.blocks.has(this.key(ix, y, iz))) return y + 1;
      }
      return -10;
    },

    isSolidAt(x, y, z) {
      if (this.portalActive && Math.hypot(x - this.portalCenterX, z - this.portalCenterZ) < 2.6) {
        return false; // Portal pit drops cleanly!
      }
      return this.blocks.has(this.key(Math.floor(x), Math.floor(y), Math.floor(z)));
    },

    selectSlot(idx) {
      this.selectedSlot = idx;
      Sound.playBlockPop(560);
      this.updateHotbarUI();
    },

    updateHotbarUI() {
      document.querySelectorAll('.mc-slot').forEach((el, i) => {
        el.classList.toggle('active', i === this.selectedSlot);
      });
      const cGrass = document.getElementById('mc-cnt-grass');
      const cWood = document.getElementById('mc-cnt-wood');
      const cCobble = document.getElementById('mc-cnt-cobble');
      const cTnt = document.getElementById('mc-cnt-tnt');
      if (cGrass) cGrass.innerText = this.inventory.grass;
      if (cWood) cWood.innerText = this.inventory.wood;
      if (cCobble) cCobble.innerText = this.inventory.cobble;
      if (cTnt) cTnt.innerText = this.inventory.tnt;
    },

    // Raycast Action: Mine block OR Place selected block
    interact(camera, playerPos, playerYaw, mode = 'auto') {
      if (this.portalActive) return;
      const raycaster = new THREE.Raycaster();
      const eye = new THREE.Vector3(playerPos.x, playerPos.y + 1.35, playerPos.z);
      const fwdDir = new THREE.Vector3(Math.sin(playerYaw), -0.32, Math.cos(playerYaw)).normalize();
      raycaster.set(eye, fwdDir);
      raycaster.far = 5.5;
      const hits = raycaster.intersectObjects(this.meshes, false);

      let hit = hits.length > 0 ? hits[0] : null;
      if (!hit) {
        // Fallback: target voxel directly ~2.0m ahead of player!
        const tx = Math.floor(playerPos.x + Math.sin(playerYaw) * 2.0);
        const tz = Math.floor(playerPos.z + Math.cos(playerYaw) * 2.0);
        const topY = this.getTopY(tx, tz) - 1;
        const rec = this.blocks.get(this.key(tx, topY, tz));
        if (rec) {
          hit = { object: rec.mesh, face: { normal: new THREE.Vector3(0, 1, 0) } };
        }
      }
      if (!hit) return;

      const { vx, vy, vz, type } = hit.object.userData;
      const shouldPlace = (mode === 'place') || (mode === 'auto' && this.selectedSlot > 0);

      if (!shouldPlace) {
        // MINE / BREAK BLOCK OR IGNITE TNT!
        if (type === 'tnt') {
          this.igniteTNT(vx, vy, vz);
          return;
        }
        const brokenType = this.removeBlock(vx, vy, vz);
        if (brokenType) {
          Sound.playBlockPop(310);
          if (brokenType === 'dirt' || brokenType === 'grass') this.inventory.grass++;
          else if (brokenType === 'wood' || brokenType === 'leaves') this.inventory.wood++;
          else this.inventory.cobble++;
          this.updateHotbarUI();
          ToastManager.show(`⛏️ Mined ${brokenType.toUpperCase()}!`);
        }
      } else {
        // PLACE BLOCK FROM HOTBAR!
        const slotMap = [null, 'grass', 'wood', 'cobble', 'tnt'];
        const placeType = slotMap[this.selectedSlot] || 'cobble';
        if ((this.inventory[placeType] || 0) <= 0) {
          ToastManager.show(`❌ Out of ${placeType.toUpperCase()}! Mine blocks first!`);
          return;
        }
        const n = hit.face ? hit.face.normal : new THREE.Vector3(0, 1, 0);
        let px = vx + Math.round(n.x);
        let py = vy + Math.round(n.y);
        let pz = vz + Math.round(n.z);

        // If target spot overlaps player's body, step 1 block forward instead of failing silently
        if (Math.floor(playerPos.x) === px && Math.floor(playerPos.z) === pz && py <= Math.floor(playerPos.y + 1.5) && py >= Math.floor(playerPos.y)) {
          px = Math.floor(playerPos.x + Math.sin(playerYaw) * 2.1);
          pz = Math.floor(playerPos.z + Math.cos(playerYaw) * 2.1);
          py = this.getTopY(px, pz);
        }
        if (!this.blocks.has(this.key(px, py, pz))) {
          this.addBlock(px, py, pz, placeType);
          this.inventory[placeType]--;
          this.updateHotbarUI();
          Sound.playBlockPop(480);
          if (placeType === 'tnt') {
            this.igniteTNT(px, py, pz);
          }
        }
      }
    },

    igniteTNT(x, y, z) {
      const rec = this.blocks.get(this.key(x, y, z));
      if (!rec || rec.ignited) return;
      rec.ignited = true;
      Sound.playCreeperFuse();
      ToastManager.show('🧨 TNT IGNITED! STAND BACK!');
      this.tnts.push({ x, y, z, fuse: 2.0, mesh: rec.mesh });
    },

    update(dt, scene, player) {
      // Update ignited TNT blocks
      for (let i = this.tnts.length - 1; i >= 0; i--) {
        const t = this.tnts[i];
        t.fuse -= dt;
        t.mesh.scale.setScalar(1 + Math.sin(t.fuse * 22) * 0.14);
        if (t.fuse <= 0) {
          this.tnts.splice(i, 1);
          Sound.playExplosion();
          for (let dx = -2; dx <= 2; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
              for (let dz = -2; dz <= 2; dz++) {
                if (dx * dx + dy * dy + dz * dz <= 5) {
                  this.removeBlock(t.x + dx, t.y + dy, t.z + dz);
                }
              }
            }
          }
          ToastManager.show('💥 TNT BLAST!');
        }
      }

      // Wander blocky pigs
      this.mobs.forEach(m => {
        m.timer -= dt;
        if (m.timer <= 0) { m.timer = 2.5; m.angle += (Math.random() - 0.5) * 2.5; }
        const nx = m.mesh.position.x + Math.sin(m.angle) * 1.4 * dt;
        const nz = m.mesh.position.z + Math.cos(m.angle) * 1.4 * dt;
        if (Math.abs(nx) < 7 && Math.abs(nz) < 7) {
          m.mesh.position.x = nx;
          m.mesh.position.z = nz;
          m.mesh.position.y = Math.max(0, this.getTopY(nx, nz));
          m.mesh.rotation.y = m.angle;
        } else {
          m.angle += Math.PI;
        }
      });

      // Straight Sky-Fall out of Minecraft bottom (no portal tunnel!)
      if (this.portalActive) {
        player.velocity.y -= 28 * dt;
        player.group.position.y += player.velocity.y * dt;
        player.group.rotation.y += 2.2 * dt;
        if (player.group.position.y <= -9 && global.finishPortalToLeonida) {
          this.portalActive = false;
          global.finishPortalToLeonida();
        }
        return;
      }

      // Hidden 15-Second Timer Countdown (no visible timer UI!)
      if (!GameState.isPaused && !this.portalStarted) {
        this.timeLeft = Math.max(0, this.timeLeft - dt);

        if (this.timeLeft <= 0) {
          this.portalStarted = true;
          GameState.isPaused = true;
          DialogueQueue.clear();
          DialogueQueue.enqueue({
            speaker: 'Game Dev',
            message: 'Wait a second... Sorry!! WRONG WORLD!! 😅 Dropping you to the real GTA VI Leonida!',
            subtext: 'FALLING OUT INTO THE OPEN LEONIDA SKY...',
            duration: 3800,
            onComplete: () => {
              GameState.isPaused = false;
              this.openMuzanPortalBelow(scene, player);
            }
          });
        }
      }
    },

    openMuzanPortalBelow(scene, player) {
      this.portalActive = true;
      GameState.act = 'portal';
      const pPos = player.group.position;
      this.portalCenterX = Math.floor(pPos.x);
      this.portalCenterZ = Math.floor(pPos.z);

      Sound.playSkywind(0.8);

      // Open the voxel floor right underneath the player so they fall straight down into open sky!
      const px = Math.floor(pPos.x);
      const pz = Math.floor(pPos.z);
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          for (let dy = -4; dy <= 6; dy++) {
            this.removeBlock(px + dx, dy, pz + dz);
          }
        }
      }

      player.velocity.y = -3.5;
      ToastManager.show('🌌 FLOOR OPENED — FALLING INTO GTA VI LEONIDA SKY!');
    }
  };

  global.RageBaitTraps = RageBaitTraps;
  global.IntroTRex = IntroTRex;
  global.MinecraftCreeper = MinecraftCreeper;
  global.MinecraftRealm = MinecraftRealm;
})(window);
