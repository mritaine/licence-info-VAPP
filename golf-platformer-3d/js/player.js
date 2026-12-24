// Contrôleur de la balle de golf : physique, 5 terrains, 5 clubs + combos & effets visuels
(function () {
  window.GolfGame = window.GolfGame || {};

  class GolfBallPlayer {
    constructor(scene, world, particles, clubViz, orbitCam, skinManager, gliderManager, trailManager, eyeManager) {
      this.scene = scene;
      this.world = world;
      this.particles = particles;
      this.clubViz = clubViz;
      this.orbitCam = orbitCam;
      this.skinManager = skinManager;
      this.gliderManager = gliderManager;
      this.trailManager = trailManager;
      this.eyeManager = eyeManager;

      this.pos = new THREE.Vector3(0, 1.0, 0);
      this.vel = new THREE.Vector3(0, 0, 0);
      this.facingDir = new THREE.Vector3(0, 0, -1);

      this.grounded = false;
      this.currentTerrain = 'fairway';
      this.lastGroundTerrain = 'fairway';
      this.groundNormal = new THREE.Vector3(0, 1, 0);

      // Timers plateforme
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.airJumpsLeft = 1;
      this.superBounceTimer = 0;

      // Sélection, Cooldowns & Règle "1 seul club par saut"
      this.selectedClub = 'hydro';
      this.cooldowns = { hydro: 0, sand: 0, lob: 0, driver: 0, rodeo: 0 };
      this.clubChargeAvailable = true;
      this.lastUsedClubThisAir = null;
      this.clubRechargeDelay = 0;
      this.lockCalloutCooldown = 0;

      // Bonus Planeur (limité à 3s max, rechargé au sol)
      this.gliderFuel = window.GolfGame.CONFIG.glider.maxDuration;
      this.isGliding = false;
      this.glideSpaceArmed = false;

      // États spéciaux des clubs
      this.hydroTimer = 0;
      this.hydroSkipsLeft = 0;
      this.waterSkipStreak = 0;
      this.driverAirHoldTimer = 0;
      this.driverTrailTimer = 0;
      this.homingTarget = null;

      // Machine d'état Rodéo : 'none' | 'stall' | 'fall'
      this.rodeoState = 'none';
      this.rodeoStallTimer = 0;

      // État chute dans l'eau
      this.waterSinkTimer = 0;

      // Animation squash & stretch + trail
      this.squash = new THREE.Vector3(1, 1, 1);
      this.trailTick = 0;
      this.statusLabel = 'Sol';
      this.currentHelpZone = null;
      this.nearShopNpc = false;
      this.teeStreak = 0;
      this.teeStreakTimer = 0;

      this._buildMeshes();
    }

    _buildMeshes() {
      const r = window.GolfGame.CONFIG.physics.ballRadius;

      this.ballGroup = new THREE.Group();
      this.scene.add(this.ballGroup);

      // Balle de golf (matériau piloté par le SkinManager)
      const geo = new THREE.SphereGeometry(r, 28, 20);
      const mat = this.skinManager
        ? this.skinManager.getEquippedMaterial()
        : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.06 });
      this.ballMesh = new THREE.Mesh(geo, mat);
      this.ballMesh.castShadow = true;
      this.ballMesh.receiveShadow = true;
      this.ballGroup.add(this.ballMesh);

      // Lumière d'éclat subtile qui accompagne le skin Obsidienne / Égaliseur
      this.skinLight = new THREE.PointLight(0xb366ff, 0, 5.5);
      this.skinLight.position.set(0, 0.35, 0);
      this.ballGroup.add(this.skinLight);

      // Yeux 3D expressifs montés sur le devant de la balle
      if (this.eyeManager) {
        this.ballGroup.add(this.eyeManager.root);
      }

      this.applyEquippedSkin(false);

      // Aura Hydro (anneau cyan visible quand le mode ricochet est armé)
      const auraGeo = new THREE.TorusGeometry(r * 1.48, 0.055, 10, 28);
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x00d4ff,
        transparent: true,
        opacity: 0.85
      });
      this.hydroAura = new THREE.Mesh(auraGeo, auraMat);
      this.hydroAura.rotation.x = Math.PI / 2;
      this.hydroAura.visible = false;
      this.ballGroup.add(this.hydroAura);

      // Ombre / repère au sol (indispensable en plateformer 3D !)
      const shadowGroup = new THREE.Group();
      const discGeo = new THREE.CircleGeometry(r * 1.05, 22);
      discGeo.rotateX(-Math.PI / 2);
      const discMat = new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.36,
        depthWrite: false
      });
      this.shadowDisc = new THREE.Mesh(discGeo, discMat);
      shadowGroup.add(this.shadowDisc);

      const ringGeo = new THREE.RingGeometry(r * 0.95, r * 1.12, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.45,
        depthWrite: false
      });
      this.shadowRing = new THREE.Mesh(ringGeo, ringMat);
      this.shadowRing.position.y = 0.01;
      shadowGroup.add(this.shadowRing);

      this.shadowGroup = shadowGroup;
      this.scene.add(shadowGroup);
    }

    applyEquippedSkin(withEffect = true) {
      if (!this.skinManager || !this.ballMesh) return;
      const id = this.skinManager.equippedId;
      const meta = this.skinManager.getSkinMeta(id);
      this.ballMesh.material = this.skinManager.getEquippedMaterial();

      if (this.skinLight) {
        if (id === 'obsidian') {
          this.skinLight.color.setHex(0xc77dff);
          this.skinLight.intensity = 1.1;
        } else if (id === 'equalizer') {
          this.skinLight.color.setHex(0x00f5d4);
          this.skinLight.intensity = 0.85;
        } else {
          this.skinLight.intensity = 0;
        }
      }

      if (withEffect) {
        const hex = new THREE.Color(meta.accent).getHex();
        this.squash.set(1.25, 0.78, 1.25);
        this.particles.spawnRing(this.pos, { color: hex, startScale: 0.35, endScale: 2.6, life: 0.4 });
        this.particles.spawnBurst(this.pos, {
          count: 18,
          color: [hex, 0xffffff],
          speedMin: 2.5,
          speedMax: 7.5,
          upBias: 5.0,
          size: 0.16,
          life: 0.55
        });
        window.GolfGame.sound.playChime();
      }
    }

    respawn(toOrigin = false) {
      const cfg = window.GolfGame.CONFIG;
      let cp = null;
      if (toOrigin && this.world.checkpoints.length > 0) {
        cp = this.world.checkpoints[0];
        this.world.setActiveCheckpoint(cp);
      } else {
        cp = this.world.getActiveCheckpoint();
      }

      if (cp) {
        this.pos.set(cp.x, cp.y + 0.85, cp.z);
      } else {
        this.pos.set(0, 1.0, 0);
      }

      this.vel.set(0, 0, 0);
      this.rodeoState = 'none';
      this.hydroTimer = 0;
      this.hydroSkipsLeft = 0;
      this.waterSkipStreak = 0;
      this.waterSinkTimer = 0;
      this.driverAirHoldTimer = 0;
      this.driverTrailTimer = 0;
      this.homingTarget = null;
      this.isGliding = false;
      this.glideSpaceArmed = false;
      this.gliderFuel = cfg.glider.maxDuration;
      this.clubChargeAvailable = true;
      this.lastUsedClubThisAir = null;
      this.clubRechargeDelay = 0;
      this.airJumpsLeft = cfg.clubs.lob.maxAirCharges;
      this.squash.set(1.2, 0.8, 1.2);
      if (this.trailManager) this.trailManager.clear();
      this.particles.spawnRing(this.pos, { color: 0x2ee68a, startScale: 0.3, endScale: 2.2, life: 0.35 });
    }

    selectClub(id) {
      if (window.GolfGame.CONFIG.clubs[id]) {
        this.selectedClub = id;
      }
    }

    // Appelé quand le joueur appuie sur Espace
    onJumpPress() {
      if (this.waterSinkTimer > 0) return;

      const cfg = window.GolfGame.CONFIG;

      // Si Rodéo en cours, on peut annuler en Double Saut si encore dispo ? Non, gardons l'impact Rodéo engageant !
      if (this.rodeoState !== 'none') return;

      // Super Rebond Rodéo juste après un écrasement au sol !
      if (this.superBounceTimer > 0 && (this.grounded || this.coyoteTimer > 0)) {
        this.superBounceTimer = 0;
        const tCfg = cfg.terrains[this.lastGroundTerrain] || cfg.terrains.fairway;
        const vy = cfg.physics.jumpVelocity * cfg.clubs.rodeo.superBounceMult * Math.max(0.85, tCfg.jumpMult);
        this.vel.y = vy;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.squash.set(0.68, 1.48, 0.68);
        this.clubViz.trigger('lob', this.pos, this.facingDir);
        window.GolfGame.sound.playSuperBounce();
        this.particles.spawnRing(this.pos, { color: 0x9b5de5, startScale: 0.4, endScale: 3.0, life: 0.38 });
        this._callout('SUPER REBOND RODÉO !', '#c77dff');
        return;
      }

      // Saut au sol (ou coyote time)
      if (this.grounded || this.coyoteTimer > 0) {
        this._performGroundJump();
        return;
      }

      // Sinon en l'air : Double Saut via le Wedge Aérien (uniquement si aucun autre club n'a déjà été utilisé !)
      const canUseLob = (!cfg.physics.singleClubPerAir || this.clubChargeAvailable) &&
        this.airJumpsLeft > 0 &&
        this.cooldowns.lob <= 0;

      if (canUseLob) {
        this.triggerClub('lob');
      } else {
        // Si un club a déjà été utilisé en l'air, maintenir Espace déploie directement le Planeur !
        if (this.gliderFuel > 0) {
          this.glideSpaceArmed = true;
        }
        // Buffer le saut pour le moment de l'atterrissage (ou du ricochet sur l'eau)
        this.jumpBufferTimer = cfg.physics.jumpBuffer;
      }
    }

    onJumpRelease() {
      this.glideSpaceArmed = false;
      if (this.vel.y > 0 && this.rodeoState === 'none') {
        this.vel.y *= window.GolfGame.CONFIG.physics.jumpCutMultiplier;
      }
    }

    _performGroundJump() {
      const cfg = window.GolfGame.CONFIG;
      const tCfg = cfg.terrains[this.lastGroundTerrain] || cfg.terrains.fairway;
      this.vel.y = cfg.physics.jumpVelocity * tCfg.jumpMult;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squash.set(0.78, 1.32, 0.78);
      this.clubViz.trigger('putter', this.pos, this.facingDir);
      window.GolfGame.sound.playJump(this.lastGroundTerrain);
      if (this.skinManager) this.skinManager.pulseEqualizer(0.45);

      if (this.lastGroundTerrain === 'sand') {
        this.particles.spawnSandBlast(this.pos, false);
        this._callout('Enlisé ! Essaie le Sand Wedge [2 / E]', '#ffb703');
      }
    }

    // Déclenche l'un des 5 clubs !
    triggerClub(clubId, inputDir = null) {
      if (this.waterSinkTimer > 0) return false;
      const cfg = window.GolfGame.CONFIG;
      const club = cfg.clubs[clubId];
      if (!club) return false;

      this.selectedClub = clubId;
      if (this.cooldowns[clubId] > 0) return false;

      // Règle anti-enchaînement : 1 seul club par saut/action jusqu'au retour sur un sol solide !
      if (cfg.physics.singleClubPerAir && !this.clubChargeAvailable) {
        if (this.lockCalloutCooldown <= 0) {
          this._callout('1 seul club à la fois — atterris pour recharger !', '#ffd166');
          this.lockCalloutCooldown = 0.85;
        }
        return false;
      }

      if (this.skinManager) this.skinManager.pulseEqualizer(0.85);

      const dir = (inputDir && inputDir.lengthSq() > 0.01)
        ? inputDir.clone().normalize()
        : this.facingDir.clone().normalize();
      this.facingDir.copy(dir);

      // Si on était en train de planer, déclencher un club replie le planeur
      this.isGliding = false;
      this.glideSpaceArmed = false;

      const consumeClubCharge = () => {
        if (cfg.physics.singleClubPerAir) {
          this.clubChargeAvailable = false;
          this.lastUsedClubThisAir = clubId;
          this.clubRechargeDelay = 0.14;
        }
        if (this.skinManager && this.skinManager.equippedClubSkin === 'gold') {
          this.particles.spawnBurst(this.pos, {
            count: 14,
            color: [0xffd166, 0xfff3b0, 0xffb703],
            speedMin: 2.5,
            speedMax: 7.5,
            upBias: 4.5,
            size: 0.15,
            life: 0.45
          });
        }
      };

      if (clubId === 'hydro') {
        // 1. FER HYDRO — Arme le ricochet sur l'eau + frappe rasante !
        consumeClubCharge();
        this.cooldowns.hydro = club.cooldown;
        this.hydroTimer = club.activeDuration;
        this.hydroSkipsLeft = club.maxSkips;
        this.waterSkipStreak = 0;

        const currentHoriz = Math.hypot(this.vel.x, this.vel.z);
        const targetSpeed = Math.max(currentHoriz, club.launchSpeed);
        this.vel.x = dir.x * targetSpeed;
        this.vel.z = dir.z * targetSpeed;
        this.vel.y = Math.max(this.vel.y, club.launchUp);
        this.grounded = false;
        this.coyoteTimer = 0;

        this.squash.set(1.28, 0.76, 1.28);
        this.clubViz.trigger('hydro', this.pos, dir);
        window.GolfGame.sound.playClub('hydro');
        this.particles.spawnRing(this.pos, {
          color: 0x00d4ff,
          startScale: 0.4,
          endScale: 2.6,
          life: 0.35,
          normalAxis: 'forward',
          direction: dir
        });
        this.particles.spawnBurst(this.pos, {
          count: 14,
          color: [0x00d4ff, 0x90e0ef, 0xffffff],
          speedMin: 2,
          speedMax: 7,
          upBias: 3,
          size: 0.14,
          life: 0.4
        });
        this._callout('FER HYDRO — RICOCHET PRÊT !', '#00d4ff');
        return true;
      }

      if (clubId === 'sand') {
        // 2. SAND WEDGE — Éjection explosive depuis le sable (ou lob haut sur autre sol)
        if (!this.grounded && this.coyoteTimer <= 0) {
          this._callout('Sand Wedge : utilisable au sol / sable', '#ffb703');
          return false;
        }
        const inSand = this.lastGroundTerrain === 'sand';
        consumeClubCharge();
        this.cooldowns.sand = club.cooldown;
        this.vel.y = inSand ? club.sandJumpUp : club.normalJumpUp;
        const fwd = inSand ? club.sandForward : club.normalForward;
        this.vel.x = dir.x * Math.max(fwd, Math.hypot(this.vel.x, this.vel.z) * 0.75);
        this.vel.z = dir.z * Math.max(fwd, Math.hypot(this.vel.x, this.vel.z) * 0.75);
        this.grounded = false;
        this.coyoteTimer = 0;

        this.squash.set(0.7, 1.45, 0.7);
        this.clubViz.trigger('sand', this.pos, dir);
        window.GolfGame.sound.playClub('sand', { inSand });

        if (inSand) {
          this.particles.spawnSandBlast(this.pos, true);
          this.orbitCam.addShake(0.32, 0.22);
          if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.55, 0.35, 160);
          this._callout('SAND WEDGE — ÉJECTION SABLE !', '#ffb703');
        } else {
          this.particles.spawnBurst(this.pos, {
            count: 14,
            color: [0xffb703, 0xffe08a],
            speedMin: 2,
            speedMax: 7,
            upBias: 6,
            size: 0.16,
            life: 0.45
          });
          this._callout('SAND WEDGE — LOB HAUT', '#ffd166');
        }
        return true;
      }

      if (clubId === 'lob') {
        // 3. WEDGE AÉRIEN — Double saut en l'air (ou saut vif depuis le sol via touche 3)
        if (!this.grounded && this.airJumpsLeft <= 0) return false;
        consumeClubCharge();
        if (!this.grounded) {
          this.airJumpsLeft = Math.max(0, this.airJumpsLeft - 1);
        }
        this.cooldowns.lob = club.cooldown;
        this.vel.y = club.jumpUp;
        if (inputDir && inputDir.lengthSq() > 0.01) {
          this.vel.x += dir.x * club.forwardBoost;
          this.vel.z += dir.z * club.forwardBoost;
        }
        this.grounded = false;
        this.coyoteTimer = 0;
        this.squash.set(0.74, 1.38, 0.74);
        this.clubViz.trigger('lob', this.pos, dir);
        window.GolfGame.sound.playClub('lob');
        this.particles.spawnRing(new THREE.Vector3(this.pos.x, this.pos.y - 0.35, this.pos.z), {
          color: 0x2ec4b6,
          startScale: 0.45,
          endScale: 2.7,
          life: 0.36
        });
        this._callout('WEDGE AÉRIEN — DOUBLE SAUT !', '#2ec4b6');
        return true;
      }

      if (clubId === 'driver') {
        // 4. DRIVER TURBO — Propulsion fulgurante vers l'avant (+ Autolock sur Boule de Billard !)
        consumeClubCharge();
        this.cooldowns.driver = club.cooldown;

        const locked = window.GolfGame.enemyManager
          ? window.GolfGame.enemyManager.findLockTarget(this.pos, dir, 16.5)
          : null;
        if (locked) {
          const toTarget = new THREE.Vector3(locked.pos.x - this.pos.x, 0, locked.pos.z - this.pos.z);
          if (toTarget.lengthSq() > 0.01) {
            dir.copy(toTarget.normalize());
            this.facingDir.copy(dir);
          }
          this.homingTarget = locked;
        } else {
          this.homingTarget = null;
        }

        this.vel.x = dir.x * club.dashSpeed;
        this.vel.z = dir.z * club.dashSpeed;
        this.vel.y = this.grounded ? (locked ? 1.8 : club.upLift) : Math.max(this.vel.y * 0.25, club.upLift * 0.55);
        this.driverAirHoldTimer = club.airGravityHold;
        this.driverTrailTimer = 0.55;
        this.grounded = false;
        this.coyoteTimer = 0;

        this.squash.set(0.72, 0.78, 1.55);
        this.clubViz.trigger('driver', this.pos, dir);
        window.GolfGame.sound.playClub('driver');
        this.orbitCam.pulseFov(13);
        this.orbitCam.addShake(0.26, 0.18);
        if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.6, 0.4, 150);
        this.particles.spawnRing(this.pos, {
          color: 0xff4d29,
          startScale: 0.5,
          endScale: 3.4,
          life: 0.36,
          normalAxis: 'forward',
          direction: dir
        });
        this.particles.spawnBurst(this.pos, {
          count: 20,
          color: [0xff4d29, 0xff9f1c, 0xffe66d],
          speedMin: 3,
          speedMax: 10,
          upBias: 3,
          size: 0.18,
          life: 0.45
        });
        this._callout(locked ? `🎯 DRIVER VERROUILLÉ → BOULE N°${locked.number} !` : 'DRIVER TURBO !', '#ff4d29');
        return true;
      }

      if (clubId === 'rodeo') {
        // 5. MAILLET RODÉO — Écrasement façon attaque rodéo !
        if (this.rodeoState !== 'none') return false;
        consumeClubCharge();
        this.cooldowns.rodeo = club.cooldown;

        // Si on est au sol, petit bond automatique pour pouvoir déclencher le rodéo même à plat
        if (this.grounded) {
          this.pos.y += 1.65;
          this.grounded = false;
        }

        this.rodeoState = 'stall';
        this.rodeoStallTimer = club.stallTime;
        this.vel.set(this.vel.x * 0.15, 1.5, this.vel.z * 0.15);
        this.squash.set(1.22, 0.82, 1.22);

        this.clubViz.trigger('rodeo', this.pos, dir, 'rodeo_stall');
        window.GolfGame.sound.playClub('rodeo');
        this.particles.spawnRing(this.pos, { color: 0x9b5de5, startScale: 1.8, endScale: 0.25, life: 0.18 });
        this._callout('MAILLET RODÉO !', '#9b5de5');
        return true;
      }

      return false;
    }

    _callout(text, color) {
      if (window.GolfGame.ui) {
        window.GolfGame.ui.showCallout(text, color);
      }
    }

    _onPlayerDeath() {
      if (!this.eyeManager) return false;
      const { unlockedSkill, unlockedEye } = this.eyeManager.recordDeath();
      if (unlockedSkill && unlockedEye) {
        window.GolfGame.sound.playChime();
        if (window.GolfGame.ui) {
          window.GolfGame.ui.flashSkinsButton();
          window.GolfGame.ui.showCallout(
            `⭐ POINT DE COMPÉTENCE (${unlockedSkill.title}) → ${unlockedEye.name.toUpperCase()} DÉBLOQUÉS ! [K]`,
            unlockedEye.accent
          );
        }
        return true;
      }
      return false;
    }

    update(dt, inputVec, elapsed = 0, glideKeyHeld = false, sprintHeld = false) {
      const cfg = window.GolfGame.CONFIG;
      const pCfg = cfg.physics;
      const gCfg = cfg.glider;
      const r = pCfg.ballRadius;
      this.isSprinting = !!(sprintHeld && inputVec.lengthSq() > 0.01);

      // Cooldowns & timers
      Object.keys(this.cooldowns).forEach((k) => {
        if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
      });
      if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
      if (this.superBounceTimer > 0) this.superBounceTimer -= dt;
      if (this.driverAirHoldTimer > 0) this.driverAirHoldTimer -= dt;
      if (this.driverTrailTimer > 0) {
        this.driverTrailTimer -= dt;
        if (this.driverTrailTimer <= 0) this.homingTarget = null;
      }

      // Guidage d'autolock pendant un Driver verrouillé OU en sprint proche d'une boule de billard
      if (this.homingTarget && !this.homingTarget.defeated && this.driverTrailTimer > 0) {
        const dx = this.homingTarget.pos.x - this.pos.x;
        const dz = this.homingTarget.pos.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.3 && d < 18) {
          const spd = Math.max(Math.hypot(this.vel.x, this.vel.z), cfg.clubs.driver.dashSpeed * 0.88);
          const tx = (dx / d) * spd;
          const tz = (dz / d) * spd;
          const steer = Math.min(1, dt * 14);
          this.vel.x += (tx - this.vel.x) * steer;
          this.vel.z += (tz - this.vel.z) * steer;
          this.facingDir.set(dx / d, 0, dz / d);
        }
      } else if (this.isSprinting && this.grounded && window.GolfGame.enemyManager) {
        const locked = window.GolfGame.enemyManager.getLockedBilliard();
        if (locked) {
          const dx = locked.pos.x - this.pos.x;
          const dz = locked.pos.z - this.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.5 && d < 7.5) {
            const hSpd = Math.hypot(this.vel.x, this.vel.z);
            if (hSpd > 5.0) {
              const steer = Math.min(1, dt * 7.5);
              this.vel.x += ((dx / d) * hSpd - this.vel.x) * steer;
              this.vel.z += ((dz / d) * hSpd - this.vel.z) * steer;
            }
          }
        }
      }
      if (this.clubRechargeDelay > 0) this.clubRechargeDelay -= dt;
      if (this.lockCalloutCooldown > 0) this.lockCalloutCooldown -= dt;
      if (this.teeStreakTimer > 0) {
        this.teeStreakTimer -= dt;
        if (this.teeStreakTimer <= 0) this.teeStreak = 0;
      }

      if (this.hydroTimer > 0) {
        this.hydroTimer -= dt;
        if (this.hydroTimer <= 0) {
          this.hydroSkipsLeft = 0;
          this.waterSkipStreak = 0;
        }
      }

      // Animation chute dans l'eau puis respawn au dernier point de passage
      if (this.waterSinkTimer > 0) {
        this.waterSinkTimer -= dt;
        this.isGliding = false;
        this.pos.y -= 2.2 * dt;
        this.vel.multiplyScalar(0.9);
        this._updateVisuals(dt, 0, 0, elapsed, inputVec);
        this.statusLabel = 'Plouf... Retour Checkpoint';
        if (this.waterSinkTimer <= 0) {
          this.respawn(false);
        }
        return;
      }

      // Direction regardée / déplacement
      if (inputVec.lengthSq() > 0.01) {
        this.facingDir.copy(inputVec).normalize();
      }

      const prevX = this.pos.x;
      const prevZ = this.pos.z;
      const wasGrounded = this.grounded;

      // --- Gestion du Bonus Planeur (limité à glider.maxDuration secondes) ---
      const wantsGlide =
        !this.grounded &&
        this.rodeoState === 'none' &&
        this.gliderFuel > 0 &&
        (glideKeyHeld || this.glideSpaceArmed);

      if (wantsGlide && !this.isGliding) {
        this.isGliding = true;
        if (this.vel.y < -gCfg.glideFallSpeed) {
          this.vel.y *= gCfg.deployUpDamp;
        }
        const skinId = this.gliderManager ? this.gliderManager.equippedId : 'hangglider';
        window.GolfGame.sound.playGliderOpen(skinId);
        if (this.skinManager) this.skinManager.pulseEqualizer(0.5);
      } else if (!wantsGlide && this.isGliding) {
        this.isGliding = false;
      }

      // --- Machine d'état Rodéo ---
      if (this.rodeoState === 'stall') {
        this.isGliding = false;
        this.rodeoStallTimer -= dt;
        this.vel.y = 0;
        this.ballMesh.rotation.x += dt * 18;
        this.statusLabel = 'Rodéo (Armement)';
        if (this.rodeoStallTimer <= 0) {
          this.rodeoState = 'fall';
          this.vel.set(0, -cfg.clubs.rodeo.slamSpeed, 0);
          this.clubViz.setRodeoPhase('rodeo_fall');
          this.squash.set(0.68, 1.5, 0.68);
        }
      } else if (this.rodeoState === 'fall') {
        this.isGliding = false;
        this.vel.x *= 0.85;
        this.vel.z *= 0.85;
        this.vel.y = -cfg.clubs.rodeo.slamSpeed;
        this.statusLabel = 'Rodéo (Descente)';
      } else if (this.isGliding) {
        // --- Physique Vol Plané ---
        this.gliderFuel = Math.max(0, this.gliderFuel - dt);

        // Direction fluide en planant
        const desiredDir = inputVec.lengthSq() > 0.01 ? inputVec : this.facingDir;
        const currH = Math.hypot(this.vel.x, this.vel.z);
        const targetSpd = Math.max(gCfg.glideForwardSpeed, currH * (1 - dt * 0.45));
        const desiredVx = desiredDir.x * targetSpd;
        const desiredVz = desiredDir.z * targetSpd;
        const steer = Math.min(1, dt * (gCfg.steerAccel * 0.14));
        this.vel.x += (desiredVx - this.vel.x) * steer;
        this.vel.z += (desiredVz - this.vel.z) * steer;

        // Descente très douce plafonnée
        this.vel.y -= pCfg.gravity * 0.25 * dt;
        if (this.vel.y < -gCfg.glideFallSpeed) {
          this.vel.y = THREE.MathUtils.lerp(this.vel.y, -gCfg.glideFallSpeed, Math.min(1, dt * 12));
        }

        if (this.gliderFuel <= 0) {
          this.isGliding = false;
          this.glideSpaceArmed = false;
          this._callout('Planeur épuisé ! Atterris pour recharger', '#ffb703');
        }
      } else {
        // --- Physique standard (Sol ou Air) ---
        const tCfg = cfg.terrains[this.currentTerrain] || cfg.terrains.fairway;

        if (this.grounded) {
          const inputMag = Math.min(1, inputVec.length());
          const sprintFactor = this.isSprinting ? (pCfg.sprintMult || 1.43) : 1.0;
          const maxSpd = pCfg.baseMaxSpeed * tCfg.speedMult * sprintFactor * Math.max(0.2, inputMag);
          const accel = pCfg.baseAccel * tCfg.accelMult * (this.isSprinting ? 1.2 : 1.0);
          const fric = pCfg.baseFriction * tCfg.frictionMult;

          if (inputMag > 0.01) {
            this.vel.x += inputVec.x * accel * dt;
            this.vel.z += inputVec.z * accel * dt;

            // Si vitesse > maxSpd (ex: élan Driver ou passage Green -> Rough), freiner progressivement
            const hSpd = Math.hypot(this.vel.x, this.vel.z);
            if (hSpd > maxSpd) {
              const bleed = Math.max(maxSpd, hSpd - fric * 2.1 * dt);
              const ratio = bleed / hSpd;
              this.vel.x *= ratio;
              this.vel.z *= ratio;
            }
          } else {
            // Décélération par friction du terrain
            const hSpd = Math.hypot(this.vel.x, this.vel.z);
            if (hSpd > 0.001) {
              const drop = fric * 1.45 * dt;
              const newSpd = Math.max(0, hSpd - drop);
              const ratio = newSpd / hSpd;
              this.vel.x *= ratio;
              this.vel.z *= ratio;
            }
          }
        } else {
          // Contrôle en l'air
          if (inputVec.lengthSq() > 0.001) {
            this.vel.x += inputVec.x * pCfg.airAccel * dt;
            this.vel.z += inputVec.z * pCfg.airAccel * dt;
            const hSpd = Math.hypot(this.vel.x, this.vel.z);
            const airCap = Math.max(pCfg.baseMaxSpeed * 1.05, this.driverTrailTimer > 0 ? cfg.clubs.driver.dashSpeed : 0);
            if (hSpd > airCap && this.driverTrailTimer <= 0) {
              const ratio = (hSpd - 14 * dt) / hSpd;
              this.vel.x *= Math.max(airCap / hSpd, ratio);
              this.vel.z *= Math.max(airCap / hSpd, ratio);
            }
          } else {
            const drag = Math.max(0, 1 - pCfg.airDrag * dt);
            this.vel.x *= drag;
            this.vel.z *= drag;
          }
        }

        // Gravité (réduite brièvement pendant un Air Dash du Driver)
        const gravScale = this.driverAirHoldTimer > 0 ? 0.12 : 1.0;
        this.vel.y -= pCfg.gravity * gravScale * dt;
        if (this.vel.y < -pCfg.maxFallSpeed) this.vel.y = -pCfg.maxFallSpeed;
      }

      // --- Intégration & Collisions avec sous-pas anti-tunneling ---
      const speedMag = this.vel.length();
      const subSteps = speedMag > 20 || this.rodeoState === 'fall' ? 3 : 2;
      const subDt = dt / subSteps;

      let landedThisFrame = false;
      let frameImpactSpeed = 0;
      let hitGround = false;
      let hitTerrain = null;
      let smashedWoodTotal = 0;
      const canSmashWood = this.rodeoState === 'fall' || this.driverTrailTimer > 0;

      for (let s = 0; s < subSteps; s++) {
        this.pos.x += this.vel.x * subDt;
        this.pos.y += this.vel.y * subDt;
        this.pos.z += this.vel.z * subDt;

        const res = this.world.resolveCollisions(this.pos, this.vel, r, canSmashWood, this.particles);
        if (res.smashedWoodCount > 0) smashedWoodTotal += res.smashedWoodCount;
        if (res.grounded) {
          hitGround = true;
          hitTerrain = res.terrain;
          this.groundNormal.copy(res.normal);
          if (res.impactSpeed > frameImpactSpeed) frameImpactSpeed = res.impactSpeed;
        }

        // Vérification contact avec l'EAU !
        const water = this.world.getWaterAt(this.pos.x, this.pos.z);
        if (water && !hitGround && this.pos.y - r <= water.surfaceY && this.pos.y > water.bottomY) {
          const handled = this._handleWaterContact(water);
          if (handled) break;
        }
      }

      this.grounded = hitGround;
      if (this.grounded) {
        this.currentTerrain = hitTerrain;
        this.lastGroundTerrain = hitTerrain;
        this.coyoteTimer = pCfg.coyoteTime;
        this.airJumpsLeft = cfg.clubs.lob.maxAirCharges;
        this.waterSkipStreak = 0;
        this.isGliding = false;
        this.glideSpaceArmed = false;
        this.gliderFuel = gCfg.maxDuration;

        // Recharge le droit au club dès qu'on est revenu au sol proprement
        if (this.clubRechargeDelay <= 0 && this.rodeoState === 'none') {
          this.clubChargeAvailable = true;
          this.lastUsedClubThisAir = null;
        }

        if (!wasGrounded) landedThisFrame = true;
      }

      if (smashedWoodTotal > 0) {
        this.orbitCam.addShake(0.26, 0.16);
        if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.65, 0.45, 130);
        if (this.driverTrailTimer > 0) {
          this._callout('💥 CAISSES PULVÉRISÉES AU DRIVER !', '#ff9f1c');
        }
      }

      // --- Impact Rodéo au sol ! ---
      if (this.rodeoState === 'fall' && this.grounded) {
        this.rodeoState = 'none';
        this.clubViz.setRodeoPhase('rodeo_slam');
        this.superBounceTimer = cfg.clubs.rodeo.superBounceWindow;
        this.squash.set(1.65, 0.38, 1.65);
        this.orbitCam.addShake(0.55, 0.3);
        if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.85, 0.55, 200);
        window.GolfGame.sound.playRodeoImpact();

        const tColorHex = cfg.terrains[this.currentTerrain]?.color || '#ffffff';
        this.particles.spawnRodeoImpact(
          this.pos,
          cfg.clubs.rodeo.shockwaveRadius,
          new THREE.Color(tColorHex).getHex()
        );

        // L'onde de choc du Rodéo brise aussi les caisses en bois proches !
        const rodeoBroken = this.world.destroyCratesInRadius(
          this.pos,
          cfg.clubs.rodeo.shockwaveRadius * 0.78,
          this.particles
        );

        // Et écrase les Palets de Curling / projette les Boules de Billard proches !
        if (window.GolfGame.enemyManager) {
          window.GolfGame.enemyManager.onRodeoShockwave(this.pos, cfg.clubs.rodeo.shockwaveRadius);
        }

        // Vérifie si on a écrasé un Tremplin / Cible Rodéo !
        const pad = this.world.checkRodeoPadHit(this.pos);
        if (pad) {
          this.vel.y = pad.launchVel;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.airJumpsLeft = cfg.clubs.lob.maxAirCharges;
          this.clubChargeAvailable = true;
          this.lastUsedClubThisAir = null;
          this.gliderFuel = cfg.glider.maxDuration;
          this.squash.set(0.62, 1.6, 0.62);
          window.GolfGame.sound.playChime();
          if (pad.isGoal) {
            this.particles.spawnConfetti(this.pos);
            this._callout('🏆 SOMMET RODÉO ! TROU EN UN !', '#ffbe0b');
          } else {
            this.particles.spawnRing(this.pos, { color: 0xffbe0b, startScale: 0.6, endScale: 4.5, life: 0.45 });
            this._callout('TREMPLIN RODÉO ACTIVÉ !', '#c77dff');
          }
        } else if (rodeoBroken > 0) {
          this._callout('💥 CAISSES ÉCRASÉES AU RODÉO !', '#c77dff');
        } else {
          this._callout('IMPACT RODÉO ! [Espace] = Super Rebond', '#c77dff');
        }
      } else if (landedThisFrame && frameImpactSpeed > 3.0) {
        // Atterrissage normal
        const squashAmt = Math.min(0.38, frameImpactSpeed * 0.018);
        this.squash.set(1 + squashAmt, 1 - squashAmt, 1 + squashAmt);
        window.GolfGame.sound.playLand(this.currentTerrain, frameImpactSpeed);
        if (this.currentTerrain === 'sand') {
          this.particles.spawnSandBlast(this.pos, false);
        }
      }

      // Exécution d'un saut bufferisé dès l'atterrissage
      if (this.grounded && this.jumpBufferTimer > 0 && this.rodeoState === 'none') {
        if (this.superBounceTimer > 0) {
          this.onJumpPress();
        } else {
          this._performGroundJump();
        }
      }

      // Sauvetage des PNJ Balles (nécessaire pour le niveau suivant + débloque des skins !)
      const rescuedNpc = this.world.checkNpcBalls(this.pos);
      if (rescuedNpc && this.skinManager) {
        const { isNew, unlockedSkin, allRescued } = this.skinManager.rescueNpc(rescuedNpc.id, rescuedNpc.skinId);
        this.world.syncExitPortal();
        if (isNew) {
          const got = this.skinManager.getRescuedNpcCount();
          const total = this.skinManager.totalNpcs;
          this.particles.spawnConfetti(new THREE.Vector3(rescuedNpc.x, rescuedNpc.y + 0.8, rescuedNpc.z));
          this.particles.spawnRing(new THREE.Vector3(rescuedNpc.x, rescuedNpc.y + 0.15, rescuedNpc.z), {
            color: rescuedNpc.accentHex,
            startScale: 0.4,
            endScale: 4.0,
            life: 0.55
          });
          window.GolfGame.sound.playRescue(!!unlockedSkin);
          this.orbitCam.addShake(0.2, 0.18);
          if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.35, 0.55, 140);

          if (unlockedSkin) {
            const meta = this.skinManager.getSkinMeta(unlockedSkin);
            this._callout(
              `✨ BALLE SAUVÉE (${got}/${total}) + SKIN ${meta.name.toUpperCase()} DÉBLOQUÉ ! [K]`,
              meta.accent
            );
            if (window.GolfGame.ui) window.GolfGame.ui.flashSkinsButton();
          } else if (allRescued) {
            window.GolfGame.sound.playChime();
            this._callout(`🏆 TOUTES LES BALLES SAUVÉES (${got}/${total}) ! PORTAIL OUVERT AU HUB !`, '#2ee68a');
          } else {
            this._callout(`😊 BALLE SAUVÉE (${got}/${total}) — ${rescuedNpc.zoneLabel}`, '#2ee68a');
          }
        }
      }

      // Collecte des 5 Tees en Or (monnaie pour acheter les planeurs)
      const pickedGold = this.world.checkGoldTees(this.pos);
      if (pickedGold && this.skinManager) {
        const isNew = this.skinManager.collectGoldTee(pickedGold.id);
        if (isNew) {
          const gotG = this.skinManager.getCollectedGoldTeeCount();
          const totG = this.skinManager.totalGoldTees;
          window.GolfGame.sound.playGoldTeeCollect();
          this.particles.spawnBurst(new THREE.Vector3(pickedGold.x, pickedGold.y, pickedGold.z), {
            count: 22,
            color: [0xffd166, 0xfff3b0, 0xff9f1c],
            speedMin: 3,
            speedMax: 9,
            upBias: 7,
            size: 0.18,
            life: 0.65
          });
          this.particles.spawnRing(new THREE.Vector3(pickedGold.x, pickedGold.y, pickedGold.z), {
            color: 0xffd166,
            startScale: 0.4,
            endScale: 3.6,
            life: 0.5
          });
          this._callout(`🌟 TEE EN OR TROUVÉ (${gotG}/${totG}) ! Boutique Planeurs [K]`, '#ffd166');
          if (window.GolfGame.ui) window.GolfGame.ui.flashSkinsButton();
        }
      }

      // Portail Niveau Suivant (ouvert quand toutes les balles PNJ sont sauvées)
      const portalHit = this.world.checkExitPortal(this.pos);
      if (portalHit && this.skinManager) {
        if (portalHit.unlocked) {
          window.GolfGame.sound.playChime();
          this.particles.spawnConfetti(this.pos);
          if (window.GolfGame.ui) window.GolfGame.ui.showLevelCompleteModal();
        } else {
          const left = Math.max(0, this.skinManager.totalNpcs - this.skinManager.getRescuedNpcCount());
          this._callout(`🔒 Sauve encore ${left} balle(s) PNJ pour passer au niveau suivant !`, '#ff9f1c');
        }
      }

      // Collecte des petits Tees en Fer (guident le joueur -> débloquent les Clubs en Or !)
      const pickedTees = this.world.checkIronTees(this.pos);
      if (pickedTees.length > 0 && this.skinManager) {
        pickedTees.forEach((t) => {
          const { isNew, unlockedGold } = this.skinManager.collectTee(t.id);
          if (!isNew) return;
          this.teeStreak++;
          this.teeStreakTimer = 2.2;
          window.GolfGame.sound.playTeeCollect(this.teeStreak);
          this.particles.spawnBurst(new THREE.Vector3(t.x, t.y, t.z), {
            count: 10,
            color: [0xe2e8f0, 0xffffff, 0x94a3b8],
            speedMin: 2,
            speedMax: 5.5,
            upBias: 4.5,
            size: 0.13,
            life: 0.42
          });
          if (this.skinManager) this.skinManager.pulseEqualizer(0.4);

          if (unlockedGold) {
            this.particles.spawnConfetti(this.pos);
            this.particles.spawnRing(this.pos, { color: 0xffd166, startScale: 0.5, endScale: 4.8, life: 0.6 });
            window.GolfGame.sound.playChime();
            this._callout('🏆 TOUS LES TEES COLLECTÉS ! SKIN CLUBS EN OR DÉBLOQUÉ ! [K]', '#ffd166');
            if (window.GolfGame.ui) window.GolfGame.ui.flashSkinsButton();
          }
        });
      }

      // Détection de la zone d'apprentissage contextuelle & proximité Quille Marchande
      this.currentHelpZone = this.world.getHelpZoneAt(this.pos);
      this.nearShopNpc = this.world.isPlayerNearShop(this.pos);

      // Activation d'un Point de Passage (Checkpoint)
      const newCp = this.world.checkCheckpoints(this.pos);
      if (newCp) {
        window.GolfGame.sound.playCheckpoint();
        this.particles.spawnRing(new THREE.Vector3(newCp.x, newCp.y + 0.12, newCp.z), {
          color: 0x2ee68a,
          startScale: 0.6,
          endScale: 3.4,
          life: 0.45
        });
        this.particles.spawnBurst(new THREE.Vector3(newCp.x, newCp.y + 1.0, newCp.z), {
          count: 14,
          color: [0x2ee68a, 0x6ce048, 0xffffff],
          speedMin: 2,
          speedMax: 6,
          upBias: 6,
          size: 0.14,
          life: 0.5
        });
        this._callout(`🚩 POINT DE PASSAGE : ${newCp.label}`, '#2ee68a');
      }

      // Sécurité : chute hors du monde -> mort + retour au Point de Passage actif
      if (this.pos.y < -14) {
        const unlocked = this._onPlayerDeath();
        if (!unlocked) {
          const cp = this.world.getActiveCheckpoint();
          this._callout(`Hors limites — Retour : ${cp ? cp.label : 'Départ'}`, '#ff6b6b');
        }
        this.respawn(false);
      }

      // Statut lisible pour le HUD
      if (this.rodeoState === 'none') {
        if (this.isGliding) {
          this.statusLabel = `Vol plané (${this.gliderFuel.toFixed(1)}s)`;
        } else if (this.hydroTimer > 0 && !this.grounded) {
          this.statusLabel = this.waterSkipStreak > 0
            ? `Ricochet ×${this.waterSkipStreak} (reste ${this.hydroSkipsLeft})`
            : `Hydro Actif (${this.hydroSkipsLeft} ricochets)`;
        } else if (this.grounded) {
          if (this.currentTerrain === 'sand') this.statusLabel = 'Enlisé (Sable)';
          else if (this.isSprinting) this.statusLabel = 'Sprint';
          else this.statusLabel = 'Au sol';
        } else if (cfg.physics.singleClubPerAir && !this.clubChargeAvailable) {
          this.statusLabel = 'En l\'air (Club utilisé)';
        } else {
          this.statusLabel = 'En l\'air (1 club prêt)';
        }
      }

      // Particules de traînée & visuels
      this._emitTrails(dt);
      this._updateVisuals(dt, this.pos.x - prevX, this.pos.z - prevZ, elapsed, inputVec);
    }

    _handleWaterContact(water) {
      const cfg = window.GolfGame.CONFIG;
      const hydro = cfg.clubs.hydro;
      const horizSpeed = Math.hypot(this.vel.x, this.vel.z);

      const canHydroSkip = this.hydroTimer > 0 && this.hydroSkipsLeft > 0;
      const canDriverAutoSkip = !canHydroSkip && horizSpeed >= cfg.clubs.driver.autoWaterSkipSpeed && this.waterSkipStreak === 0;

      if (canHydroSkip || canDriverAutoSkip) {
        // RICOCHET SUR L'EAU !
        this.pos.y = water.surfaceY + cfg.physics.ballRadius + 0.04;
        this.currentTerrain = 'water';
        this.rodeoState = 'none';

        if (canHydroSkip) {
          this.hydroSkipsLeft--;
          this.hydroTimer = Math.max(this.hydroTimer, 1.5);
        }
        this.waterSkipStreak++;
        this.isGliding = false;
        this.glideSpaceArmed = false;

        // Super rebond aquatique si Espace a été pressé/bufferisé juste au rebond !
        const superBoost = this.jumpBufferTimer > 0 ? hydro.skipSuperJumpMult : 1.0;
        if (this.jumpBufferTimer > 0) this.jumpBufferTimer = 0;

        this.vel.y = hydro.skipBounceUp * superBoost;
        this.vel.x *= hydro.skipSpeedRetention;
        this.vel.z *= hydro.skipSpeedRetention;

        // Vitesse minimale vers l'avant pour un beau ricochet continu
        const newH = Math.hypot(this.vel.x, this.vel.z);
        if (newH < 10.5) {
          this.vel.x = this.facingDir.x * 12.5;
          this.vel.z = this.facingDir.z * 12.5;
        }

        this.squash.set(1.38, 0.65, 1.38);
        this.clubViz.trigger('hydro', this.pos, this.facingDir);
        this.particles.spawnWaterSkip(new THREE.Vector3(this.pos.x, water.surfaceY, this.pos.z));
        window.GolfGame.sound.playWaterSkip(this.waterSkipStreak);
        this.orbitCam.addShake(0.14, 0.12);
        if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.25, 0.45, 90);

        if (superBoost > 1) {
          this._callout(`SUPER RICOCHET ×${this.waterSkipStreak} !`, '#7ae8ff');
        } else if (canDriverAutoSkip) {
          this._callout('RICOCHET HAUTE VITESSE !', '#00d4ff');
        } else {
          this._callout(`RICOCHET AQUATIQUE ×${this.waterSkipStreak} !`, '#00d4ff');
        }
        return true;
      }

      // Sinon : PLOUF ! On coule et on respawn au point de passage actif
      this.currentTerrain = 'water';
      this.rodeoState = 'none';
      this.isGliding = false;
      this.glideSpaceArmed = false;
      this.waterSinkTimer = 0.65;
      this.vel.set(this.vel.x * 0.2, -2.5, this.vel.z * 0.2);
      this.particles.spawnWaterSkip(new THREE.Vector3(this.pos.x, water.surfaceY, this.pos.z));
      this.particles.spawnBurst(new THREE.Vector3(this.pos.x, water.surfaceY, this.pos.z), {
        count: 24,
        color: [0xffffff, 0x3ec5ff, 0x1ca3ec],
        speedMin: 2,
        speedMax: 8,
        upBias: 8.5,
        size: 0.2,
        life: 0.65
      });
      window.GolfGame.sound.playWaterSplash();
      const unlocked = this._onPlayerDeath();
      if (!unlocked) {
        this._callout('PLOUF ! Utilise le Fer Hydro [1 / F] pour ricocher !', '#3ec5ff');
      }
      return true;
    }

    _emitTrails(dt) {
      this.trailTick += dt;
      if (this.trailTick < 0.03) return;
      this.trailTick = 0;

      const hSpd = Math.hypot(this.vel.x, this.vel.z);

      if (this.rodeoState === 'fall') {
        this.particles.spawnTrailDot(this.pos, 0x9b5de5, 0.34, 0.22);
      } else if (this.driverTrailTimer > 0) {
        this.particles.spawnTrailDot(this.pos, 0xff5a2c, 0.3, 0.26);
      } else if (this.hydroTimer > 0) {
        this.particles.spawnTrailDot(this.pos, 0x00d4ff, 0.2, 0.22);
      } else if (this.grounded && this.currentTerrain === 'sand' && hSpd > 2.2) {
        this.particles.spawnTrailDot(
          new THREE.Vector3(this.pos.x, this.pos.y - 0.32, this.pos.z),
          0xe8c87a,
          0.16,
          0.28
        );
      } else if (this.grounded && this.currentTerrain === 'green' && hSpd > 14.5) {
        this.particles.spawnTrailDot(
          new THREE.Vector3(this.pos.x, this.pos.y - 0.32, this.pos.z),
          0x80ff66,
          0.14,
          0.2
        );
      } else if (this.skinManager && hSpd > 4.0) {
        // Petits éclats visuels propres au skin équipé
        if (this.skinManager.equippedId === 'obsidian' && Math.random() < 0.45) {
          const offset = new THREE.Vector3(
            (Math.random() - 0.5) * 0.7,
            (Math.random() - 0.5) * 0.7,
            (Math.random() - 0.5) * 0.7
          );
          this.particles.spawnTrailDot(
            this.pos.clone().add(offset),
            Math.random() > 0.4 ? 0xe0aaff : 0xffffff,
            0.12,
            0.3
          );
        } else if (this.skinManager.equippedId === 'equalizer' && Math.random() < 0.4) {
          const eqColors = [0x00f5a0, 0x00d4ff, 0xffd60a, 0xff2a6d];
          const col = eqColors[Math.floor(Math.random() * eqColors.length)];
          this.particles.spawnTrailDot(
            new THREE.Vector3(this.pos.x, this.pos.y - 0.25, this.pos.z),
            col,
            0.14,
            0.24
          );
        }
      }
    }

    _updateVisuals(dt, dx, dz, elapsed = 0, inputVec = null) {
      const cfg = window.GolfGame.CONFIG;
      const r = cfg.physics.ballRadius;
      const tCfg = cfg.terrains[this.currentTerrain] || cfg.terrains.fairway;

      // Enfoncement visuel léger dans le sable / rough
      const sink = this.grounded ? tCfg.sinkDepth : 0;
      this.ballGroup.position.set(this.pos.x, this.pos.y - sink, this.pos.z);

      // Retour élastique du squash & stretch
      this.squash.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 13));
      this.ballMesh.scale.copy(this.squash);

      // Rotation réaliste de la balle qui roule
      const dist = Math.hypot(dx, dz);
      if (dist > 0.0005 && this.rodeoState === 'none') {
        const axis = new THREE.Vector3(dz / dist, 0, -dx / dist).normalize();
        const angle = dist / r;
        const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
        this.ballMesh.quaternion.premultiply(q);
      }

      // Aura Hydro visible quand le ricochet est armé
      this.hydroAura.visible = this.hydroTimer > 0 && this.hydroSkipsLeft > 0;
      if (this.hydroAura.visible) {
        this.hydroAura.rotation.z += dt * 7;
        this.hydroAura.rotation.x = Math.PI / 2 + Math.sin(performance.now() * 0.01) * 0.25;
      }

      // Ombre projetée exactement sous la balle
      const groundY = this.world.getShadowHeight(this.pos.x, this.pos.y, this.pos.z);
      if (groundY > -100 && this.waterSinkTimer <= 0) {
        this.shadowGroup.visible = true;
        const heightAbove = Math.max(0, this.pos.y - r - groundY);
        this.shadowGroup.position.set(this.pos.x, groundY + 0.03, this.pos.z);
        const s = Math.max(0.42, 1.0 - heightAbove * 0.045);
        this.shadowGroup.scale.setScalar(s);
        this.shadowDisc.material.opacity = Math.max(0.14, 0.38 - heightAbove * 0.02);
        this.shadowRing.material.opacity = heightAbove > 0.35 ? 0.58 : 0.0;
      } else {
        this.shadowGroup.visible = false;
      }

      // Mise à jour du club 3D animé, du Planeur 3D, de la Traînée 3D & des Yeux 3D
      this.clubViz.update(dt, this.ballGroup.position);
      if (this.gliderManager) {
        this.gliderManager.update(dt, elapsed, this.isGliding, this.ballGroup.position, this.facingDir, inputVec);
      }
      if (this.trailManager && this.orbitCam) {
        this.trailManager.update(dt, elapsed, this.ballGroup.position, this.vel, this.orbitCam.camera);
      }
      if (this.eyeManager) {
        this.eyeManager.update(dt, elapsed, this.vel, this.facingDir, this.squash, this.rodeoState === 'fall');
      }
    }
  }

  window.GolfGame.GolfBallPlayer = GolfBallPlayer;
})();
