// Système d'Yeux 3D pour la balle + Googly Eyes physiques + Points de Compétence (défis)
(function () {
  window.GolfGame = window.GolfGame || {};

  const EYE_STORAGE_KEY = 'golf_explorer_eyes_v1';

  const EYE_CATALOG = [
    {
      id: 'classic',
      name: 'Yeux Classiques',
      subtitle: 'Regard expressif',
      description: 'Deux grands yeux malicieux qui clignent naturellement et suivent la direction de la balle.',
      accent: '#7ee8fa',
      skillPointId: null,
      hint: 'Disponible dès le départ'
    },
    {
      id: 'googly',
      name: 'Googly Eyes',
      subtitle: 'Point de Compétence ⭐',
      description: 'Gros yeux en plastique à pupilles folles qui ballottent dans tous les sens à chaque saut et choc !',
      accent: '#ff6b9d',
      skillPointId: 'first_death',
      hint: 'Défi « Première Plongée ! » : Subis ta toute première mort (eau ou vide)'
    },
    {
      id: 'bloodshot',
      name: 'Yeux Ensanglantés',
      subtitle: 'Point de Compétence « Sanguinaire » 🩸',
      description: 'Yeux injectés de veines rouges au regard féroce et pupilles cramoisies qui tressaillent.',
      accent: '#ef233c',
      skillPointId: 'all_enemies',
      hint: 'Défi « Sanguinaire » : Élimine tous les ennemis du niveau (Curling & Billard)'
    }
  ];

  const SKILL_POINTS_CATALOG = [
    {
      id: 'first_death',
      title: 'Première Plongée !',
      desc: 'Mourir pour la première fois (eau ou vide)',
      points: 1,
      rewardEyeId: 'googly'
    },
    {
      id: 'all_enemies',
      title: 'Sanguinaire',
      desc: 'Éliminer tous les ennemis du niveau',
      points: 1,
      rewardEyeId: 'bloodshot'
    }
  ];

  function buildClassicEyes(ballRadius) {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.05 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111520, roughness: 0.18 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const leftEye = new THREE.Group();
    const rightEye = new THREE.Group();
    const pupils = [];

    [
      { grp: leftEye, x: -0.145 },
      { grp: rightEye, x: 0.145 }
    ].forEach(({ grp, x }) => {
      grp.position.set(x, 0.12, ballRadius * 0.84);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), whiteMat);
      sclera.scale.set(0.95, 1.15, 0.65);
      grp.add(sclera);

      const pupilWrap = new THREE.Group();
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), pupilMat);
      pupil.scale.set(1, 1.1, 0.6);
      pupil.position.set(0, 0, 0.058);
      pupilWrap.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), glintMat);
      glint.position.set(0.022, 0.026, 0.088);
      pupilWrap.add(glint);

      grp.add(pupilWrap);
      pupils.push(pupilWrap);
      g.add(grp);
    });

    g.userData = { leftEye, rightEye, pupils };
    return g;
  }

  function buildGooglyEyes(ballRadius) {
    const g = new THREE.Group();
    const backMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xdce6f2, roughness: 0.2, metalness: 0.2 });
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
      roughness: 0.05,
      metalness: 0.05,
      clearcoat: 1.0
    });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.25 });

    const pupils = [];

    [
      { x: -0.165, scale: 1.05 }, // Légère asymétrie comique !
      { x: 0.165, scale: 0.92 }
    ].forEach(({ x, scale }) => {
      const eye = new THREE.Group();
      eye.position.set(x, 0.13, ballRadius * 0.85);
      eye.scale.setScalar(scale);

      // Disque blanc arrière plat
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 18), backMat);
      back.rotation.x = Math.PI / 2;
      eye.add(back);

      // Rebord plastique
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.016, 8, 20), rimMat);
      rim.position.z = 0.015;
      eye.add(rim);

      // Pupille noire libre qui ballotte dedans !
      const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.026, 16), pupilMat);
      pupil.rotation.x = Math.PI / 2;
      pupil.position.set(0, 0, 0.032);
      eye.add(pupil);

      // Dôme transparent plastique par-dessus
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        domeMat
      );
      dome.rotation.x = Math.PI / 2;
      dome.scale.set(1, 1, 0.55);
      dome.position.z = 0.015;
      eye.add(dome);

      pupils.push({
        mesh: pupil,
        px: 0,
        py: 0,
        vx: 0,
        vy: 0,
        maxRad: 0.058
      });
      g.add(eye);
    });

    g.userData = { pupils };
    return g;
  }

  function createBloodshotScleraTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Fond blanc légèrement rosé / irrité sur les bords
    const rad = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
    rad.addColorStop(0, '#fff7f7');
    rad.addColorStop(0.55, '#ffe0e3');
    rad.addColorStop(1, '#d90429');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 256, 256);

    // Veines rouges sinueuses partant de l'extérieur vers le centre
    for (let v = 0; v < 22; v++) {
      const ang = (v / 22) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      let dist = 128;
      let a = ang;
      ctx.strokeStyle = v % 3 === 0 ? '#a4161a' : '#e5383b';
      ctx.lineWidth = 2.0 + Math.random() * 2.4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * dist, 128 + Math.sin(a) * dist);
      for (let s = 0; s < 5; s++) {
        dist -= 15 + Math.random() * 10;
        a += (Math.random() - 0.5) * 0.26;
        ctx.lineTo(128 + Math.cos(a) * Math.max(24, dist), 128 + Math.sin(a) * Math.max(24, dist));
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildBloodshotEyes(ballRadius) {
    const g = new THREE.Group();
    const scleraTex = createBloodshotScleraTexture();
    const scleraMat = new THREE.MeshStandardMaterial({
      map: scleraTex,
      roughness: 0.16,
      metalness: 0.05
    });
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0xd90429,
      emissive: 0xef233c,
      emissiveIntensity: 0.75,
      roughness: 0.2
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090408 });
    const browMat = new THREE.MeshStandardMaterial({ color: 0x1b0b12, roughness: 0.6 });

    const eyes = [];
    const pupils = [];

    [
      { x: -0.15, browRot: -0.32 },
      { x: 0.15, browRot: 0.32 }
    ].forEach(({ x, browRot }) => {
      const eye = new THREE.Group();
      eye.position.set(x, 0.125, ballRadius * 0.84);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), scleraMat);
      sclera.scale.set(1.0, 1.12, 0.68);
      eye.add(sclera);

      const pupilWrap = new THREE.Group();
      // Iris rouge lumineux + pupille serrée intense
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), irisMat);
      iris.scale.set(1, 1, 0.55);
      iris.position.set(0, 0, 0.068);
      pupilWrap.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), pupilMat);
      pupil.scale.set(1, 1, 0.5);
      pupil.position.set(0, 0, 0.088);
      pupilWrap.add(pupil);

      eye.add(pupilWrap);

      // Sourcil froncé féroce
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.042, 0.06), browMat);
      brow.position.set(0, 0.115, 0.06);
      brow.rotation.z = browRot;
      eye.add(brow);

      eyes.push(eye);
      pupils.push(pupilWrap);
      g.add(eye);
    });

    g.userData = { eyes, pupils };
    return g;
  }

  class EyeManager {
    constructor(ballRadius = 0.42) {
      this.ballRadius = ballRadius;
      this.catalog = EYE_CATALOG;
      this.skillCatalog = SKILL_POINTS_CATALOG;
      this.unlocked = new Set(['classic']);
      this.equippedId = 'classic';
      this.completedSkills = new Set();
      this.deathCount = 0;
      this.listeners = [];

      this._loadState();

      // Groupe racine monté sur ballGroup (suit la position, tourne face à facingDir)
      this.root = new THREE.Group();
      this.models = {
        classic: buildClassicEyes(ballRadius),
        googly: buildGooglyEyes(ballRadius),
        bloodshot: buildBloodshotEyes(ballRadius)
      };
      Object.values(this.models).forEach((m) => {
        m.visible = false;
        this.root.add(m);
      });

      this.currentYaw = Math.PI; // facing -Z au départ
      this.blinkTimer = 2.8;
      this.blinkProgress = 0;
      this.prevVel = new THREE.Vector3();

      this._syncVisibleModel();
    }

    _loadState() {
      try {
        const raw = localStorage.getItem(EYE_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.unlocked)) {
          parsed.unlocked.forEach((id) => this.unlocked.add(id));
        }
        if (parsed.equippedId && this.unlocked.has(parsed.equippedId)) {
          this.equippedId = parsed.equippedId;
        }
        if (Array.isArray(parsed.completedSkills)) {
          parsed.completedSkills.forEach((id) => this.completedSkills.add(id));
        }
        if (typeof parsed.deathCount === 'number') {
          this.deathCount = parsed.deathCount;
        }
      } catch (e) {}
    }

    _saveState() {
      try {
        localStorage.setItem(
          EYE_STORAGE_KEY,
          JSON.stringify({
            unlocked: Array.from(this.unlocked),
            equippedId: this.equippedId,
            completedSkills: Array.from(this.completedSkills),
            deathCount: this.deathCount
          })
        );
      } catch (e) {}
    }

    _syncVisibleModel() {
      Object.keys(this.models).forEach((k) => {
        this.models[k].visible = k === this.equippedId;
      });
    }

    getMeta(id = this.equippedId) {
      return this.catalog.find((e) => e.id === id) || this.catalog[0];
    }

    isUnlocked(id) {
      return this.unlocked.has(id);
    }

    getSkillPoints() {
      let pts = 0;
      this.skillCatalog.forEach((s) => {
        if (this.completedSkills.has(s.id)) pts += s.points;
      });
      return pts;
    }

    getTotalSkillPoints() {
      return this.skillCatalog.reduce((acc, s) => acc + s.points, 0);
    }

    equip(id) {
      if (!this.unlocked.has(id) || !this.models[id]) return false;
      this.equippedId = id;
      this._saveState();
      this._syncVisibleModel();
      this._notify();
      return true;
    }

    // Débloque un Point de Compétence générique et son skin d'yeux associé
    unlockSkill(skillId) {
      if (this.completedSkills.has(skillId)) {
        return { unlockedSkill: null, unlockedEye: null };
      }
      const skill = this.skillCatalog.find((s) => s.id === skillId);
      if (!skill) return { unlockedSkill: null, unlockedEye: null };

      this.completedSkills.add(skillId);
      if (skill.rewardEyeId) {
        this.unlocked.add(skill.rewardEyeId);
      }
      this._saveState();
      this._notify();
      return {
        unlockedSkill: skill,
        unlockedEye: skill.rewardEyeId ? this.getMeta(skill.rewardEyeId) : null
      };
    }

    // Appelé quand le joueur meurt (plouf dans l'eau ou chute dans le vide)
    recordDeath() {
      this.deathCount++;
      const res = this.unlockSkill('first_death');
      if (!res.unlockedSkill) {
        this._saveState();
        this._notify();
      }
      return res;
    }

    resetCollection() {
      this.unlocked = new Set(['classic']);
      this.equippedId = 'classic';
      this.completedSkills = new Set();
      this.deathCount = 0;
      this._saveState();
      this._syncVisibleModel();
      this._notify();
    }

    onChange(cb) {
      this.listeners.push(cb);
    }

    _notify() {
      this.listeners.forEach((cb) => cb(this));
    }

    update(dt, elapsed, ballVel, facingDir, squash, isRodeo = false) {
      // Oriente les yeux vers la direction de déplacement (+Z local = avant des yeux)
      if (facingDir && facingDir.lengthSq() > 0.001) {
        const targetYaw = Math.atan2(facingDir.x, facingDir.z);
        let diff = targetYaw - this.currentYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.currentYaw += diff * Math.min(1, dt * 14);
      }
      this.root.rotation.set(0, this.currentYaw, 0);

      // Suit subtilement le squash & stretch de la balle
      if (squash) {
        this.root.scale.set(
          THREE.MathUtils.lerp(1, squash.x, 0.55),
          THREE.MathUtils.lerp(1, squash.y, 0.55),
          THREE.MathUtils.lerp(1, squash.z, 0.55)
        );
      }

      if (this.equippedId === 'classic') {
        const data = this.models.classic.userData;
        // Clignement naturel périodique
        this.blinkTimer -= dt;
        if (this.blinkTimer <= 0) {
          this.blinkProgress = 1.0;
          this.blinkTimer = 2.6 + Math.random() * 2.8;
        }
        let eyeScaleY = 1.0;
        if (this.blinkProgress > 0) {
          this.blinkProgress = Math.max(0, this.blinkProgress - dt * 6.5);
          eyeScaleY = 1.0 - Math.sin(this.blinkProgress * Math.PI) * 0.88;
        }
        data.leftEye.scale.y = eyeScaleY;
        data.rightEye.scale.y = eyeScaleY;

        // Pupilles regardent légèrement vers le haut en saut ou vers le bas en Rodéo
        const lookY = isRodeo ? -0.025 : THREE.MathUtils.clamp(ballVel.y * 0.0022, -0.025, 0.025);
        data.pupils.forEach((p) => {
          p.position.y = THREE.MathUtils.lerp(p.position.y, lookY, Math.min(1, dt * 12));
        });
      } else if (this.equippedId === 'googly') {
        // Physique réelle de ballottement des Googly Eyes (inertie + gravité + rebond sur le bord !)
        const safeDt = Math.max(0.001, dt);
        const ax = (ballVel.x - this.prevVel.x) / safeDt;
        const ay = (ballVel.y - this.prevVel.y) / safeDt;
        const az = (ballVel.z - this.prevVel.z) / safeDt;

        // Projette l'accélération latérale dans le repère local des yeux
        const rightX = Math.cos(this.currentYaw);
        const rightZ = -Math.sin(this.currentYaw);
        const localSideAccel = ax * rightX + az * rightZ;
        const speed = ballVel.length();

        const pupils = this.models.googly.userData.pupils;
        pupils.forEach((p, idx) => {
          const jitter = (idx === 0 ? 1 : -1) * Math.sin(elapsed * 13 + idx * 2.1) * Math.min(0.4, speed * 0.03);
          // Forces : gravité vers le bas + inertie inverse de l'accélération + vibration au roulement
          p.vx += (-localSideAccel * 0.018 + jitter * 1.4) * dt;
          p.vy += (-0.55 - ay * 0.018 + Math.cos(elapsed * 16 + idx * 3.1) * Math.min(0.35, speed * 0.025)) * dt;

          // Amortissement doux
          const damp = Math.pow(0.18, dt);
          p.vx *= damp;
          p.vy *= damp;

          p.px += p.vx * dt;
          p.py += p.vy * dt;

          // Rebond élastique contre le bord circulaire du boîtier plastique !
          const dist = Math.hypot(p.px, p.py);
          if (dist > p.maxRad) {
            const nx = p.px / dist;
            const ny = p.py / dist;
            p.px = nx * p.maxRad;
            p.py = ny * p.maxRad;
            const vn = p.vx * nx + p.vy * ny;
            if (vn > 0) {
              p.vx -= 1.55 * vn * nx;
              p.vy -= 1.55 * vn * ny;
            }
          }

          p.mesh.position.x = p.px;
          p.mesh.position.y = p.py;
        });
      } else if (this.equippedId === 'bloodshot') {
        // Regard intense + petit tressaillement nerveux aléatoire
        const data = this.models.bloodshot.userData;
        const twitch = Math.sin(elapsed * 29) > 0.94 ? (Math.random() - 0.5) * 0.018 : 0;
        const lookY = isRodeo ? -0.022 : THREE.MathUtils.clamp(ballVel.y * 0.002, -0.02, 0.02);
        data.pupils.forEach((p, idx) => {
          p.position.x = twitch * (idx === 0 ? 1 : -1);
          p.position.y = THREE.MathUtils.lerp(p.position.y, lookY, Math.min(1, dt * 14));
        });
        data.eyes.forEach((e, idx) => {
          const pulse = 1.0 + (idx === 1 && Math.sin(elapsed * 7) > 0.92 ? 0.08 : 0);
          e.scale.setScalar(pulse);
        });
      }

      this.prevVel.copy(ballVel);
    }
  }

  window.GolfGame.EyeManager = EyeManager;
})();
