// Ennemis 3D : Palets de Curling (vaincus au Rodéo) & Boules de Billard (à éjecter du niveau)
(function () {
  window.GolfGame = window.GolfGame || {};

  // Texture procédurale numérotée de boule de billard
  function createBilliardTexture(number, baseHex, isStriped = false) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');

    if (isStriped) {
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 62, 512, 132);
    } else {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 512, 256);
    }

    // Pastilles blanches avec le numéro sur les 2 côtés
    [128, 384].forEach((cx) => {
      ctx.fillStyle = '#f9fafc';
      ctx.beginPath();
      ctx.arc(cx, 128, 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#11151e';
      ctx.font = '900 46px system-ui, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(number), cx, 130);
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildCurlingMesh(handleColor = 0xe63946) {
    const group = new THREE.Group();

    // Base granit poli sombre
    const graniteMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.35,
      metalness: 0.25
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.45,
      metalness: 0.3
    });
    const handleMat = new THREE.MeshStandardMaterial({
      color: handleColor,
      emissive: handleColor,
      emissiveIntensity: 0.2,
      roughness: 0.28,
      metalness: 0.2
    });

    // Disque principal + bande de frappe
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 0.52, 22), graniteMat);
    body.position.y = 0.26;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.16, 22), bandMat);
    band.position.y = 0.24;
    group.add(band);

    // Dôme supérieur arrondi
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.88, 0.16, 22), graniteMat);
    topCap.position.y = 0.6;
    topCap.castShadow = true;
    group.add(topCap);

    // Poignée de curling iconique sur le dessus
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 14), handleMat);
    mount.position.y = 0.72;
    group.add(mount);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 10), handleMat);
    post.position.set(0, 0.88, -0.14);
    group.add(post);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.68), handleMat);
    grip.position.set(0, 1.0, 0.14);
    grip.castShadow = true;
    group.add(grip);

    // Yeux menaçants sur l'avant (+Z)
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111520 });
    const browMat = new THREE.MeshBasicMaterial({ color: 0x111520 });
    [-0.26, 0.26].forEach((ex, i) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), eyeMat);
      eye.position.set(ex, 0.42, 0.84);
      group.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), pupilMat);
      pupil.position.set(ex, 0.42, 0.93);
      group.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.06), browMat);
      brow.position.set(ex, 0.54, 0.88);
      brow.rotation.z = i === 0 ? -0.35 : 0.35;
      group.add(brow);
    });

    return group;
  }

  function buildBilliardMesh(number, colorHex, isStriped) {
    const root = new THREE.Group();
    const radius = 0.62;

    const tex = createBilliardTexture(number, colorHex, isStriped);
    const ballMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.12,
      metalness: 0.18
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 18), ballMat);
    sphere.castShadow = true;
    sphere.receiveShadow = true;
    root.add(sphere);

    // Groupe visage (ne roule pas, reste orienté vers la direction où la boule regarde)
    const faceGroup = new THREE.Group();
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111520 });
    const browMat = new THREE.MeshBasicMaterial({ color: 0x111520 });
    [-0.19, 0.19].forEach((ex, i) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeWhite);
      eye.position.set(ex, 0.14, radius * 0.88);
      faceGroup.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), pupilMat);
      pupil.position.set(ex, 0.14, radius * 0.99);
      faceGroup.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.06), browMat);
      brow.position.set(ex, 0.28, radius * 0.94);
      brow.rotation.z = i === 0 ? -0.38 : 0.38;
      faceGroup.add(brow);
    });
    root.add(faceGroup);

    return { root, sphere, faceGroup, radius };
  }

  class EnemyManager {
    constructor(scene, world, particles) {
      this.scene = scene;
      this.world = world;
      this.particles = particles;
      this.curlings = [];
      this.billiards = [];
      this.lockedBilliard = null;

      // Réticule d'autolock 3D qui se verrouille sur la boule de billard visée !
      this.reticle = this._buildLockReticle();
      this.reticle.visible = false;
      this.scene.add(this.reticle);

      this._spawnAllInitial();
    }

    _buildLockReticle() {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff4d29,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthTest: false
      });
      const outer = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.98, 24), mat);
      g.add(outer);

      // 4 petits viseurs en croix autour de l'anneau
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.02), mat);
        tick.position.set(Math.cos(ang) * 1.02, Math.sin(ang) * 1.02, 0);
        tick.rotation.z = ang;
        g.add(tick);
      }

      const inner = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.74, 24),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthTest: false
        })
      );
      g.add(inner);
      g.renderOrder = 999;
      g.userData = { outer, inner };
      return g;
    }

    getLockedBilliard() {
      if (this.lockedBilliard && !this.lockedBilliard.defeated) {
        return this.lockedBilliard;
      }
      return null;
    }

    findLockTarget(pos, aimDir, maxRange = 16.5) {
      let best = null;
      let bestScore = Infinity;

      for (let i = 0; i < this.billiards.length; i++) {
        const b = this.billiards[i];
        if (b.defeated) continue;
        const dx = b.pos.x - pos.x;
        const dz = b.pos.z - pos.z;
        const dy = Math.abs(b.pos.y - pos.y);
        if (dy > 4.2) continue;

        const dist = Math.hypot(dx, dz);
        if (dist > maxRange || dist < 0.4) continue;

        const dirX = dx / dist;
        const dirZ = dz / dist;
        const dot = aimDir ? dirX * aimDir.x + dirZ * aimDir.z : 1;

        // Cône généreux devant le joueur (~62°), ou très proche (< 4.5m) même un peu sur le côté
        if (dot < 0.45 && dist > 4.5) continue;

        // Privilégie la cible bien dans l'axe et proche
        const score = dist * (1.45 - Math.max(0, dot));
        if (score < bestScore) {
          bestScore = score;
          best = b;
        }
      }
      return best;
    }

    _checkAllEnemiesDefeated() {
      if (this.getTotalCount() > 0 && this.getDefeatedCount() >= this.getTotalCount()) {
        if (window.GolfGame.eyeManager) {
          const { unlockedSkill, unlockedEye } = window.GolfGame.eyeManager.unlockSkill('all_enemies');
          if (unlockedSkill && unlockedEye) {
            window.GolfGame.sound.playChime();
            if (window.GolfGame.ui) {
              window.GolfGame.ui.flashSkinsButton();
              window.GolfGame.ui.showCallout(
                `🩸 POINT DE COMPÉTENCE « ${unlockedSkill.title.toUpperCase()} » ! ${unlockedEye.name.toUpperCase()} DÉBLOQUÉS ! [K]`,
                unlockedEye.accent
              );
            }
          }
        }
      }
    }

    _spawnAllInitial() {
      // --- 4 Palets de Curling (vaincus en tapant dessus avec le Rodéo) ---
      this._addCurling('curl_rodeo', -36, 0.05, -40, 6.0, 0, 0xe63946);     // Arène Rodéo
      this._addCurling('curl_lanes', 0, 0, -68, 6.5, 0, 0xffb703);          // Arrivée Pistes Nord
      this._addCurling('curl_tower', -35, 4.5, 25, 2.2, 2.2, 0xe63946);     // Palier Tour
      this._addCurling('curl_glider', 59, 2.0, -49, 4.5, 0, 0xffb703);      // Plateau Planeur

      // --- 4 Boules de Billard (à éjecter hors de la plateforme / dans l'eau !) ---
      this._addBilliard('bill_8', -24, 0, 13, 8, '#161922', false);         // Place Tour (Boule 8 noire)
      this._addBilliard('bill_3', -66, 0.4, -7.5, 3, '#d62828', false);     // Île Driver (Boule 3 rouge)
      this._addBilliard('bill_9', 79, 0.25, -1.5, 9, '#f4a261', true);      // Île Trésor Lac (Boule 9 rayée)
      this._addBilliard('bill_2', 29.5, 10.5, -36, 2, '#1d4ed8', false);    // Promontoire Planeur (Boule 2 bleue)
    }

    _addCurling(id, x, y, z, patrolX, patrolZ, handleColor) {
      const mesh = buildCurlingMesh(handleColor);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);

      this.curlings.push({
        id,
        homeX: x,
        homeY: y,
        homeZ: z,
        x,
        y,
        z,
        patrolX,
        patrolZ,
        radius: 0.94,
        height: 1.05,
        mesh,
        defeated: false,
        phase: Math.random() * Math.PI * 2,
        hitCooldown: 0
      });
    }

    _addBilliard(id, x, y, z, number, colorHex, isStriped) {
      const { root, sphere, faceGroup, radius } = buildBilliardMesh(number, colorHex, isStriped);
      root.position.set(x, y + radius, z);
      this.scene.add(root);

      this.billiards.push({
        id,
        number,
        homePos: new THREE.Vector3(x, y + radius, z),
        pos: new THREE.Vector3(x, y + radius, z),
        vel: new THREE.Vector3(0, 0, 0),
        radius,
        root,
        sphere,
        faceGroup,
        defeated: false,
        grounded: false,
        hitCooldown: 0,
        stunTimer: 0
      });
    }

    getTotalCount() {
      return this.curlings.length + this.billiards.length;
    }

    getDefeatedCount() {
      let c = 0;
      for (let i = 0; i < this.curlings.length; i++) if (this.curlings[i].defeated) c++;
      for (let i = 0; i < this.billiards.length; i++) if (this.billiards[i].defeated) c++;
      return c;
    }

    respawnAll() {
      for (let i = 0; i < this.curlings.length; i++) {
        const e = this.curlings[i];
        e.defeated = false;
        e.x = e.homeX;
        e.y = e.homeY;
        e.z = e.homeZ;
        e.mesh.position.set(e.x, e.y, e.z);
        e.mesh.visible = true;
      }
      for (let i = 0; i < this.billiards.length; i++) {
        const b = this.billiards[i];
        b.defeated = false;
        b.pos.copy(b.homePos);
        b.vel.set(0, 0, 0);
        b.stunTimer = 0;
        b.root.position.copy(b.pos);
        b.root.visible = true;
      }
    }

    _defeatCurling(c) {
      if (c.defeated) return false;
      c.defeated = true;
      c.mesh.visible = false;
      const p = new THREE.Vector3(c.x, c.y + 0.5, c.z);
      this.particles.spawnBurst(p, {
        count: 24,
        color: [0x4c566a, 0x94a3b8, 0xe63946, 0xffd166],
        speedMin: 4,
        speedMax: 12,
        upBias: 8.5,
        size: 0.25,
        life: 0.75,
        gravity: 22,
        shape: 'box'
      });
      this.particles.spawnRing(new THREE.Vector3(c.x, c.y + 0.12, c.z), {
        color: 0x9b5de5,
        startScale: 0.5,
        endScale: 3.8,
        life: 0.45
      });
      window.GolfGame.sound.playCurlingShatter();
      if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.85, 0.55, 190);
      if (window.GolfGame.ui) {
        window.GolfGame.ui.showCallout(
          `💥 PALET DE CURLING ÉCRASÉ ! (${this.getDefeatedCount()}/${this.getTotalCount()})`,
          '#c77dff'
        );
      }
      this._checkAllEnemiesDefeated();
      return true;
    }

    _koBilliard(b, inWater = false) {
      if (b.defeated) return;
      b.defeated = true;
      b.root.visible = false;
      if (inWater) {
        this.particles.spawnWaterSkip(b.pos);
        window.GolfGame.sound.playWaterSplash();
      } else {
        this.particles.spawnConfetti(b.pos);
      }
      window.GolfGame.sound.playEnemyKO();
      if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.5, 0.6, 160);
      if (window.GolfGame.ui) {
        window.GolfGame.ui.showCallout(
          `🎱 BOULE N°${b.number} ÉJECTÉE DU NIVEAU ! (${this.getDefeatedCount()}/${this.getTotalCount()})`,
          '#2ee68a'
        );
      }
      this._checkAllEnemiesDefeated();
    }

    // Appelé quand le joueur déclenche son onde de choc Rodéo au sol !
    onRodeoShockwave(pos, radius) {
      // 1. Écrase les Palets de Curling dans le rayon de l'onde de choc
      for (let i = 0; i < this.curlings.length; i++) {
        const c = this.curlings[i];
        if (c.defeated) continue;
        const d = Math.hypot(pos.x - c.x, pos.z - c.z);
        const dy = Math.abs(pos.y - (c.y + 0.4));
        if (d <= radius + c.radius * 0.7 && dy < 2.2) {
          this._defeatCurling(c);
        }
      }

      // 2. Projette violemment les Boules de Billard proches vers l'extérieur !
      for (let i = 0; i < this.billiards.length; i++) {
        const b = this.billiards[i];
        if (b.defeated) continue;
        const dx = b.pos.x - pos.x;
        const dz = b.pos.z - pos.z;
        const dist = Math.hypot(dx, dz);
        const dy = Math.abs(b.pos.y - pos.y);
        if (dist <= radius + 1.5 && dy < 2.5) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          b.vel.set(nx * 20, 6.5, nz * 20);
          b.stunTimer = 0.9;
          window.GolfGame.sound.playBilliardClack(1.0);
        }
      }
    }

    update(dt, elapsed, player) {
      const pPos = player.pos;
      const pVel = player.vel;
      const pRad = window.GolfGame.CONFIG.physics.ballRadius;

      // Mise à jour de la cible Autolock (Boule de billard la plus proche dans l'axe)
      this.lockedBilliard = this.findLockTarget(pPos, player.facingDir, 16.5);
      if (this.lockedBilliard && player.orbitCam) {
        this.reticle.visible = true;
        this.reticle.position.copy(this.lockedBilliard.pos);
        this.reticle.lookAt(player.orbitCam.camera.position);
        const pulse = 1.0 + Math.sin(elapsed * 10) * 0.08;
        this.reticle.scale.setScalar(pulse);
        this.reticle.userData.outer.rotation.z = elapsed * 2.4;
        this.reticle.userData.inner.rotation.z = -elapsed * 3.2;
      } else {
        this.reticle.visible = false;
      }

      // --- 1. Mise à jour des Palets de Curling ---
      for (let i = 0; i < this.curlings.length; i++) {
        const c = this.curlings[i];
        if (c.defeated) continue;
        if (c.hitCooldown > 0) c.hitCooldown -= dt;

        // Glisse douce en patrouille
        const prevX = c.x;
        const prevZ = c.z;
        c.x = c.homeX + Math.sin(elapsed * 1.15 + c.phase) * c.patrolX;
        c.z = c.homeZ + Math.cos(elapsed * 1.15 + c.phase) * c.patrolZ;
        c.mesh.position.set(c.x, c.y, c.z);

        // Oriente les yeux vers la direction de glisse
        const vx = c.x - prevX;
        const vz = c.z - prevZ;
        if (vx * vx + vz * vz > 0.00001) {
          c.mesh.rotation.y = Math.atan2(vx, vz);
        }

        // Collision avec la balle du joueur
        const dx = pPos.x - c.x;
        const dz = pPos.z - c.z;
        const hDist = Math.hypot(dx, dz);
        const dy = pPos.y - c.y;

        if (hDist < c.radius + pRad && dy > -0.2 && dy < c.height + pRad + 0.25) {
          // Si le joueur attaque en Rodéo -> VICTOIRE sur le palet de curling !
          if (player.rodeoState === 'fall') {
            this._defeatCurling(c);
            player.rodeoState = 'none';
            player.clubViz.setRodeoPhase('rodeo_slam');
            player.vel.y = 12.5; // Petit rebond satisfaisant après l'écrasement !
            player.clubChargeAvailable = true;
            player.gliderFuel = window.GolfGame.CONFIG.glider.maxDuration;
            player.squash.set(1.4, 0.6, 1.4);
            player.orbitCam.addShake(0.45, 0.25);
            continue;
          }

          // Sinon : rebond solide + repoussement (indique d'utiliser le Rodéo)
          if (c.hitCooldown <= 0) {
            c.hitCooldown = 0.35;
            const nx = hDist > 0.01 ? dx / hDist : 1;
            const nz = hDist > 0.01 ? dz / hDist : 0;
            const push = (c.radius + pRad - hDist) + 0.15;
            pPos.x += nx * push;
            pPos.z += nz * push;
            pVel.x = nx * 10.5;
            pVel.z = nz * 10.5;
            pVel.y = Math.max(pVel.y, 4.5);
            window.GolfGame.sound.playBilliardClack(0.7);
            player.orbitCam.addShake(0.22, 0.15);
            if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(0.45, 0.3, 100);
            if (window.GolfGame.ui) {
              window.GolfGame.ui.showCallout('🥌 Solide ! Écrase ce palet avec le Maillet Rodéo [5 / C / B] !', '#ff9f1c');
            }
          }
        }
      }

      // --- 2. Mise à jour des Boules de Billard (physique complète + éjection !) ---
      for (let i = 0; i < this.billiards.length; i++) {
        const b = this.billiards[i];
        if (b.defeated) continue;
        if (b.hitCooldown > 0) b.hitCooldown -= dt;
        if (b.stunTimer > 0) b.stunTimer -= dt;

        // IA légère quand pas sonnée : roule doucement vers le joueur s'il est sur la même plateforme
        const toPlayerX = pPos.x - b.pos.x;
        const toPlayerZ = pPos.z - b.pos.z;
        const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);
        const sameHeight = Math.abs(pPos.y - b.pos.y) < 2.2;

        // Helper : vérifie si un point (tx, tz) reste bien sur la plateforme sûre de cette boule (hors vide et hors eau)
        const isSafeFloor = (tx, tz) => {
          if (this.world.getWaterAt(tx, tz)) return false;
          const gy = this.world.getShadowHeight(tx, b.homePos.y + 1.2, tz);
          return gy > b.homePos.y - b.radius - 1.0;
        };

        if (b.grounded) {
          if (b.stunTimer <= 0) {
            if (distToPlayer < 11.0 && distToPlayer > 0.5 && sameHeight) {
              const nx = toPlayerX / distToPlayer;
              const nz = toPlayerZ / distToPlayer;
              // Vérifie suffisamment loin devant (2.2m) pour ne jamais se jeter dans le vide
              if (isSafeFloor(b.pos.x + nx * 2.2, b.pos.z + nz * 2.2)) {
                b.vel.x += nx * 11.5 * dt;
                b.vel.z += nz * 11.5 * dt;
              } else {
                // Freine net au bord de la plateforme
                b.vel.x *= 0.8;
                b.vel.z *= 0.8;
              }
            } else {
              // Retourne doucement près de son point d'origine si le joueur est loin
              const hx = b.homePos.x - b.pos.x;
              const hz = b.homePos.z - b.pos.z;
              const hd = Math.hypot(hx, hz);
              if (hd > 1.2 && hd < 14) {
                const nx = hx / hd;
                const nz = hz / hd;
                if (isSafeFloor(b.pos.x + nx * 1.5, b.pos.z + nz * 1.5)) {
                  b.vel.x += nx * 6.0 * dt;
                  b.vel.z += nz * 6.0 * dt;
                }
              }
            }
          }

          // Plafond de vitesse d'IA + friction (faible quand sonnée pour bien glisser hors de la plateforme !)
          const fric = b.stunTimer > 0 ? 1.1 : 3.6;
          const hSpd = Math.hypot(b.vel.x, b.vel.z);
          if (b.stunTimer <= 0 && hSpd > 6.0) {
            const k = 6.0 / hSpd;
            b.vel.x *= k;
            b.vel.z *= k;
          } else if (hSpd > 0.05) {
            const drop = Math.max(0, hSpd - fric * dt) / hSpd;
            b.vel.x *= drop;
            b.vel.z *= drop;
          }
        }

        // Gravité
        b.vel.y -= 28.0 * dt;
        if (b.vel.y < -38) b.vel.y = -38;

        const prevX = b.pos.x;
        const prevZ = b.pos.z;

        // Garde-fou anti-suicide : quand la boule n'est PAS projetée par le joueur (stunTimer <= 0),
        // elle ne peut jamais franchir le bord de sa plateforme toute seule !
        if (b.grounded && b.stunTimer <= 0) {
          const margin = b.radius + 0.55;
          const nextX = b.pos.x + b.vel.x * dt;
          const nextZ = b.pos.z + b.vel.z * dt;
          const checkX = nextX + Math.sign(b.vel.x || 0) * margin;
          const checkZ = nextZ + Math.sign(b.vel.z || 0) * margin;

          if (!isSafeFloor(checkX, b.pos.z)) {
            b.vel.x = -b.vel.x * 0.45;
          }
          if (!isSafeFloor(b.pos.x, checkZ)) {
            b.vel.z = -b.vel.z * 0.45;
          }
          if (!isSafeFloor(checkX, checkZ)) {
            b.vel.x *= -0.35;
            b.vel.z *= -0.35;
          }
        }

        b.pos.addScaledVector(b.vel, dt);

        // Collisions avec le monde (plateformes)
        const res = this.world.resolveCollisions(b.pos, b.vel, b.radius, false, null);
        b.grounded = res.grounded;

        // Vérifie si la boule est éjectée dans l'EAU ou hors du niveau !
        const water = this.world.getWaterAt(b.pos.x, b.pos.z);
        if (water && b.pos.y - b.radius <= water.surfaceY + 0.1) {
          this._koBilliard(b, true);
          continue;
        }
        if (b.pos.y < -6.5) {
          this._koBilliard(b, false);
          continue;
        }

        // Collision élastique Balle du joueur <-> Boule de Billard !
        const dx = b.pos.x - pPos.x;
        const dy = b.pos.y - pPos.y;
        const dz = b.pos.z - pPos.z;
        const dist = Math.hypot(dx, dy, dz);
        const isDriverAttack = player.driverTrailTimer > 0;
        const minDist = b.radius + pRad + (isDriverAttack ? 0.28 : 0.08);

        if (dist < minDist && b.hitCooldown <= 0) {
          b.hitCooldown = 0.25;
          player.homingTarget = null;
          const hDist = Math.hypot(dx, dz);
          const nx = hDist > 0.01 ? dx / hDist : 1;
          const nz = hDist > 0.01 ? dz / hDist : 0;

          // Séparation propre des deux sphères
          const overlap = minDist - dist + 0.12;
          b.pos.x += nx * overlap * 0.65;
          b.pos.z += nz * overlap * 0.65;
          pPos.x -= nx * overlap * 0.35;
          pPos.z -= nz * overlap * 0.35;

          const playerHorizSpeed = Math.hypot(pVel.x, pVel.z);
          const isDriverHit = player.driverTrailTimer > 0;
          const isSprintHit = player.isSprinting;

          // Puissance d'éjection style carambolage de billard !
          let knockPower = Math.max(11.0, playerHorizSpeed * 1.5);
          let upPop = 3.0;
          if (isDriverHit) {
            knockPower = 29.0;
            upPop = 6.4;
          } else if (isSprintHit) {
            knockPower = Math.max(16.5, playerHorizSpeed * 1.6);
            upPop = 4.0;
          }

          b.vel.x = nx * knockPower;
          b.vel.z = nz * knockPower;
          b.vel.y = Math.max(b.vel.y, upPop);
          b.stunTimer = isDriverHit ? 1.5 : 0.9;

          // Même effet d'impact franc & sécurisé que sur un palet de curling :
          // stoppe l'élan vers le vide et fait rebondir proprement le joueur vers l'arrière !
          player.driverTrailTimer = 0;
          player.driverAirHoldTimer = 0;
          const recoil = isDriverHit ? 10.5 : 9.2;
          pVel.x = -nx * recoil;
          pVel.z = -nz * recoil;
          pVel.y = Math.max(pVel.y, 4.8);
          player.squash.set(1.36, 0.7, 1.36);

          const impactPt = new THREE.Vector3(
            (pPos.x + b.pos.x) * 0.5,
            (pPos.y + b.pos.y) * 0.5,
            (pPos.z + b.pos.z) * 0.5
          );
          window.GolfGame.sound.playBilliardClack(isDriverHit ? 1.4 : 0.95);
          this.particles.spawnRing(impactPt, {
            color: isDriverHit ? 0xff4d29 : 0xffd166,
            startScale: 0.35,
            endScale: isDriverHit ? 3.2 : 2.1,
            life: 0.3,
            normalAxis: 'forward',
            direction: new THREE.Vector3(nx, 0, nz)
          });
          this.particles.spawnBurst(impactPt, {
            count: isDriverHit ? 22 : 14,
            color: [0xffffff, 0xffd166, 0xff5a1f],
            speedMin: 3.5,
            speedMax: 10.5,
            upBias: 4.5,
            size: 0.16,
            life: 0.4
          });
          player.orbitCam.addShake(isDriverHit ? 0.42 : 0.25, 0.2);
          if (window.GolfGame.gamepad) window.GolfGame.gamepad.rumble(isDriverHit ? 0.85 : 0.5, 0.45, 140);
        }

        // Mise à jour visuelle (position + rotation de roulement réaliste + regard)
        b.root.position.copy(b.pos);
        const movedX = b.pos.x - prevX;
        const movedZ = b.pos.z - prevZ;
        const movedDist = Math.hypot(movedX, movedZ);
        if (movedDist > 0.0005) {
          const axis = new THREE.Vector3(movedZ / movedDist, 0, -movedX / movedDist).normalize();
          const q = new THREE.Quaternion().setFromAxisAngle(axis, movedDist / b.radius);
          b.sphere.quaternion.premultiply(q);
        }
        if (distToPlayer > 0.1) {
          b.faceGroup.rotation.y = Math.atan2(toPlayerX, toPlayerZ);
        }
      }
    }
  }

  window.GolfGame.EnemyManager = EnemyManager;
})();
