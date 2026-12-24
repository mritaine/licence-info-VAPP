// Bonus Planeur + 5 Skins 3D (Deltaplane, Feuille Zelda WW, Parachute, Jetpack, Propulseur)
(function () {
  window.GolfGame = window.GolfGame || {};

  const GLIDER_STORAGE_KEY = 'golf_explorer_glider_v2';

  const GLIDER_CATALOG = [
    {
      id: 'thruster',
      name: 'Propulseur',
      subtitle: 'Planeur de base · Turbines néon',
      description: 'Anneau turbo sci-fi et turbines vectorielles cyan inclus dès le départ pour stabiliser ton vol.',
      accent: '#00d4ff',
      icon: '🛸',
      cost: 0
    },
    {
      id: 'parachute',
      name: 'Parachute',
      subtitle: 'Coupole classique à suspentes',
      description: 'Dôme rayé rouge, blanc et or suspendu par des filins qui oscille doucement dans le courant d\'air.',
      accent: '#ffb703',
      icon: '🪂',
      cost: 1
    },
    {
      id: 'hangglider',
      name: 'Deltaplane',
      subtitle: 'Aile delta aérodynamique',
      description: 'Grande aile delta rouge & blanche montée sur mâts carbone qui s\'incline dans les virages.',
      accent: '#ff4d29',
      icon: '🔺',
      cost: 1
    },
    {
      id: 'leaf',
      name: 'Feuille Mojo',
      subtitle: 'Style Zelda Wind Waker',
      description: 'Grande feuille forestière émeraude tenue par sa tige au-dessus de la balle, semant des feuilles lumineuses.',
      accent: '#52e05c',
      icon: '🍃',
      cost: 1
    },
    {
      id: 'jetpack',
      name: 'Jetpack',
      subtitle: 'Double réacteur dorsal',
      description: 'Deux cylindres propulseurs chromés dans le dos de la balle avec flammes de réacteur incandescentes.',
      accent: '#ff9f1c',
      icon: '🚀',
      cost: 2
    }
  ];

  // --- Construction des 5 modèles 3D ---
  function buildHangGlider() {
    const g = new THREE.Group();

    // Aile delta (triangle extrudé)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 1.35);
    wingShape.lineTo(2.05, -0.75);
    wingShape.lineTo(0, -0.25);
    wingShape.lineTo(-2.05, -0.75);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.06, bevelEnabled: false });
    wingGeo.rotateX(-Math.PI / 2);
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.45, side: THREE.DoubleSide });
    const wing = new THREE.Mesh(wingGeo, sailMat);
    wing.position.set(0, 1.40, 0.15);
    wing.castShadow = true;
    g.add(wing);

    // Bandes racing rouges sur l'aile
    const stripeShape = new THREE.Shape();
    stripeShape.moveTo(0, 1.15);
    stripeShape.lineTo(1.5, -0.45);
    stripeShape.lineTo(1.1, -0.35);
    stripeShape.lineTo(0, 0.68);
    stripeShape.lineTo(-1.1, -0.35);
    stripeShape.lineTo(-1.5, -0.45);
    stripeShape.closePath();
    const stripeGeo = new THREE.ShapeGeometry(stripeShape);
    stripeGeo.rotateX(-Math.PI / 2);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xff4d29, roughness: 0.35, side: THREE.DoubleSide });
    const stripeTop = new THREE.Mesh(stripeGeo, redMat);
    stripeTop.position.set(0, 1.47, 0.15);
    g.add(stripeTop);

    // Structure de mâts en carbone reliant la balle à l'aile
    const strutMat = new THREE.MeshStandardMaterial({ color: 0x222834, metalness: 0.7, roughness: 0.3 });
    [-0.55, 0.55].forEach((x) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.32, 8), strutMat);
      strut.position.set(x * 0.5, 0.85, 0.0);
      strut.rotation.z = x > 0 ? -0.34 : 0.34;
      g.add(strut);
    });

    // Barre horizontale de contrôle
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), strutMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.52, 0.0);
    g.add(bar);

    return g;
  }

  function buildZeldaLeaf() {
    const g = new THREE.Group();

    // Grande feuille stylisée façon Wind Waker (forme lobée organique)
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -1.05);
    leafShape.bezierCurveTo(0.95, -1.1, 1.65, -0.35, 1.55, 0.45);
    leafShape.bezierCurveTo(1.45, 1.15, 0.65, 1.45, 0, 1.68);
    leafShape.bezierCurveTo(-0.65, 1.45, -1.45, 1.15, -1.55, 0.45);
    leafShape.bezierCurveTo(-1.65, -0.35, -0.95, -1.1, 0, -1.05);

    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.03,
      bevelSegments: 2
    });
    leafGeo.rotateX(-Math.PI / 2);

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x38c94e,
      emissive: 0x165e22,
      emissiveIntensity: 0.28,
      roughness: 0.55
    });
    const leafMesh = new THREE.Mesh(leafGeo, leafMat);
    leafMesh.position.set(0, 1.46, 0.15);
    leafMesh.castShadow = true;
    g.add(leafMesh);

    // Nervure centrale + nervures latérales lumineuses
    const veinMat = new THREE.MeshStandardMaterial({ color: 0xb5f56e, roughness: 0.4 });
    const midVein = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 2.35), veinMat);
    midVein.position.set(0, 1.51, -0.15);
    g.add(midVein);

    [-0.72, -0.15, 0.45].forEach((zOff, idx) => {
      const len = 0.66 + idx * 0.22;
      [-1, 1].forEach((side) => {
        const v = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.07), veinMat);
        v.position.set(side * len * 0.48, 1.51, zOff);
        v.rotation.y = side * 0.42;
        g.add(v);
      });
    });

    // Tige recourbée reliant la balle à la base de la feuille
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x76502c, roughness: 0.85 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.25, 8), stemMat);
    stem.position.set(0, 0.92, 0.28);
    stem.rotation.x = -0.28;
    g.add(stem);

    g.userData.leafMesh = leafMesh;
    return g;
  }

  function buildParachute() {
    const g = new THREE.Group();

    // Coupole rayée (hémisphère composé de 8 panneaux alternés rouge / blanc / or)
    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(0, 2.05, 0);
    const panelColors = [0xe63946, 0xf8f9fa, 0xffb703, 0xf8f9fa];
    const segCount = 8;
    const slice = (Math.PI * 2) / segCount;

    for (let i = 0; i < segCount; i++) {
      const geo = new THREE.SphereGeometry(1.55, 8, 10, i * slice, slice, 0, Math.PI * 0.52);
      const mat = new THREE.MeshStandardMaterial({
        color: panelColors[i % panelColors.length],
        roughness: 0.6,
        side: THREE.DoubleSide
      });
      const panel = new THREE.Mesh(geo, mat);
      panel.castShadow = true;
      canopyGroup.add(panel);
    }
    canopyGroup.scale.set(1.0, 0.72, 1.0);
    g.add(canopyGroup);

    // 6 suspentes fines reliant la coupole à un anneau au-dessus de la balle
    const cordMat = new THREE.MeshBasicMaterial({ color: 0xe6eef5 });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const topX = Math.cos(ang) * 1.38;
      const topZ = Math.sin(ang) * 1.38;
      const start = new THREE.Vector3(0, 0.42, 0);
      const end = new THREE.Vector3(topX, 2.05, topZ);
      const dist = start.distanceTo(end);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, dist, 5), cordMat);
      cord.position.copy(start).add(end).multiplyScalar(0.5);
      cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
      g.add(cord);
    }

    // Anneau harnais
    const harness = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.035, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x2b303c, metalness: 0.7, roughness: 0.3 })
    );
    harness.rotation.x = Math.PI / 2;
    harness.position.y = 0.44;
    g.add(harness);

    return g;
  }

  function buildJetpack() {
    const g = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ec, metalness: 0.82, roughness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x222732, metalness: 0.6, roughness: 0.35 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xff6b2b, roughness: 0.35, metalness: 0.3 });

    // Harnais dorsal derrière la balle (+Z local car forward est -Z)
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 0.16), darkMat);
    plate.position.set(0, 0.08, 0.46);
    g.add(plate);

    const flames = [];
    [-0.28, 0.28].forEach((x) => {
      // Réservoir cylindrique
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.78, 12), metalMat);
      tank.position.set(x, 0.12, 0.62);
      tank.castShadow = true;
      g.add(tank);

      // Dôme supérieur orange
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), accentMat);
      cap.position.set(x, 0.5, 0.62);
      g.add(cap);

      // Tuyère noire
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.18, 10), darkMat);
      nozzle.position.set(x, -0.34, 0.62);
      g.add(nozzle);

      // Cône de flamme animé
      const flameMat = new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.9
      });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.68, 10), flameMat);
      flame.rotation.x = Math.PI;
      flame.position.set(x, -0.74, 0.62);
      g.add(flame);

      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.42, 8),
        new THREE.MeshBasicMaterial({ color: 0x90f1ff })
      );
      core.rotation.x = Math.PI;
      core.position.set(x, -0.62, 0.62);
      g.add(core);

      flames.push(flame, core);
    });

    g.userData.flames = flames;
    return g;
  }

  function buildThruster() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a2232, metalness: 0.72, roughness: 0.25 });
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0x00d4ff,
      emissive: 0x00d4ff,
      emissiveIntensity: 0.9,
      roughness: 0.2
    });

    // Anneau stabilisateur autour de la balle
    const mainRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 10, 28), bodyMat);
    mainRing.rotation.x = Math.PI / 2;
    g.add(mainRing);

    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.032, 8, 28), neonMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.05;
    g.add(glowRing);

    // 2 turbines latérales orientées vers le bas-arrière avec hélices rotatives
    const rotors = [];
    const plumes = [];
    [-0.98, 0.98].forEach((x) => {
      const pod = new THREE.Group();
      pod.position.set(x, 0.05, 0.06);
      pod.rotation.x = 0.22;

      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.34, 16, 1, true), bodyMat);
      pod.add(shroud);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 18), neonMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.16;
      pod.add(rim);

      // Rotor (hélice interne)
      const rotor = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.08), neonMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.46), neonMat);
      rotor.add(b1, b2);
      pod.add(rotor);
      rotors.push(rotor);

      // Flux plasma vers le bas
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.72, 10),
        new THREE.MeshBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.72 })
      );
      plume.rotation.x = Math.PI;
      plume.position.y = -0.52;
      pod.add(plume);
      plumes.push(plume);

      g.add(pod);
    });

    // Petites ailettes arrière
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.55), neonMat);
    fin.position.set(0, 0.22, 0.78);
    g.add(fin);

    g.userData.rotors = rotors;
    g.userData.plumes = plumes;
    return g;
  }

  class GliderManager {
    constructor(scene, particles) {
      this.scene = scene;
      this.particles = particles;
      this.catalog = GLIDER_CATALOG;
      this.unlocked = new Set(['thruster']);
      this.equippedId = 'thruster';
      this.listeners = [];
      this._loadState();

      this.root = new THREE.Group();
      this.root.visible = false;
      this.scene.add(this.root);

      this.models = {
        hangglider: buildHangGlider(),
        leaf: buildZeldaLeaf(),
        parachute: buildParachute(),
        jetpack: buildJetpack(),
        thruster: buildThruster()
      };
      Object.values(this.models).forEach((m) => {
        m.visible = false;
        this.root.add(m);
      });

      this.deployAnim = 0; // 0 = replié, 1 = déployé
      this.currentYaw = 0;
      this.bankAngle = 0;
      this.fxTimer = 0;
      this._syncVisibleModel();
    }

    _loadState() {
      try {
        const raw = localStorage.getItem(GLIDER_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.unlocked)) {
          parsed.unlocked.forEach((id) => this.unlocked.add(id));
        }
        if (parsed.equippedId && this.unlocked.has(parsed.equippedId)) {
          this.equippedId = parsed.equippedId;
        }
      } catch (e) {}
    }

    _saveState() {
      try {
        localStorage.setItem(
          GLIDER_STORAGE_KEY,
          JSON.stringify({
            unlocked: Array.from(this.unlocked),
            equippedId: this.equippedId
          })
        );
      } catch (e) {}
    }

    getMeta(id = this.equippedId) {
      return this.catalog.find((g) => g.id === id) || this.catalog[0];
    }

    isUnlocked(id) {
      return this.unlocked.has(id);
    }

    buyAndEquip(id, skinManager) {
      const meta = this.getMeta(id);
      if (!meta || this.unlocked.has(id)) return false;
      if (!skinManager || !skinManager.spendGoldTees(meta.cost)) return false;
      this.unlocked.add(id);
      this.equippedId = id;
      this._saveState();
      this._syncVisibleModel();
      this.listeners.forEach((cb) => cb(this));
      return true;
    }

    equip(id) {
      if (!this.models[id] || !this.unlocked.has(id)) return false;
      this.equippedId = id;
      this._saveState();
      this._syncVisibleModel();
      this.listeners.forEach((cb) => cb(this));
      return true;
    }

    resetUnlocked() {
      this.unlocked = new Set(['thruster']);
      this.equippedId = 'thruster';
      this._saveState();
      this._syncVisibleModel();
      this.listeners.forEach((cb) => cb(this));
    }

    onChange(cb) {
      this.listeners.push(cb);
    }

    _syncVisibleModel() {
      Object.keys(this.models).forEach((k) => {
        this.models[k].visible = k === this.equippedId;
      });
    }

    update(dt, elapsed, isGliding, ballPos, facingDir, inputVec) {
      const targetScale = isGliding ? 1 : 0;
      this.deployAnim += (targetScale - this.deployAnim) * Math.min(1, dt * (isGliding ? 15 : 18));

      if (this.deployAnim < 0.02) {
        this.root.visible = false;
        return;
      }

      this.root.visible = true;
      this.root.position.copy(ballPos);
      this.root.scale.setScalar(this.deployAnim);

      // Orientation fluide vers la direction de vol (-Z local = avant)
      const targetYaw = Math.atan2(-facingDir.x, -facingDir.z);
      let diff = targetYaw - this.currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.currentYaw += diff * Math.min(1, dt * 10);

      // Inclinaison latérale (bank) dans les virages
      const right = new THREE.Vector3(Math.cos(this.currentYaw), 0, -Math.sin(this.currentYaw));
      const lateral = inputVec ? inputVec.dot(right) : 0;
      const targetBank = -lateral * (this.equippedId === 'parachute' ? 0.24 : 0.42);
      this.bankAngle += (targetBank - this.bankAngle) * Math.min(1, dt * 8);

      const sway = this.equippedId === 'parachute' ? Math.sin(elapsed * 3.8) * 0.08 : 0;
      this.root.rotation.set(0.08, this.currentYaw, this.bankAngle + sway);

      // Animations spécifiques par skin de planeur
      const m = this.models[this.equippedId];
      if (this.equippedId === 'leaf' && m.userData.leafMesh) {
        m.userData.leafMesh.rotation.z = Math.sin(elapsed * 6.5) * 0.09;
      } else if (this.equippedId === 'jetpack' && m.userData.flames) {
        m.userData.flames.forEach((f, idx) => {
          f.scale.y = 0.78 + Math.sin(elapsed * 35 + idx * 1.5) * 0.28;
        });
      } else if (this.equippedId === 'thruster' && m.userData.rotors) {
        m.userData.rotors.forEach((r) => (r.rotation.y += dt * 26));
        m.userData.plumes.forEach((p, idx) => {
          p.scale.y = 0.8 + Math.sin(elapsed * 28 + idx) * 0.25;
        });
      }

      // Particules thématiques pendant le vol plané
      if (isGliding && this.particles) {
        this.fxTimer += dt;
        if (this.fxTimer >= 0.06) {
          this.fxTimer = 0;
          if (this.equippedId === 'jetpack') {
            this.particles.spawnTrailDot(
              new THREE.Vector3(ballPos.x, ballPos.y - 0.5, ballPos.z),
              Math.random() > 0.4 ? 0xff7b00 : 0xffd166,
              0.24,
              0.3
            );
          } else if (this.equippedId === 'thruster') {
            this.particles.spawnTrailDot(
              new THREE.Vector3(ballPos.x, ballPos.y - 0.4, ballPos.z),
              0x00e5ff,
              0.2,
              0.25
            );
          } else if (this.equippedId === 'leaf') {
            const p = ballPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.0, (Math.random() - 0.5) * 1.5));
            this.particles.spawnTrailDot(p, Math.random() > 0.5 ? 0x62f26e : 0xc7f976, 0.16, 0.45);
          } else if (this.equippedId === 'hangglider') {
            this.particles.spawnTrailDot(
              new THREE.Vector3(ballPos.x, ballPos.y + 1.35, ballPos.z),
              0xffffff,
              0.12,
              0.22
            );
          }
        }
      }
    }
  }

  window.GolfGame.GliderManager = GliderManager;
})();
