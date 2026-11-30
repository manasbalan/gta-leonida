/* ============================================================================
   VICE LEONIDA: REALISTIC ARTICULATED 3D HUMANS (ZERO ROBLOX BLOCKS),
   SCULPTED VEHICLES, AIRCRAFT, HELICOPTER, PARACHUTE, AND FIXED COMBAT ENGINE
   ============================================================================ */

(function (global) {
  'use strict';

  const Entities = {
    npcs: [],
    vehicles: [],
    cops: [],
    policeCars: [],
    enemies: [],
    projectiles: [],
    grenades: [],
    explosions: [],
    particles: [],
    chopper: null
  };

  // --- HELPER: SCULPTED ANATOMICAL LIMB SEGMENT ---
  function makeCapsuleMesh(rTop, rBot, len, mat) {
    const grp = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10), mat);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    grp.add(cyl);

    const topCap = new THREE.Mesh(new THREE.SphereGeometry(rTop, 10, 8), mat);
    topCap.position.y = len / 2;
    topCap.castShadow = true;
    grp.add(topCap);

    const botCap = new THREE.Mesh(new THREE.SphereGeometry(rBot, 10, 8), mat);
    botCap.position.y = -len / 2;
    botCap.castShadow = true;
    grp.add(botCap);
    return grp;
  }

  // --- REALISTIC ARTICULATED HUMAN CHARACTER BUILDER ---
  function buildRealisticHumanRig(opts) {
    const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor || 0xe2a882, roughness: 0.65, metalness: 0.02 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: opts.shirtColor || 0xf43f5e, roughness: 0.72 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: opts.jacketColor || opts.shirtColor || 0x1e293b, roughness: 0.55 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsColor || 0x1e3a5f, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor || 0x241712, roughness: 0.75 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.92; // Hip height (realistic ~1.82m total human height!)
    root.add(bodyPivot);

    // Pelvis / Hips
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.18, 12), pantsMat);
    pelvis.scale.set(1.15, 1, 0.75);
    pelvis.castShadow = true;
    bodyPivot.add(pelvis);

    // Belt + Metallic Buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.055, 12), shoeMat);
    belt.scale.set(1.16, 1, 0.78);
    belt.position.y = 0.08;
    bodyPivot.add(belt);

    // Sculpted Torso (Ribcage + Shoulders + Collar)
    const torso = new THREE.Group();
    torso.position.y = 0.1;
    bodyPivot.add(torso);

    const chestWidth = opts.isFemale ? 0.185 : 0.215;
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(chestWidth, 0.16, 0.44, 12), shirtMat);
    chest.scale.set(1.25, 1, 0.72);
    chest.position.y = 0.24;
    chest.castShadow = true;
    chest.receiveShadow = true;
    torso.add(chest);

    if (opts.hasJacket) {
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(chestWidth + 0.014, 0.168, 0.42, 12, 1, true, Math.PI * 0.15, Math.PI * 1.7), jacketMat);
      vest.scale.set(1.26, 1, 0.74);
      vest.position.y = 0.24;
      vest.rotation.y = Math.PI;
      vest.castShadow = true;
      torso.add(vest);
    }

    // Shoulders
    const shoulderOffset = opts.isFemale ? 0.23 : 0.265;
    const shL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), opts.hasJacket ? jacketMat : shirtMat);
    shL.position.set(-shoulderOffset, 0.42, 0);
    const shR = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), opts.hasJacket ? jacketMat : shirtMat);
    shR.position.set(shoulderOffset, 0.42, 0);
    torso.add(shL, shR);

    // Neck + Anatomically Sculpted Head
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.48, 0);
    torso.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 10), skinMat);
    neck.position.y = 0.05;
    headPivot.add(neck);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinMat);
    cranium.scale.set(0.92, 1.12, 1.0);
    cranium.position.y = 0.2;
    cranium.castShadow = true;
    headPivot.add(cranium);

    // Nose & Jawline hint
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 6), skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.19, 0.128);
    headPivot.add(nose);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.025, 6, 6);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.45, 1, 0.7);
    earL.position.set(-0.115, 0.2, 0);
    const earR = earL.clone();
    earR.position.x = 0.115;
    headPivot.add(earL, earR);

    // Eyes / Aviator Sunglasses
    if (opts.sunglasses) {
      const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.02), darkMat);
      lensL.position.set(-0.044, 0.225, 0.115);
      const lensR = lensL.clone();
      lensR.position.x = 0.044;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.02), darkMat);
      bridge.position.set(0, 0.232, 0.118);
      headPivot.add(lensL, lensR, bridge);
    } else {
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), whiteMat);
      eyeL.position.set(-0.042, 0.222, 0.108);
      const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), darkMat);
      pupilL.position.set(-0.042, 0.222, 0.121);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.042;
      const pupilR = pupilL.clone(); pupilR.position.x = 0.042;
      headPivot.add(eyeL, pupilL, eyeR, pupilR);
    }

    // Hair / Hat
    if (opts.isCop) {
      const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.12, 0.08, 12), shirtMat);
      capCrown.position.set(0, 0.305, 0);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.12), shoeMat);
      brim.position.set(0, 0.275, 0.11);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.015), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2 }));
      badge.position.set(0, 0.31, 0.125);
      headPivot.add(capCrown, brim, badge);
    } else if (opts.isFemale) {
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
      hairCap.scale.set(0.95, 1.12, 1.05);
      hairCap.position.set(0, 0.215, -0.01);
      hairCap.rotation.x = -0.18;
      const ponytail = makeCapsuleMesh(0.045, 0.025, 0.28, hairMat);
      ponytail.position.set(0, 0.14, -0.155);
      ponytail.rotation.x = 0.35;
      headPivot.add(hairCap, ponytail);
    } else {
      const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), hairMat);
      hairTop.scale.set(0.96, 1.05, 1.04);
      hairTop.position.set(0, 0.22, -0.012);
      hairTop.rotation.x = -0.15;
      headPivot.add(hairTop);
      if (opts.hasCap) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.134, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 }));
        cap.position.set(0, 0.225, -0.01);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.11), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
        visor.position.set(0, 0.25, 0.12);
        headPivot.add(cap, visor);
      }
    }

    // Articulated Left & Right Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * shoulderOffset, 0.42, 0);
      torso.add(shoulder);

      const sleeveMat = opts.shortSleeves ? skinMat : (opts.hasJacket ? jacketMat : shirtMat);
      const upperArm = makeCapsuleMesh(0.056, 0.048, 0.25, sleeveMat);
      upperArm.position.y = -0.125;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.26;
      shoulder.add(elbow);

      const forearm = makeCapsuleMesh(0.046, 0.036, 0.24, skinMat);
      forearm.position.y = -0.12;
      elbow.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
      hand.scale.set(0.85, 1.15, 0.9);
      hand.position.y = -0.25;
      elbow.add(hand);

      return { shoulder, elbow, hand };
    }

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Articulated Left & Right Legs (Hip -> Thigh -> Knee -> Shin -> Sneaker/Boot)
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.105, -0.06, 0);
      bodyPivot.add(hip);

      const thigh = makeCapsuleMesh(0.082, 0.064, 0.39, pantsMat);
      thigh.position.y = -0.195;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.4;
      hip.add(knee);

      const shin = makeCapsuleMesh(0.062, 0.046, 0.39, pantsMat);
      shin.position.y = -0.195;
      knee.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.22), shoeMat);
      shoe.position.set(0, -0.42, 0.045);
      shoe.castShadow = true;
      knee.add(shoe);

      return { hip, knee };
    }

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    return {
      root, bodyPivot, torso, headPivot,
      leftArm, rightArm, leftLeg, rightLeg
    };
  }

  // --- PLAYER PROTAGONIST CLASS (LUCIA / JASON + WEAPONS + PARACHUTE) ---
  class HumanCharacter {
    constructor(isLucia = true) {
      this.group = new THREE.Group();
      this.isLucia = isLucia;
      this.speed = 9.5;
      this.velocity = new THREE.Vector3();
      this.isGrounded = true;
      this.animTime = 0;
      this.isPunching = false;
      this.punchTime = 0;
      this.rig = null;
      this.parachuteGroup = null;
      this.buildModel();
    }

    buildModel() {
      while (this.group.children.length > 0) this.group.remove(this.group.children[0]);

      this.rig = buildRealisticHumanRig(this.isLucia ? {
        isFemale: true,
        skinColor: 0xd99b74,
        shirtColor: 0xe11d48,
        jacketColor: 0x1e293b,
        hasJacket: true,
        pantsColor: 0x1d4ed8,
        hairColor: 0x2a1810,
        sunglasses: true,
        shortSleeves: false
      } : {
        isFemale: false,
        skinColor: 0xe8b48e,
        shirtColor: 0x0891b2,
        jacketColor: 0x334155,
        hasJacket: true,
        pantsColor: 0x1e293b,
        hairColor: 0x452b17,
        hasCap: false,
        sunglasses: true,
        shortSleeves: true
      });

      this.group.add(this.rig.root);

      // Attach Detailed 3D Weapons to Right Hand
      const handPivot = this.rig.rightArm.hand;
      const gunMetal = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.75 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.7 });
      const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4f2c, roughness: 0.6 });

      // Knife
      this.meshKnife = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.06), new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9, roughness: 0.2 }));
      blade.position.set(0, 0.02, 0.14);
      blade.rotation.x = Math.PI / 2;
      this.meshKnife.add(blade);
      handPivot.add(this.meshKnife);

      // Pistol (9mm)
      this.meshPistol = new THREE.Group();
      const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.28), gunMetal);
      pSlide.position.set(0, 0.02, 0.12);
      const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.06), gunMetal);
      pGrip.position.set(0, -0.05, 0.02);
      pGrip.rotation.x = 0.2;
      this.meshPistol.add(pSlide, pGrip);
      handPivot.add(this.meshPistol);

      // Micro-SMG
      this.meshSmg = new THREE.Group();
      const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.42), gunMetal);
      sBody.position.set(0, 0.03, 0.16);
      const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.2, 0.05), gunMetal);
      sMag.position.set(0, -0.1, 0.14);
      this.meshSmg.add(sBody, sMag);
      handPivot.add(this.meshSmg);

      // Combat Shotgun
      this.meshShotgun = new THREE.Group();
      const sgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.68, 8), gunMetal);
      sgBarrel.rotation.x = Math.PI / 2;
      sgBarrel.position.set(0, 0.03, 0.26);
      const sgStock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.34), woodMat);
      sgStock.position.set(0, -0.01, -0.04);
      this.meshShotgun.add(sgBarrel, sgStock);
      handPivot.add(this.meshShotgun);

      // Tactical Carbine Rifle
      this.meshRifle = new THREE.Group();
      const rfBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.62), gunMetal);
      rfBody.position.set(0, 0.03, 0.22);
      const rfBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), gunMetal);
      rfBarrel.rotation.x = Math.PI / 2;
      rfBarrel.position.set(0, 0.04, 0.64);
      const rfMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.07), gunMetal);
      rfMag.position.set(0, -0.09, 0.24);
      rfMag.rotation.x = 0.25;
      this.meshRifle.add(rfBody, rfBarrel, rfMag);
      handPivot.add(this.meshRifle);

      // RPG Launcher
      this.meshRpg = new THREE.Group();
      const rpgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.05, 10), oliveMat);
      rpgTube.rotation.x = Math.PI / 2;
      rpgTube.position.set(0, 0.08, 0.2);
      const rocketCone = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
      rocketCone.rotation.x = Math.PI / 2;
      rocketCone.position.set(0, 0.08, 0.78);
      this.meshRpg.add(rpgTube, rocketCone);
      handPivot.add(this.meshRpg);

      // Grenade
      this.meshGrenade = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), oliveMat);
      this.meshGrenade.position.set(0, -0.02, 0.04);
      handPivot.add(this.meshGrenade);

      // High-Detail 3D Parachute Canopy (hidden unless skydiving with chute open)
      this.parachuteGroup = new THREE.Group();
      const canopyMat = new THREE.MeshStandardMaterial({ color: 0xff006e, side: THREE.DoubleSide, roughness: 0.7 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0x00f5d4, side: THREE.DoubleSide, roughness: 0.7 });
      const canopyDome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), canopyMat);
      canopyDome.position.y = 3.2;
      canopyDome.scale.set(1.25, 0.75, 0.95);
      const canopyBand = new THREE.Mesh(new THREE.SphereGeometry(2.63, 16, 6, 0, Math.PI * 2, Math.PI * 0.22, Math.PI * 0.14), stripeMat);
      canopyBand.position.y = 3.2;
      canopyBand.scale.set(1.25, 0.75, 0.95);
      this.parachuteGroup.add(canopyDome, canopyBand);

      const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
      [[-2.2, -1.2], [2.2, -1.2], [-2.2, 1.2], [2.2, 1.2]].forEach(([cx, cz]) => {
        const len = 3.2;
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 4), cordMat);
        cord.position.set(cx * 0.45, 2.35, cz * 0.45);
        cord.lookAt(new THREE.Vector3(cx, 3.6, cz));
        cord.rotateX(Math.PI / 2);
        this.parachuteGroup.add(cord);
      });
      this.parachuteGroup.visible = false;
      this.group.add(this.parachuteGroup);

      this.setWeapon(GameState.currentWeapon || 'fists');
    }

    setGender(isLucia) {
      this.isLucia = isLucia;
      this.buildModel();
    }

    setWeapon(weaponName) {
      GameState.currentWeapon = weaponName;
      if (this.meshKnife) this.meshKnife.visible = (weaponName === 'knife');
      if (this.meshPistol) this.meshPistol.visible = (weaponName === 'pistol');
      if (this.meshSmg) this.meshSmg.visible = (weaponName === 'smg');
      if (this.meshShotgun) this.meshShotgun.visible = (weaponName === 'shotgun');
      if (this.meshRifle) this.meshRifle.visible = (weaponName === 'rifle');
      if (this.meshRpg) this.meshRpg.visible = (weaponName === 'rpg');
      if (this.meshGrenade) this.meshGrenade.visible = (weaponName === 'grenade');
      this.updateWeaponBadge();
    }

    cycleWeapon(dir = 1) {
      const order = ['fists', 'knife', 'pistol', 'smg', 'shotgun', 'rifle', 'rpg', 'grenade'];
      const cur = order.indexOf(GameState.currentWeapon);
      const nextIdx = (cur + dir + order.length) % order.length;
      this.setWeapon(order[nextIdx]);
      Sound.playBlockPop(540);
      ToastManager.show(`🔫 WEAPON: ${order[nextIdx].toUpperCase()}`);
    }

    updateWeaponBadge() {
      const btnSwap = document.getElementById('btn-weapon-swap');
      const weaponIconEl = document.getElementById('weapon-current-icon');
      const badgeEl = document.getElementById('weapon-ammo-badge');
      const attackBtn = document.getElementById('btn-punch');

      const icons = {
        fists: '👊', knife: '🔪', pistol: '🔫', smg: '⚡',
        shotgun: '💥', rifle: '🪖', rpg: '🚀', grenade: '💣'
      };
      const label = icons[GameState.currentWeapon] || '👊';
      if (weaponIconEl) weaponIconEl.innerText = label;
      else if (btnSwap) btnSwap.innerHTML = `<span id="weapon-current-icon">${label}</span><span id="weapon-ammo-badge"></span>`;

      if (attackBtn) {
        attackBtn.innerText = (GameState.currentWeapon === 'fists' || GameState.currentWeapon === 'knife') ? '👊' : '🔥';
      }

      const finalBadge = document.getElementById('weapon-ammo-badge');
      if (finalBadge) {
        if (GameState.currentWeapon === 'fists' || GameState.currentWeapon === 'knife') {
          finalBadge.innerText = '';
          finalBadge.style.display = 'none';
        } else {
          finalBadge.style.display = 'inline-block';
          finalBadge.innerText = GameState.ammo[GameState.currentWeapon] || 0;
        }
      }
    }

    animate(dt, isMoving, isDriving) {
      if (!this.rig) return;
      const r = this.rig;

      const showWep = !(GameState.isSwimming || isDriving || GameState.isParachuting);
      const cw = showWep ? GameState.currentWeapon : 'fists';
      if (this.meshKnife) this.meshKnife.visible = (cw === 'knife');
      if (this.meshPistol) this.meshPistol.visible = (cw === 'pistol');
      if (this.meshSmg) this.meshSmg.visible = (cw === 'smg');
      if (this.meshShotgun) this.meshShotgun.visible = (cw === 'shotgun');
      if (this.meshRifle) this.meshRifle.visible = (cw === 'rifle');
      if (this.meshRpg) this.meshRpg.visible = (cw === 'rpg');
      if (this.meshGrenade) this.meshGrenade.visible = (cw === 'grenade');

      // Parachute / Skydiving Pose!
      if (GameState.isParachuting) {
        this.parachuteGroup.visible = !!GameState.parachuteDeployed;
        if (GameState.parachuteDeployed) {
          r.bodyPivot.rotation.x = 0.08;
          r.leftArm.shoulder.rotation.set(-2.6, 0, -0.35);
          r.rightArm.shoulder.rotation.set(-2.6, 0, 0.35);
          r.leftArm.elbow.rotation.x = -0.5;
          r.rightArm.elbow.rotation.x = -0.5;
          r.leftLeg.hip.rotation.x = 0.2;
          r.rightLeg.hip.rotation.x = -0.15;
          r.leftLeg.knee.rotation.x = 0.45;
          r.rightLeg.knee.rotation.x = 0.35;
        } else {
          // Freefall skydiving spread-eagle!
          r.bodyPivot.rotation.x = 1.25;
          r.leftArm.shoulder.rotation.set(-0.5, 0, -1.1);
          r.rightArm.shoulder.rotation.set(-0.5, 0, 1.1);
          r.leftArm.elbow.rotation.x = -0.6;
          r.rightArm.elbow.rotation.x = -0.6;
          r.leftLeg.hip.rotation.set(0.3, 0, -0.25);
          r.rightLeg.hip.rotation.set(0.3, 0, 0.25);
          r.leftLeg.knee.rotation.x = 0.5;
          r.rightLeg.knee.rotation.x = 0.5;
        }
        return;
      } else {
        this.parachuteGroup.visible = false;
        r.bodyPivot.rotation.x = 0;
        r.headPivot.rotation.x = 0;
      }

      // REAL 3D SWIMMING ANIMATION (Freestyle stroke & Treading water!)
      if (GameState.isSwimming && !isDriving) {
        this.group.scale.set(1, 1, 1);
        if (isMoving) {
          this.animTime += dt * (GameState.isSprinting ? 10.5 : 7.5);
          const stroke = this.animTime;
          r.bodyPivot.position.y = 0.65 + Math.sin(stroke * 2) * 0.04;
          r.bodyPivot.rotation.x = 1.28; // Horizontal prone swim!
          r.headPivot.rotation.x = -0.85; // Keep head/face cleanly above water surface!
          // Freestyle alternating arm crawl
          r.leftArm.shoulder.rotation.set(-stroke, 0.15, -0.22);
          r.rightArm.shoulder.rotation.set(-stroke + Math.PI, -0.15, 0.22);
          r.leftArm.elbow.rotation.x = -0.35;
          r.rightArm.elbow.rotation.x = -0.35;
          // Rapid flutter kick
          const kick = Math.sin(stroke * 2.2) * 0.42;
          r.leftLeg.hip.rotation.x = kick;
          r.rightLeg.hip.rotation.x = -kick;
          r.leftLeg.knee.rotation.x = 0.22 + Math.max(0, -kick * 0.4);
          r.rightLeg.knee.rotation.x = 0.22 + Math.max(0, kick * 0.4);
        } else {
          // Treading water calmly at surface
          this.animTime += dt * 3.4;
          const bob = Math.sin(this.animTime);
          r.bodyPivot.position.y = 0.72 + bob * 0.05;
          r.bodyPivot.rotation.x = 0.22;
          r.headPivot.rotation.x = -0.18;
          r.leftArm.shoulder.rotation.set(-0.7, 0.4 + bob * 0.35, -0.55);
          r.rightArm.shoulder.rotation.set(-0.7, -0.4 - bob * 0.35, 0.55);
          r.leftArm.elbow.rotation.x = -0.75;
          r.rightArm.elbow.rotation.x = -0.75;
          r.leftLeg.hip.rotation.x = bob * 0.35;
          r.rightLeg.hip.rotation.x = -bob * 0.35;
          r.leftLeg.knee.rotation.x = 0.45;
          r.rightLeg.knee.rotation.x = 0.45;
        }
        return;
      }

      if (isDriving) {
        this.group.scale.set(0.84, 0.84, 0.84);
        r.bodyPivot.position.y = 0.34;
        r.leftArm.shoulder.rotation.set(-1.1, 0.25, 0);
        r.rightArm.shoulder.rotation.set(-1.1, -0.25, 0);
        r.leftArm.elbow.rotation.x = -0.5;
        r.rightArm.elbow.rotation.x = -0.5;
        r.leftLeg.hip.rotation.set(-1.45, 0, 0);
        r.rightLeg.hip.rotation.set(-1.45, 0, 0);
        r.leftLeg.knee.rotation.x = 1.35;
        r.rightLeg.knee.rotation.x = 1.35;
        return;
      }
      this.group.scale.set(1, 1, 1);
      r.bodyPivot.position.y = 0.92;

      if (GameState.isAiming) {
        r.rightArm.shoulder.rotation.set(-Math.PI / 2, 0, 0);
        r.leftArm.shoulder.rotation.set(-Math.PI / 2, 0.35, 0);
        r.rightArm.elbow.rotation.x = -0.15;
        r.leftArm.elbow.rotation.x = -0.4;
        if (isMoving) {
          this.animTime += dt * 9;
          const s = Math.sin(this.animTime);
          r.leftLeg.hip.rotation.x = s * 0.55;
          r.rightLeg.hip.rotation.x = -s * 0.55;
          r.leftLeg.knee.rotation.x = Math.max(0, -s * 0.6);
          r.rightLeg.knee.rotation.x = Math.max(0, s * 0.6);
        } else {
          r.leftLeg.hip.rotation.set(0, 0, 0);
          r.rightLeg.hip.rotation.set(0, 0, 0);
          r.leftLeg.knee.rotation.x = 0.08;
          r.rightLeg.knee.rotation.x = 0.08;
        }
        return;
      }

      if (this.isPunching) {
        this.punchTime += dt * 15;
        r.rightArm.shoulder.rotation.x = -Math.sin(this.punchTime) * 1.65;
        r.rightArm.elbow.rotation.x = -0.35;
        r.torso.rotation.y = Math.sin(this.punchTime) * 0.35;
        if (this.punchTime >= Math.PI) {
          this.isPunching = false;
          this.punchTime = 0;
          r.torso.rotation.y = 0;
        }
        return;
      }

      if (isMoving) {
        const rate = GameState.isSprinting ? 13.5 : 8.5;
        const amp = GameState.isSprinting ? 0.92 : 0.6;
        this.animTime += dt * rate;
        const swing = Math.sin(this.animTime);

        r.leftLeg.hip.rotation.x = swing * amp;
        r.rightLeg.hip.rotation.x = -swing * amp;
        r.leftLeg.knee.rotation.x = Math.max(0.05, -swing * amp * 0.85);
        r.rightLeg.knee.rotation.x = Math.max(0.05, swing * amp * 0.85);

        r.leftArm.shoulder.rotation.x = -swing * amp * 0.75;
        r.rightArm.shoulder.rotation.x = swing * amp * 0.75;
        r.leftArm.elbow.rotation.x = -0.35 - Math.abs(swing) * 0.3;
        r.rightArm.elbow.rotation.x = -0.35 - Math.abs(swing) * 0.3;

        r.bodyPivot.position.y = 0.92 + Math.abs(Math.cos(this.animTime)) * 0.055;
        r.torso.rotation.x = GameState.isSprinting ? 0.14 : 0.04;
      } else {
        this.animTime += dt * 2.2;
        const breathe = Math.sin(this.animTime) * 0.025;
        r.leftArm.shoulder.rotation.set(breathe, 0, -0.06);
        r.rightArm.shoulder.rotation.set(-breathe, 0, 0.06);
        r.leftArm.elbow.rotation.x = -0.18;
        r.rightArm.elbow.rotation.x = -0.18;
        r.leftLeg.hip.rotation.set(0, 0, 0);
        r.rightLeg.hip.rotation.set(0, 0, 0);
        r.leftLeg.knee.rotation.x = 0.05;
        r.rightLeg.knee.rotation.x = 0.05;
        r.torso.rotation.set(0, 0, 0);
      }
    }

    triggerPunch() {
      if (this.isPunching) return;
      this.isPunching = true;
      this.punchTime = 0;
      Sound.playPunch();
    }
  }

  // --- REALISTIC LIVING NPC PEDESTRIANS (With Wall Avoidance) ---
  class HumanNPC {
    constructor(scene, x, z, opts = {}) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.speed = opts.speed || (2.4 + Math.random() * 1.4);
      this.health = opts.health || 45;
      this.maxHealth = this.health;
      this.isDead = false;
      this.isHostile = !!opts.isHostile;
      this.isSyndicateBoss = !!opts.isSyndicateBoss;
      this.missionTag = opts.missionTag || null;
      this.hasBeenRobbed = false;
      this.animTime = Math.random() * 10;
      this.state = this.isHostile ? 'combat' : 'walk';
      this.panicTimer = 0;
      this.shootTimer = 1.2 + Math.random() * 1.2;
      this.target = null;

      const shirts = [0x0ea5e9, 0x10b981, 0xe11d48, 0xf59e0b, 0x8b5cf6, 0xf8fafc, 0xfb7185];
      const skins = [0xf2c29b, 0xd89b72, 0x9c6644, 0x6f432b, 0xeac09e];
      const pants = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f3f46];

      this.rig = buildRealisticHumanRig({
        isFemale: Math.random() > 0.5,
        skinColor: skins[Math.floor(Math.random() * skins.length)],
        shirtColor: this.isHostile ? 0x18181b : shirts[Math.floor(Math.random() * shirts.length)],
        jacketColor: this.isHostile ? (this.isSyndicateBoss ? 0x991b1b : 0x27272a) : null,
        hasJacket: this.isHostile || Math.random() > 0.5,
        pantsColor: pants[Math.floor(Math.random() * pants.length)],
        hairColor: 0x1f140e,
        sunglasses: this.isHostile || Math.random() > 0.6,
        shortSleeves: !this.isHostile
      });
      this.group.add(this.rig.root);

      if (this.isHostile) {
        const gun = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.35), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.7 }));
        gun.position.set(0, 0.02, 0.16);
        this.rig.rightArm.hand.add(gun);
      }

      const gy = WorldPhysics.getGroundHeight(x, z);
      this.group.position.set(x, gy, z);
      scene.add(this.group);
      Entities.npcs.push(this);
      if (this.isHostile) Entities.enemies.push(this);

      this.chooseNewDestination();
    }

    chooseNewDestination() {
      const p = this.group.position;
      const angle = Math.random() * Math.PI * 2;
      const dist = 25 + Math.random() * 55;
      this.target = {
        x: p.x + Math.cos(angle) * dist,
        z: p.z + Math.sin(angle) * dist
      };
    }

    update(dt, playerPos) {
      if (this.isDead || !this.group.visible) return;

      // Hostile combat AI (Cartel / Syndicate / Ambush enemies)
      if (this.isHostile && playerPos) {
        const dx = playerPos.x - this.group.position.x;
        const dz = playerPos.z - this.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 95) return; // Sleep when far away for mobile smoothness

        const ang = Math.atan2(dx, dz);
        this.group.rotation.y = ang;

        if (dist > 14) {
          const spd = this.speed * 1.45 * dt;
          const next = WorldPhysics.moveWithSlide(
            this.group.position.x, this.group.position.z,
            this.group.position.x + Math.sin(ang) * spd,
            this.group.position.z + Math.cos(ang) * spd,
            0.55, this.group.position.y
          );
          this.group.position.x = next.x;
          this.group.position.z = next.z;
          this.animTime += dt * 10;
        }
        this.group.position.y = Math.max(0, WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z));

        // Aim & fire at player!
        this.rig.rightArm.shoulder.rotation.set(-Math.PI / 2, 0, 0);
        this.rig.leftArm.shoulder.rotation.set(-Math.PI / 2, 0.3, 0);
        const s = dist > 14 ? Math.sin(this.animTime) * 0.65 : 0;
        this.rig.leftLeg.hip.rotation.x = s;
        this.rig.rightLeg.hip.rotation.x = -s;

        this.shootTimer -= dt;
        if (this.shootTimer <= 0 && dist < 48 && !GameState.isDead && !GameState.isBusted) {
          this.shootTimer = this.isSyndicateBoss ? 0.9 : (1.5 + Math.random() * 1.1);
          const origin = this.group.position.clone().add(new THREE.Vector3(0, 1.38, 0));
          const targetPt = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 1.25, (Math.random() - 0.5) * 1.1));
          const dir = targetPt.sub(origin).normalize();
          new Projectile(this.scene, origin, dir, { enemy: true, damage: this.isSyndicateBoss ? 11 : 6 });
          Sound.playGunshot('pistol');
        }
        return;
      }

      if (this.state === 'panic') {
        this.panicTimer -= dt;
        if (this.panicTimer <= 0) {
          this.state = 'walk';
          this.chooseNewDestination();
        }
      }

      if (!this.target) this.chooseNewDestination();
      const dx = this.target.x - this.group.position.x;
      const dz = this.target.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2) {
        this.chooseNewDestination();
        return;
      }

      const angle = Math.atan2(dx, dz);
      this.group.rotation.y = angle;

      const spd = (this.state === 'panic' ? this.speed * 2.1 : this.speed) * dt;
      const res = WorldPhysics.moveWithSlide(
        this.group.position.x, this.group.position.z,
        this.group.position.x + Math.sin(angle) * spd,
        this.group.position.z + Math.cos(angle) * spd,
        0.5, this.group.position.y
      );
      if (res.hit) {
        this.chooseNewDestination();
      } else {
        this.group.position.x = res.x;
        this.group.position.z = res.z;
      }

      const gy = WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z);
      // Avoid walking underwater
      if (gy < -0.25) {
        this.chooseNewDestination();
      } else {
        this.group.position.y = gy;
      }

      this.animTime += dt * (this.state === 'panic' ? 14 : 7.5);
      const swing = Math.sin(this.animTime) * (this.state === 'panic' ? 0.85 : 0.5);
      this.rig.leftArm.shoulder.rotation.x = -swing;
      this.rig.rightArm.shoulder.rotation.x = swing;
      this.rig.leftLeg.hip.rotation.x = swing;
      this.rig.rightLeg.hip.rotation.x = -swing;
      this.rig.leftLeg.knee.rotation.x = Math.max(0, -swing * 0.6);
      this.rig.rightLeg.knee.rotation.x = Math.max(0, swing * 0.6);
    }

    takeDamage(amount, sourceWeapon = 'gun') {
      if (this.isDead) return;
      Sound.playPunch();
      Sound.playOof();

      if (sourceWeapon === 'fists') {
        if (!this.isHostile) {
          this.state = 'panic';
          this.panicTimer = 10;
          if (!this.hasBeenRobbed) {
            this.hasBeenRobbed = true;
            this.health = Math.max(12, this.health - amount);
            if (global.addCash) global.addCash(35);
            Sound.playCash();
            ToastManager.show('💰 Robbed Civilian! +$35');
            if (global.onPersonRobbed) global.onPersonRobbed();
          } else {
            ToastManager.show('👊 Already robbed! Use knife or gun to kill');
          }
          return;
        }
        // Brawl damage vs hostile goons
        this.health -= amount;
        if (this.health <= 0) this.die();
        return;
      }

      // Stabbing (knife), gunfire, explosions, or vehicle impact -> NO robbing, kills civilians cleanly!
      if (!this.isHostile) {
        this.health = 0;
        this.die();
        return;
      }

      const effDmg = sourceWeapon === 'knife' ? Math.max(amount, 95) : amount;
      this.health -= effDmg;
      if (this.health <= 0) this.die();
    }

    die() {
      this.isDead = true;
      this.group.rotation.x = Math.PI / 2;
      this.group.position.y = Math.max(0.25, WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z) + 0.2);

      if (this.isHostile) {
        if (global.addCash) global.addCash(this.isSyndicateBoss ? 1500 : 250);
        Sound.playCash();
        if (global.onEnemyEliminated) global.onEnemyEliminated(this);
        setTimeout(() => {
          this.scene.remove(this.group);
          const idx = Entities.npcs.indexOf(this);
          if (idx !== -1) Entities.npcs.splice(idx, 1);
          const eIdx = Entities.enemies.indexOf(this);
          if (eIdx !== -1) Entities.enemies.splice(eIdx, 1);
        }, 5000);
        return;
      }

      if (global.addCash) global.addCash(90);
      ToastManager.show('Civilian Down! +$90 Dropped');
      Sound.playCash();

      if (!GameState.hasKilledFirstPerson && global.onPersonKilled) {
        global.onPersonKilled('civilian');
      }

      if (GameState.wantedLevel === 0 && global.setWantedLevel) {
        global.setWantedLevel(1);
        ToastManager.show('🚨 POLICE ALERT: Crime Witnessed! 1-Star Wanted');
      }

      const ox = this.group.position.x;
      const oz = this.group.position.z;
      setTimeout(() => {
        if (!this.group.parent) return;
        this.isDead = false;
        this.health = this.maxHealth;
        this.hasBeenRobbed = false;
        this.state = 'walk';
        this.group.rotation.x = 0;
        const gy = WorldPhysics.getGroundHeight(ox, oz);
        this.group.position.set(ox, Math.max(0, gy), oz);
        this.chooseNewDestination();
      }, 22000);
    }
  }

  // --- REALISTIC POLICE FOOT OFFICER ---
  class PoliceOfficer {
    constructor(scene, x, z) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.speed = 7.4;
      this.health = 70;
      this.isDead = false;
      this.animTime = Math.random() * 10;
      this.shootTimer = 1.5;
      this.tackleTimer = 0;
      this.attackCooldown = 0;

      this.rig = buildRealisticHumanRig({
        isFemale: false,
        isCop: true,
        skinColor: 0xe2ab84,
        shirtColor: 0x1e3a8a,
        pantsColor: 0x0f172a,
        sunglasses: true,
        shortSleeves: true
      });
      this.group.add(this.rig.root);

      const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), new THREE.MeshStandardMaterial({ color: 0x111 }));
      baton.position.set(0, -0.1, 0.14);
      baton.rotation.x = Math.PI / 3;
      this.rig.rightArm.hand.add(baton);

      this.group.position.set(x, Math.max(0, WorldPhysics.getGroundHeight(x, z)), z);
      scene.add(this.group);
      Entities.cops.push(this);
    }

    update(dt, playerPos) {
      if (this.isDead) return;
      if (GameState.wantedLevel <= 0 || GameState.act === 'minecraft' || GameState.isParachuting) {
        this.group.visible = false;
        return;
      }
      this.group.visible = true;

      const dx = playerPos.x - this.group.position.x;
      const dz = playerPos.z - this.group.position.z;
      const dy = Math.abs(playerPos.y - this.group.position.y);
      const dist = Math.hypot(dx, dz);

      const isFlying = GameState.inVehicle && GameState.currentVehicle && GameState.currentVehicle.isPlane && GameState.currentVehicle.altitude > 3;
      if (GameState.isBusted || GameState.isDead || isFlying || dy > 4.5) {
        this.tackleTimer = 0;
        return;
      }

      const ang = Math.atan2(dx, dz);
      this.group.rotation.y = ang;

      if (dist > 2.2) {
        const moveSpd = (this.speed + GameState.wantedLevel * 0.45) * dt;
        const res = WorldPhysics.moveWithSlide(
          this.group.position.x, this.group.position.z,
          this.group.position.x + Math.sin(ang) * moveSpd,
          this.group.position.z + Math.cos(ang) * moveSpd,
          0.55, this.group.position.y
        );
        this.group.position.x = res.x;
        this.group.position.z = res.z;
        this.group.position.y = Math.max(0, WorldPhysics.getGroundHeight(res.x, res.z));

        this.animTime += dt * 10;
        const swing = Math.sin(this.animTime) * 0.75;
        this.rig.leftArm.shoulder.rotation.x = -swing;
        this.rig.rightArm.shoulder.rotation.x = swing;
        this.rig.leftLeg.hip.rotation.x = swing;
        this.rig.rightLeg.hip.rotation.x = -swing;
      }

      // 2+ stars: Cops shoot at wanted suspect if within gun range!
      if (GameState.wantedLevel >= 2 && dist > 6 && dist < 42) {
        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
          this.shootTimer = Math.max(0.85, 2.2 - GameState.wantedLevel * 0.25);
          const origin = this.group.position.clone().add(new THREE.Vector3(0, 1.38, 0));
          const aim = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.2, (Math.random() - 0.5) * 1.4)).sub(origin).normalize();
          new Projectile(this.scene, origin, aim, { enemy: true, damage: 7 });
          Sound.playGunshot('pistol');
        }
      }

      // Close-range tackle arrest (ONLY on foot, or if player stopped in non-hijacked chase after 2.4s)
      if (!GameState.inVehicle && dist < 2.1 && dy < 2.2) {
        this.tackleTimer += dt;
        this.attackCooldown -= dt;
        if (this.attackCooldown <= 0) {
          this.attackCooldown = 1.0;
          if (global.damagePlayer) global.damagePlayer(10);
          Sound.playPunch();
          ToastManager.show('👮 Officer tackling you! Sprint away!');
        }
        if (this.tackleTimer > 2.2 && global.bustPlayer) {
          this.tackleTimer = 0;
          global.bustPlayer();
        }
      } else {
        this.tackleTimer = 0;
      }
    }

    takeDamage(amount, sourceWeapon = 'gun') {
      if (this.isDead) return;
      const effDmg = sourceWeapon === 'knife' ? Math.max(amount, 80) : amount;
      this.health -= effDmg;
      Sound.playPunch();
      GameState.copsAttackedCount = (GameState.copsAttackedCount || 0) + 1;
      if (GameState.copsAttackedCount % 2 === 0 && global.setWantedLevel) {
        global.setWantedLevel(Math.min(5, GameState.wantedLevel + 1));
      }
      if (this.health <= 0) this.die();
    }

    die() {
      this.isDead = true;
      this.group.rotation.x = Math.PI / 2;
      this.group.position.y += 0.2;
      if (global.addCash) global.addCash(150);
      GameState.ammo.pistol += 18;
      if (global.player) global.player.updateWeaponBadge();
      if (global.onPersonKilled) global.onPersonKilled('cop');

      setTimeout(() => {
        this.scene.remove(this.group);
        const idx = Entities.cops.indexOf(this);
        if (idx !== -1) Entities.cops.splice(idx, 1);
      }, 4000);
    }
  }

  // --- PROJECTILES & EXPLOSIONS (BUG-FREE: ONLY ROCKETS/SHELLS/GRENADES EXPLODE!) ---
  class Projectile {
    constructor(scene, origin, dir, opts = {}) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.dir = dir.clone().normalize();
      this.isRocket = !!opts.isRocket;
      this.isTankShell = !!opts.isTankShell;
      this.isEnemy = !!opts.enemy;
      this.speed = this.isTankShell ? 95 : (this.isRocket ? 62 : (this.isEnemy ? 65 : 125));
      this.life = 3.2;
      this.damage = opts.damage || (this.isTankShell ? 260 : (this.isRocket ? 160 : 28));
      this.radius = this.isTankShell ? 0.8 : (this.isRocket ? 0.55 : 0.25);

      if (this.isTankShell || this.isRocket) {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6),
          new THREE.MeshStandardMaterial({ color: this.isTankShell ? 0xfacc15 : 0x3f6212, emissive: 0xff5500, emissiveIntensity: 0.7 })
        );
        body.rotation.x = Math.PI / 2;
        this.group.add(body);
      } else {
        const tracer = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.06, 0.9),
          new THREE.MeshBasicMaterial({ color: this.isEnemy ? 0xff3355 : 0xfef08a })
        );
        this.group.add(tracer);
      }

      this.group.position.copy(origin);
      this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.dir);
      scene.add(this.group);
      Entities.projectiles.push(this);
    }

    _impact(hitPoint, hitEntity = false) {
      if (this.isRocket || this.isTankShell) {
        createExplosion(this.scene, hitPoint, this.isTankShell ? 14 : 10, this.damage);
      } else {
        // Regular bullets make a crisp visual spark/smoke puff — NO giant fireball!
        spawnBulletImpact(this.scene, hitPoint, hitEntity ? 0xef4444 : 0xfde047);
      }
      this.destroy();
    }

    update(dt) {
      this.life -= dt;
      if (this.life <= 0) {
        this.destroy();
        return;
      }

      const prevPos = this.group.position.clone();
      const stepDist = this.speed * dt;
      // Substep fast projectiles so bullets never tunnel through targets at mobile framerates
      const steps = Math.max(1, Math.ceil(stepDist / 0.7));
      const invSteps = 1 / steps;

      for (let s = 1; s <= steps; s++) {
        const frac = s * invSteps;
        const px = prevPos.x + this.dir.x * stepDist * frac;
        const py = prevPos.y + this.dir.y * stepDist * frac;
        const pz = prevPos.z + this.dir.z * stepDist * frac;
        this.group.position.set(px, py, pz);

        // Ground terrain collision
        const groundY = WorldPhysics.getGroundHeight(px, pz);
        if (py <= groundY + 0.15) {
          this._impact(this.group.position.clone(), false);
          return;
        }

        // Building collision
        for (let i = 0; i < WorldPhysics.solidBoxes.length; i++) {
          const b = WorldPhysics.solidBoxes[i];
          if (py <= (b.maxY || 40) && px >= b.minX && px <= b.maxX && pz >= b.minZ && pz <= b.maxZ) {
            this._impact(this.group.position.clone(), false);
            return;
          }
        }

        // Enemy projectile hits player (NEVER hits chopper itself!)
        if (this.isEnemy) {
          if (global.player && !GameState.isDead && !GameState.isBusted) {
            const targetPos = (GameState.inVehicle && GameState.currentVehicle)
              ? GameState.currentVehicle.group.position
              : global.player.group.position;
            const d = Math.hypot(px - targetPos.x, pz - targetPos.z);
            if (d < 1.3 && Math.abs(py - (targetPos.y + 1.0)) < 1.6) {
              if (GameState.inVehicle && GameState.currentVehicle) {
                GameState.currentVehicle.takeDamage(this.damage * 0.6);
              } else if (global.damagePlayer) {
                global.damagePlayer(this.damage);
                Sound.playOof();
              }
              this._impact(this.group.position.clone(), true);
              return;
            }
          }
          continue;
        }

        // Player projectiles hit vehicles, NPCs, cops, enemies, chopper, Creeper
        for (let v of Entities.vehicles) {
          if (v.driver === global.player && this.life > 3.0) continue;
          const d = Math.hypot(px - v.group.position.x, pz - v.group.position.z);
          if (d < v.radius && Math.abs(py - (v.group.position.y + 1.0)) < 2.2) {
            v.takeDamage(this.damage);
            this._impact(this.group.position.clone(), false);
            return;
          }
        }

        for (let npc of Entities.npcs) {
          if (npc.isDead) continue;
          const d = Math.hypot(px - npc.group.position.x, pz - npc.group.position.z);
          if (d < 0.95 && py >= npc.group.position.y && py <= npc.group.position.y + 2.0) {
            npc.takeDamage(this.damage, 'gun');
            this._impact(this.group.position.clone(), true);
            return;
          }
        }

        for (let cop of Entities.cops) {
          if (cop.isDead || !cop.group.visible) continue;
          const d = Math.hypot(px - cop.group.position.x, pz - cop.group.position.z);
          if (d < 0.95 && py >= cop.group.position.y && py <= cop.group.position.y + 2.0) {
            cop.takeDamage(this.damage, 'gun');
            this._impact(this.group.position.clone(), true);
            return;
          }
        }

        if (Entities.chopper && Entities.chopper.group.visible && !Entities.chopper.isDead) {
          if (this.group.position.distanceTo(Entities.chopper.group.position) < 4.5) {
            Entities.chopper.takeDamage(this.damage);
            this._impact(this.group.position.clone(), false);
            return;
          }
        }

        if (global.ActiveCreeper && !global.ActiveCreeper.isDead) {
          const cp = global.ActiveCreeper.group.position;
          if (Math.hypot(px - cp.x, pz - cp.z) < 1.1 && py < cp.y + 2.2) {
            global.ActiveCreeper.takeDamage(this.damage);
            this._impact(this.group.position.clone(), true);
            return;
          }
        }
      }
    }

    destroy() {
      this.scene.remove(this.group);
      const idx = Entities.projectiles.indexOf(this);
      if (idx !== -1) Entities.projectiles.splice(idx, 1);
    }
  }

  function spawnBulletImpact(scene, pos, hexColor = 0xfde047) {
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 6, 6),
      new THREE.MeshBasicMaterial({ color: hexColor, transparent: true, opacity: 0.9 })
    );
    spark.position.copy(pos);
    scene.add(spark);
    Entities.explosions.push({ mesh: spark, maxRadius: 0.65, life: 0.14, totalLife: 0.14 });
  }

  class ActiveGrenade {
    constructor(scene, origin, dir) {
      this.scene = scene;
      this.group = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshStandardMaterial({ color: 0x365314 }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      ring.position.y = 0.18;
      this.group.add(mesh, ring);
      this.group.position.copy(origin);
      scene.add(this.group);

      this.velocity = dir.clone().multiplyScalar(22);
      this.velocity.y += 7.5;
      this.fuse = 1.9;
      Entities.grenades.push(this);
    }

    update(dt) {
      this.fuse -= dt;
      this.velocity.y -= 24 * dt;
      this.group.position.addScaledVector(this.velocity, dt);
      this.group.rotation.x += 12 * dt;

      const gy = WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z);
      if (this.group.position.y <= gy + 0.2) {
        this.group.position.y = gy + 0.2;
        this.velocity.y = -this.velocity.y * 0.38;
        this.velocity.x *= 0.65;
        this.velocity.z *= 0.65;
      }

      if (this.fuse <= 0) {
        createExplosion(this.scene, this.group.position.clone(), 12, 200);
        this.destroy();
      }
    }

    destroy() {
      this.scene.remove(this.group);
      const idx = Entities.grenades.indexOf(this);
      if (idx !== -1) Entities.grenades.splice(idx, 1);
    }
  }

  let _isExploding = false;
  function createExplosion(scene, pos, radius = 9, damage = 120) {
    if (_isExploding) return;
    _isExploding = true;
    try {
      Sound.playExplosion();
      const sphereMat = new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.92 });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), sphereMat);
      sphere.position.copy(pos);
      scene.add(sphere);
      Entities.explosions.push({ mesh: sphere, maxRadius: radius, life: 0.42, totalLife: 0.42 });

      // Push vehicles horizontally + realistic bounce (no permanent sky floating!)
      Entities.vehicles.forEach(v => {
        if (v.isDead || v.isExploding) return;
        const d = Math.hypot(pos.x - v.group.position.x, pos.z - v.group.position.z);
        if (d < radius + v.radius) {
          v.takeDamage(damage * Math.max(0.25, 1 - d / (radius + v.radius)));
          const push = new THREE.Vector3(v.group.position.x - pos.x, 0, v.group.position.z - pos.z);
          if (push.lengthSq() > 0.01) push.normalize();
          v.group.position.x += push.x * 4.5;
          v.group.position.z += push.z * 4.5;
          v.vy = 6.5;
          v.speed = -12;
        }
      });

      let hitCiv = false;
      Entities.npcs.forEach(npc => {
        if (npc.isDead) return;
        const d = Math.hypot(pos.x - npc.group.position.x, pos.z - npc.group.position.z);
        if (d < radius + 1.0) {
          npc.takeDamage(damage, 'explosion');
          if (!npc.isHostile) hitCiv = true;
        }
      });

      if (hitCiv && global.setWantedLevel) {
        global.setWantedLevel(Math.min(5, Math.max(GameState.wantedLevel + 1, 2)));
      }

      Entities.cops.forEach(cop => {
        if (cop.isDead || !cop.group.visible) return;
        if (Math.hypot(pos.x - cop.group.position.x, pos.z - cop.group.position.z) < radius + 1.0) {
          cop.takeDamage(damage, 'explosion');
        }
      });

      if (global.player && !GameState.inVehicle) {
        const pd = Math.hypot(pos.x - global.player.group.position.x, pos.z - global.player.group.position.z);
        if (pd < radius) {
          if (global.damagePlayer) global.damagePlayer(Math.round(damage * 0.4 * (1 - pd / radius)));
          Sound.playOof();
        }
      }
    } finally {
      _isExploding = false;
    }
  }

  // --- HIGH-SPEC SCULPTED VEHICLES (CARS, SUPERBIKES, POLICE, TANKS, AIRCRAFT) ---
  class RealVehicle {
    constructor(scene, opts) {
      this.scene = scene;
      this.type = opts.type || 'car';
      this.isPolice = this.type === 'cop';
      this.isBike = this.type === 'bike';
      this.isPlane = this.type === 'plane' || this.type === 'jet';
      this.isJet = this.type === 'jet';
      this.isTank = this.type === 'tank';
      this.isBoat = this.type === 'boat';
      this.isRogue = !!opts.isRogue;
      this.name = opts.name || 'Sport Coupe';
      this.group = new THREE.Group();

      this.speed = 0;
      this.vy = 0;
      this.maxSpeed = this.isJet ? 68 : (this.isPlane ? 48 : (this.isBike ? 40 : (this.isTank ? 24 : 38)));
      this.acceleration = this.isJet ? 30 : (this.isBike ? 26 : (this.isPlane ? 20 : (this.isTank ? 12 : 20)));
      this.friction = this.isTank ? 7.0 : (this.isJet ? 2.5 : 8.5);
      this.turnSpeed = this.isBike ? 2.8 : (this.isPlane ? 1.8 : 2.3);
      this.radius = this.isPlane ? 4.4 : (this.isBike ? 1.2 : (this.isTank ? 2.9 : 2.4));
      this.health = this.isTank ? 850 : 240;
      this.maxHealth = this.health;
      this.driver = null;
      this.isDead = false;
      this.isExploding = false;

      this.altitude = 0;
      this.pitch = 0;
      this.roll = 0;
      this.isFlying = false;
      this.cannonCooldown = 0;
      this.wheels = [];
      this.headlights = [];

      this._buildModel(opts.color || (this.isTank ? 0x3f4f2d : 0xf43f5e));
      const gy = WorldPhysics.getGroundHeight(opts.x, opts.z);
      this.spawnPos = { x: opts.x, y: Math.max(0, gy), z: opts.z };
      this.group.position.set(opts.x, Math.max(0, gy), opts.z);
      if (opts.rotY) this.group.rotation.y = opts.rotY;
      scene.add(this.group);
      Entities.vehicles.push(this);
    }

    _buildModel(hexColor) {
      if (this.isJet) this._buildJet();
      else if (this.isPlane) this._buildPlane();
      else if (this.isBike) this._buildBike(hexColor);
      else if (this.isTank) this._buildTank();
      else this._buildCar(hexColor);
    }

    _makeWheel(r = 0.42, w = 0.28) {
      const wg = new THREE.Group();
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.2 });
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(tire, rim);
      return wg;
    }

    _buildCar(hexColor) {
      const paintMat = new THREE.MeshPhysicalMaterial({
        color: this.isPolice ? 0x0f172a : hexColor,
        roughness: 0.22, metalness: 0.45, clearcoat: 0.85, clearcoatRoughness: 0.15
      });
      const whiteDoorMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.25, clearcoat: 0.7 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.78 });
      const bumperMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });

      // Lower chassis
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.58, 4.75), paintMat);
      chassis.position.y = 0.66;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      this.group.add(chassis);

      if (this.isPolice) {
        const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.55, 2.0), whiteDoorMat);
        doorStripe.position.set(0, 0.66, 0.1);
        this.group.add(doorStripe);
      }

      // Sloped Hood & Rear Deck
      const hood = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.16, 1.5), paintMat);
      hood.position.set(0, 0.96, 1.45);
      hood.rotation.x = 0.06;
      this.group.add(hood);

      // Cabin & Angled Windshields
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.64, 2.15), this.isPolice ? whiteDoorMat : paintMat);
      cabin.position.set(0, 1.22, -0.15);
      cabin.castShadow = true;
      this.group.add(cabin);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.48, 0.08), glassMat);
      windshield.position.set(0, 1.16, 0.92);
      windshield.rotation.x = -0.58;
      this.group.add(windshield);

      const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.46, 0.08), glassMat);
      rearGlass.position.set(0, 1.16, -1.22);
      rearGlass.rotation.x = 0.55;
      this.group.add(rearGlass);

      // Side Mirrors + Bumpers + Spoiler
      const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.24, 0.25), bumperMat);
      fBumper.position.set(0, 0.42, 2.38);
      const rBumper = fBumper.clone();
      rBumper.position.z = -2.38;
      this.group.add(fBumper, rBumper);

      if (!this.isPolice) {
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.34), paintMat);
        spoiler.position.set(0, 1.14, -2.18);
        this.group.add(spoiler);
      }

      // Headlights & Taillights
      const hlMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.9 });
      const tlMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 });
      [-0.78, 0.78].forEach(hx => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), hlMat);
        hl.position.set(hx, 0.72, 2.39);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.08), tlMat);
        tl.position.set(hx, 0.74, -2.39);
        this.group.add(hl, tl);
        this.headlights.push(hlMat);
      });

      // Police Lightbar
      if (this.isPolice) {
        this.redL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: 0xff0044 }));
        this.redL.position.set(-0.35, 1.54, -0.1);
        this.blueL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: 0x00d9ff }));
        this.blueL.position.set(0.35, 1.54, -0.1);
        this.group.add(this.redL, this.blueL);
      }

      // 4 Detailed Wheels
      [[-1.06, 0.42, 1.5], [1.06, 0.42, 1.5], [-1.06, 0.42, -1.5], [1.06, 0.42, -1.5]].forEach(([wx, wy, wz]) => {
        const w = this._makeWheel(0.42, 0.26);
        w.position.set(wx, wy, wz);
        this.group.add(w);
        this.wheels.push(w);
      });
    }

    _buildBike(hexColor) {
      const paint = new THREE.MeshPhysicalMaterial({ color: hexColor, roughness: 0.25, clearcoat: 0.8 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.7 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 1.85), paint);
      body.position.set(0, 0.78, 0);
      body.castShadow = true;
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), dark);
      fork.position.set(0, 0.85, 0.72);
      fork.rotation.x = -0.35;
      const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), dark);
      bars.rotation.z = Math.PI / 2;
      bars.position.set(0, 1.18, 0.56);
      this.group.add(body, fork, bars);

      [[0, 0.4, 0.92], [0, 0.4, -0.92]].forEach(([wx, wy, wz]) => {
        const w = this._makeWheel(0.4, 0.22);
        w.position.set(wx, wy, wz);
        this.group.add(w);
        this.wheels.push(w);
      });
    }

    _buildTank() {
      const olive = new THREE.MeshStandardMaterial({ color: 0x3d4f2d, roughness: 0.75, metalness: 0.2 });
      const tread = new THREE.MeshStandardMaterial({ color: 0x181a1b, roughness: 0.9 });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 6.2), olive);
      hull.position.y = 1.0;
      hull.castShadow = true;
      this.group.add(hull);
      [-2.1, 2.1].forEach(tx => {
        const tr = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 6.5), tread);
        tr.position.set(tx, 0.55, 0);
        this.group.add(tr);
      });
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.6, 0.9, 8), olive);
      turret.position.set(0, 2.0, -0.2);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 10), olive);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 2.0, 2.6);
      this.group.add(turret, barrel);
    }

    _buildPlane() {
      const yellow = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.3, clearcoat: 0.6 });
      const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.45, 7.2, 12), yellow);
      fuselage.rotation.x = Math.PI / 2;
      fuselage.position.y = 1.3;
      fuselage.castShadow = true;
      const wings = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.18, 2.1), yellow);
      wings.position.set(0, 1.65, 0.4);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 1.6), new THREE.MeshStandardMaterial({ color: 0xe11d48 }));
      fin.position.set(0, 2.2, -3.1);
      this.propeller = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.08), new THREE.MeshStandardMaterial({ color: 0x334155 }));
      this.propeller.position.set(0, 1.3, 3.7);
      this.group.add(fuselage, wings, fin, this.propeller);
      [[-1.3, 0.38, 0.8], [1.3, 0.38, 0.8], [0, 0.38, -2.6]].forEach(([wx, wy, wz]) => {
        const w = this._makeWheel(0.38, 0.22);
        w.position.set(wx, wy, wz);
        this.group.add(w);
        this.wheels.push(w);
      });
    }

    _buildJet() {
      const slate = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.6 });
      const glass = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, roughness: 0.1 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 9.6, 12), slate);
      body.rotation.x = Math.PI / 2;
      body.position.y = 1.3;
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), glass);
      canopy.scale.set(0.85, 0.7, 2.2);
      canopy.position.set(0, 1.85, 1.4);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.16, 3.4), slate);
      wings.position.set(0, 1.25, -0.6);
      const finL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.0, 1.9), slate);
      finL.position.set(-0.9, 2.2, -3.8);
      finL.rotation.z = -0.18;
      const finR = finL.clone();
      finR.position.x = 0.9;
      finR.rotation.z = 0.18;
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.8, 10), new THREE.MeshBasicMaterial({ color: 0xff007f }));
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 1.3, -5.0);
      this.group.add(body, canopy, wings, finL, finR, nozzle);
    }

    fireTankCannon() {
      if (!this.isTank || this.cannonCooldown > 0) return;
      this.cannonCooldown = 1.0;
      Sound.playExplosion();
      const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);
      const pos = this.group.position.clone().add(new THREE.Vector3(0, 2.0, 0)).addScaledVector(fwd, 5.2);
      new Projectile(this.scene, pos, fwd, { isTankShell: true });
      this.speed -= 8;
    }

    fireJetWeapons() {
      if (!this.isJet && !this.isPlane) return;
      Sound.playExplosion();
      const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);
      const p1 = this.group.position.clone().add(new THREE.Vector3(0, 1.0, 0)).addScaledVector(fwd, 4.8);
      new Projectile(this.scene, p1, fwd, { isRocket: true });
    }

    takeDamage(amt) {
      if (this.isDead || this.isExploding) return;
      this.health -= amt;
      if (this.health <= 0) {
        this.isDead = true;
        this.isExploding = true;
        this.health = 0;
        this.speed = 0;
        createExplosion(this.scene, this.group.position.clone(), 11, 90);
        if (this.driver === global.player) {
          if (global.damagePlayer) global.damagePlayer(55);
          if (global.toggleVehicle) global.toggleVehicle();
        }
        ToastManager.show(`💥 ${this.name} Destroyed!`);
        if (global.onVehicleDestroyed) global.onVehicleDestroyed(this);

        setTimeout(() => {
          this.health = this.maxHealth;
          this.isDead = false;
          this.isExploding = false;
          this.speed = 0;
          this.vy = 0;
          this.group.position.set(this.spawnPos.x, this.spawnPos.y, this.spawnPos.z);
          this.group.rotation.set(0, 0, 0);
        }, 7000);
      }
    }

    update(dt, input) {
      if (this.cannonCooldown > 0) this.cannonCooldown -= dt;

      if (this.isPolice && (this.driver || GameState.wantedLevel > 0)) {
        const flash = Math.sin(performance.now() * 0.015) > 0;
        if (this.redL) this.redL.visible = flash;
        if (this.blueL) this.blueL.visible = !flash;
      }

      if (!this.driver || GameState.isPaused || GameState.inMenu) {
        // Friction + Gravity settling for empty vehicles
        if (this.speed > 0) this.speed = Math.max(0, this.speed - this.friction * dt);
        if (this.speed < 0) this.speed = Math.min(0, this.speed + this.friction * dt);
        if (!this.isPlane) {
          const gy = WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z);
          if (this.group.position.y > gy + 0.05 || this.vy > 0) {
            this.vy -= 24 * dt;
            this.group.position.y += this.vy * dt;
            if (this.group.position.y <= gy) {
              this.group.position.y = gy;
              this.vy = 0;
            }
          } else {
            this.group.position.y = Math.max(0, gy);
          }
        }
        return;
      }

      if (this.isPlane) {
        this._updateAirplane(dt, input);
        return;
      }

      // Ground Acceleration / Braking
      if (input.forward) {
        this.speed += this.acceleration * dt;
      } else if (input.backward) {
        if (this.speed > 2) this.speed -= this.acceleration * 1.9 * dt;
        else this.speed -= this.acceleration * 0.75 * dt;
      } else {
        if (this.speed > 0) this.speed = Math.max(0, this.speed - this.friction * dt);
        if (this.speed < 0) this.speed = Math.min(0, this.speed + this.friction * dt);
      }
      if (input.handbrake) {
        this.speed *= Math.pow(0.25, dt);
      }
      this.speed = THREE.MathUtils.clamp(this.speed, -this.maxSpeed * 0.4, this.maxSpeed);

      if (Math.abs(this.speed) > 0.35) {
        const dir = this.speed >= 0 ? 1 : -1;
        if (global.joyTouchId !== null && Math.abs(global.joyVector.x) > 0.12) {
          this.group.rotation.y -= global.joyVector.x * this.turnSpeed * dt * dir;
        } else {
          if (input.left) this.group.rotation.y += this.turnSpeed * dt * dir;
          if (input.right) this.group.rotation.y -= this.turnSpeed * dt * dir;
        }
      }

      const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);
      const nextX = this.group.position.x + fwd.x * this.speed * dt;
      const nextZ = this.group.position.z + fwd.z * this.speed * dt;

      // Solid Wall Collision with bounce recoil
      const res = WorldPhysics.moveWithSlide(this.group.position.x, this.group.position.z, nextX, nextZ, this.radius, this.group.position.y);
      if (res.hit) {
        const crashSpd = Math.abs(this.speed);
        this.speed = -this.speed * 0.35;
        if (crashSpd > 8) Sound.playCrash();
        if (this.driver === global.player && crashSpd > 16 && global.onVehicleSevereCrash) {
          global.onVehicleSevereCrash(this);
        }
      }
      this.group.position.x = res.x;
      this.group.position.z = res.z;

      // Terrain Gravity & Ramp Jump Launch
      const groundY = WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z);
      const prevY = this.group.position.y;
      if (prevY <= groundY + 0.15 && groundY > prevY + 0.05 && Math.abs(this.speed) > 12) {
        // Ascending ramp slope -> preserve upward launch velocity!
        this.vy = Math.max(this.vy, Math.min(16, (groundY - prevY) / Math.max(0.016, dt)));
      }
      this.vy -= 24 * dt;
      this.group.position.y += this.vy * dt;
      if (this.group.position.y <= groundY) {
        this.group.position.y = groundY;
        this.vy = 0;
      }

      // Deep Water Vehicle Flooding -> Ejects driver cleanly into Real Swimming!
      if (!this.isBoat && groundY < -1.25 && this.group.position.y < -0.85) {
        this.speed *= 0.75;
        if (this.driver === global.player) {
          Sound.playSplash(0.22);
          ToastManager.show('🌊 ENGINE FLOODED! Swimming out of vehicle!');
          if (global.toggleVehicle) global.toggleVehicle();
        }
        if (!this._waterResetPending) {
          this._waterResetPending = true;
          setTimeout(() => {
            this._waterResetPending = false;
            if (!this.driver) {
              this.group.position.set(this.spawnPos.x, this.spawnPos.y, this.spawnPos.z);
              this.group.rotation.set(0, 0, 0);
              this.speed = 0;
            }
          }, 5000);
        }
        return;
      }

      // Spin wheels
      this.wheels.forEach(w => w.rotation.x += (this.speed / 0.42) * dt);

      // Sync driver comfortably inside seat (zero head clipping!)
      this.driver.group.position.copy(this.group.position);
      this.driver.group.position.y += this.isBike ? 0.32 : 0.12;
      this.driver.group.rotation.y = this.group.rotation.y;

      // Vehicle-to-Vehicle collisions
      for (let other of Entities.vehicles) {
        if (other === this || other.isDead) continue;
        const d = Math.hypot(this.group.position.x - other.group.position.x, this.group.position.z - other.group.position.z);
        const minDist = this.radius + other.radius;
        if (d < minDist && Math.abs(this.group.position.y - other.group.position.y) < 3) {
          const impact = Math.abs(this.speed);
          if (impact > 6) Sound.playCrash();
          if ((this.isTank || this.isPolice) && impact > 10) {
            other.takeDamage(this.isTank ? 150 : Math.round(impact * 4.5));
          }
          const pushDir = new THREE.Vector3(this.group.position.x - other.group.position.x, 0, this.group.position.z - other.group.position.z);
          if (pushDir.lengthSq() > 0.001) pushDir.normalize();
          else pushDir.set(1, 0, 0);
          const overlap = minDist - d;
          this.group.position.x += pushDir.x * overlap * 0.5;
          this.group.position.z += pushDir.z * overlap * 0.5;
          other.group.position.x -= pushDir.x * overlap * 0.5;
          other.group.position.z -= pushDir.z * overlap * 0.5;
          this.speed *= 0.45;
        }
      }

      // Ramming NPCs / Cops
      if (Math.abs(this.speed) > 7) {
        Entities.npcs.forEach(npc => {
          if (!npc.isDead && Math.hypot(this.group.position.x - npc.group.position.x, this.group.position.z - npc.group.position.z) < this.radius + 0.9) {
            npc.takeDamage(45, 'vehicle');
            Sound.playCrash();
          }
        });
      }
    }

    _updateAirplane(dt, input) {
      if (this.propeller) this.propeller.rotation.z += 28 * dt;
      if (input.forward) this.speed += this.acceleration * dt;
      else if (input.backward) this.speed -= this.acceleration * 0.55 * dt;
      else this.speed = Math.max(12, this.speed - 2 * dt);
      this.speed = THREE.MathUtils.clamp(this.speed, 0, this.maxSpeed);

      const groundY = Math.max(0, WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z));
      if (this.speed > 14) {
        if (input.jump) {
          this.altitude = Math.min(260, this.altitude + 20 * dt);
          this.pitch = THREE.MathUtils.lerp(this.pitch, -0.26, 0.08);
        } else if (!input.jump && (input.backward || input.handbrake)) {
          this.altitude = Math.max(groundY, this.altitude - 18 * dt);
          this.pitch = THREE.MathUtils.lerp(this.pitch, 0.25, 0.08);
        } else {
          this.pitch = THREE.MathUtils.lerp(this.pitch, 0, 0.06);
        }
        this.isFlying = this.altitude > groundY + 2.0;
      } else {
        this.altitude = Math.max(groundY, this.altitude - 14 * dt);
        this.isFlying = false;
      }

      const hasJoy = global.joyTouchId !== null;
      if (input.left || (hasJoy && global.joyVector.x < -0.2)) {
        this.group.rotation.y += this.turnSpeed * dt;
        this.roll = THREE.MathUtils.lerp(this.roll, -0.4, 0.1);
      } else if (input.right || (hasJoy && global.joyVector.x > 0.2)) {
        this.group.rotation.y -= this.turnSpeed * dt;
        this.roll = THREE.MathUtils.lerp(this.roll, 0.4, 0.1);
      } else {
        this.roll = THREE.MathUtils.lerp(this.roll, 0, 0.1);
      }

      const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);
      this.group.position.x += fwd.x * this.speed * dt;
      this.group.position.z += fwd.z * this.speed * dt;
      this.group.position.y = Math.max(groundY, this.altitude);
      this.group.rotation.z = this.roll;
      this.group.rotation.x = this.pitch;

      if (this.altitude < groundY + 4) {
        const res = WorldPhysics.moveWithSlide(this.group.position.x, this.group.position.z, this.group.position.x, this.group.position.z, this.radius, this.group.position.y);
        if (res.hit) {
          this.speed = -8;
          Sound.playCrash();
          if (this.driver === global.player && global.onVehicleSevereCrash) global.onVehicleSevereCrash(this);
        }
      }

      this.driver.group.position.copy(this.group.position);
      this.driver.group.position.y += 0.35;
      this.driver.group.rotation.y = this.group.rotation.y;
    }
  }

  // --- POLICE SQUAD AI (With Wall Sliding & No Cop Leak!) ---
  class PoliceCarAI {
    constructor(scene, x, z) {
      this.scene = scene;
      this.vehicle = new RealVehicle(scene, { x, z, type: 'cop', name: 'VCPD Interceptor' });
      this.copOnFoot = null;
      this.disabled = false;
      Entities.policeCars.push(this);
    }

    update(dt, playerPos) {
      if (this.disabled || this.vehicle.driver === global.player || this.vehicle.isDead) return;
      if (GameState.wantedLevel <= 0 || GameState.act === 'minecraft') {
        if (this.vehicle.redL) this.vehicle.redL.visible = false;
        if (this.vehicle.blueL) this.vehicle.blueL.visible = false;
        return;
      }

      const carPos = this.vehicle.group.position;
      const dx = playerPos.x - carPos.x;
      const dz = playerPos.z - carPos.z;
      const dist = Math.hypot(dx, dz);
      const targetAngle = Math.atan2(dx, dz);

      if (!GameState.inVehicle && dist <= 22) {
        this.vehicle.speed = Math.max(0, this.vehicle.speed - 24 * dt);
        if (!this.copOnFoot || this.copOnFoot.isDead) {
          if (Entities.cops.length < 10) {
            this.copOnFoot = new PoliceOfficer(this.scene, carPos.x + 2.2, carPos.z);
            Sound.playWhistle(0.04);
          }
        }
        return;
      }

      let diff = targetAngle - this.vehicle.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.vehicle.group.rotation.y += THREE.MathUtils.clamp(diff, -2.0 * dt, 2.0 * dt);

      const spd = Math.min(24, 11 + GameState.wantedLevel * 2.5);
      const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.vehicle.group.rotation.y);
      const res = WorldPhysics.moveWithSlide(carPos.x, carPos.z, carPos.x + fwd.x * spd * dt, carPos.z + fwd.z * spd * dt, this.vehicle.radius, carPos.y);
      carPos.x = res.x;
      carPos.z = res.z;
      carPos.y = Math.max(0, WorldPhysics.getGroundHeight(carPos.x, carPos.z));
      this.vehicle.speed = spd;

      if (res.hit) {
        // Steer cleanly around building corner
        this.vehicle.group.rotation.y += 1.2 * dt;
      }

      if (dist < 4.5 && Math.abs(playerPos.y - carPos.y) < 3.0) {
        if (global.damagePlayer) global.damagePlayer(14);
        Sound.playCrash();
        carPos.x -= fwd.x * 3.0;
        carPos.z -= fwd.z * 3.0;
      }
    }
  }

  // --- POLICE MAVERICK HELICOPTER (Fixed: Spotlight added to scene, never shoots itself!) ---
  class PoliceHelicopter {
    constructor(scene) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.health = 240;
      this.maxHealth = 240;
      this.isDead = false;
      this.shootTimer = 2.0;
      this.chopTimer = 0;

      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.4 });
      const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, roughness: 0.1 });
      const rotorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.0, 6.2), bodyMat);
      body.position.y = 1.0;
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), glassMat);
      canopy.scale.set(0.95, 0.85, 1.35);
      canopy.position.set(0, 1.25, 2.2);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 5.4), bodyMat);
      boom.position.set(0, 1.3, -4.8);
      this.rotorGroup = new THREE.Group();
      this.rotorGroup.position.set(0, 2.4, 0);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.1, 0.65), rotorMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 13.5), rotorMat);
      this.rotorGroup.add(b1, b2);
      this.tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.28), rotorMat);
      this.tailRotor.position.set(0.35, 1.5, -7.4);

      this.group.add(body, canopy, boom, this.rotorGroup, this.tailRotor);

      this.spotlight = new THREE.SpotLight(0x7dd3fc, 2.5, 130, Math.PI / 5, 0.45);
      this.spotlight.position.set(0, -0.2, 2.2);
      this.group.add(this.spotlight);
      // CRITICAL FIX: Add spotlight.target to SCENE in world space, NOT inside this.group!
      scene.add(this.spotlight.target);

      this.group.position.set(0, 42, 0);
      this.group.visible = false;
      scene.add(this.group);
    }

    update(dt, playerPos) {
      if (GameState.wantedLevel < 4 || this.isDead || GameState.act === 'minecraft' || GameState.isParachuting) {
        this.group.visible = false;
        return;
      }
      this.group.visible = true;
      this.rotorGroup.rotation.y += 28 * dt;
      this.tailRotor.rotation.x += 34 * dt;

      this.chopTimer -= dt;
      if (this.chopTimer <= 0) {
        Sound.playHelicopter();
        this.chopTimer = 0.2;
      }

      const groundY = Math.max(0, WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z));
      const targetY = Math.max(groundY + 32, playerPos.y + 30);
      this.group.position.y += (targetY - this.group.position.y) * dt * 1.6;

      const dx = playerPos.x - this.group.position.x;
      const dz = playerPos.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);
      const targetAngle = Math.atan2(dx, dz);
      let diff = targetAngle - this.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.group.rotation.y += THREE.MathUtils.clamp(diff, -1.8 * dt, 1.8 * dt);

      if (dist > 26) {
        const fwd = new THREE.Vector3(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
        this.group.position.addScaledVector(fwd, 22 * dt);
      }

      this.spotlight.target.position.copy(playerPos);

      this.shootTimer -= dt;
      if (this.shootTimer <= 0 && dist < 85 && !GameState.isDead) {
        this.shootTimer = 2.0;
        Sound.playGunshot('rifle');
        const shotOrigin = this.group.position.clone().add(new THREE.Vector3(0, -1.8, 0));
        const aimDir = playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(shotOrigin).normalize();
        // enemy: true ensures helicopter NEVER destroys itself!
        new Projectile(this.scene, shotOrigin, aimDir, { enemy: true, damage: 10 });
      }
    }

    takeDamage(amount) {
      if (this.isDead || !this.group.visible) return;
      this.health -= amount;
      if (this.health <= 0) this.die();
    }

    die() {
      this.isDead = true;
      createExplosion(this.scene, this.group.position.clone(), 14, 150);
      ToastManager.show('🚁 POLICE CHOPPER SHOT DOWN! +$1,200 BOUNTY');
      if (global.addCash) global.addCash(1200);
      if (global.setWantedLevel) global.setWantedLevel(Math.max(2, GameState.wantedLevel - 2));

      const crashTimer = setInterval(() => {
        this.group.position.y -= 1.2;
        this.group.rotation.y += 0.3;
        this.group.rotation.z += 0.15;
        const gy = Math.max(0, WorldPhysics.getGroundHeight(this.group.position.x, this.group.position.z));
        if (this.group.position.y <= gy + 1.5) {
          clearInterval(crashTimer);
          createExplosion(this.scene, this.group.position.clone(), 16, 150);
          this.group.visible = false;
          setTimeout(() => {
            this.isDead = false;
            this.health = this.maxHealth;
            this.group.rotation.set(0, 0, 0);
            const p = global.player ? global.player.group.position : new THREE.Vector3(0, 0, 0);
            this.group.position.set(p.x + 90, p.y + 40, p.z + 90);
          }, 28000);
        }
      }, 30);
    }
  }

  global.Entities = Entities;
  global.HumanCharacter = HumanCharacter;
  global.HumanNPC = HumanNPC;
  global.PoliceOfficer = PoliceOfficer;
  global.RealVehicle = RealVehicle;
  global.PoliceCarAI = PoliceCarAI;
  global.PoliceHelicopter = PoliceHelicopter;
  global.Projectile = Projectile;
  global.ActiveGrenade = ActiveGrenade;
  global.createExplosion = createExplosion;
})(window);
