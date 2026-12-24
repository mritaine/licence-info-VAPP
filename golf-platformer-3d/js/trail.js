// Système de traînée 3D dynamique (ruban fluide face caméra) + 6 skins de traînée
(function () {
  window.GolfGame = window.GolfGame || {};

  const TRAIL_STORAGE_KEY = 'golf_explorer_trail_skin_v1';

  const TRAIL_CATALOG = [
    {
      id: 'classic',
      name: 'Tracé Pro',
      subtitle: 'Sillage aérien classique',
      description: 'Ruban blanc pur aux reflets bleu ciel façon trajectoire TV de tournoi de golf.',
      accent: '#7ee8fa',
      previewGradient: 'linear-gradient(135deg, #ffffff 0%, #bae6fd 50%, #38bdf8 100%)',
      icon: '💨'
    },
    {
      id: 'rainbow',
      name: 'Arc-en-Ciel',
      subtitle: 'Spectre chromatique fluide',
      description: 'Dégradé multicolore animé qui ondule derrière la balle avec des étincelles prismatiques.',
      accent: '#ff6b9d',
      previewGradient: 'linear-gradient(135deg, #ff3b30, #ff9500, #ffd60a, #34c759, #00d4ff, #af52de)',
      icon: '🌈'
    },
    {
      id: 'fire',
      name: 'Comète de Feu',
      subtitle: 'Sillage ardent & braises',
      description: 'Cœur jaune incandescent qui vire à l\'orange et au cramoisi en semant des braises.',
      accent: '#ff5a1f',
      previewGradient: 'linear-gradient(135deg, #fff3b0 0%, #ff9f1c 42%, #e63946 100%)',
      icon: '🔥'
    },
    {
      id: 'frost',
      name: 'Glace Polaire',
      subtitle: 'Givre & cristaux azur',
      description: 'Ruban glacé blanc-cyan scintillant accompagné de petits éclats de givre.',
      accent: '#67e8f9',
      previewGradient: 'linear-gradient(135deg, #ffffff 0%, #a5f3fc 45%, #0284c7 100%)',
      icon: '❄️'
    },
    {
      id: 'neon',
      name: 'Néon Cyber',
      subtitle: 'Onde synthwave électrique',
      description: 'Sillage futuriste rose néon et cyan électrique qui pulse au rythme de ta vitesse.',
      accent: '#f72585',
      previewGradient: 'linear-gradient(135deg, #00f5d4 0%, #7209b7 52%, #f72585 100%)',
      icon: '⚡'
    },
    {
      id: 'gold_dust',
      name: 'Poussière d\'Or',
      subtitle: 'Éclat doré royal',
      description: 'Ruban d\'or lumineux et paillettes champagne qui brillent sur tout le parcours.',
      accent: '#ffd166',
      previewGradient: 'linear-gradient(135deg, #fff8d6 0%, #ffd166 48%, #c78b00 100%)',
      icon: '✨'
    }
  ];

  class TrailManager {
    constructor(scene, particles) {
      this.scene = scene;
      this.particles = particles;
      this.catalog = TRAIL_CATALOG;
      this.equippedId = 'classic';
      this.listeners = [];
      this._loadState();

      this.maxPoints = 38;
      this.maxAge = 0.48;
      this.points = []; // [{ pos: Vector3, age: number }]
      this.sparkTimer = 0;

      // Géométrie ruban pré-allouée (2 sommets par point => (maxPoints - 1) * 2 triangles)
      const vertexCount = this.maxPoints * 2;
      this.positions = new Float32Array(vertexCount * 3);
      this.colors = new Float32Array(vertexCount * 3);
      const indices = [];
      for (let i = 0; i < this.maxPoints - 1; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }

      this.geometry = new THREE.BufferGeometry();
      this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
      this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
      this.geometry.setIndex(indices);
      this.geometry.setDrawRange(0, 0);

      this.material = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false
      });

      this.mesh = new THREE.Mesh(this.geometry, this.material);
      this.mesh.frustumCulled = false;
      this.scene.add(this.mesh);

      // Vecteurs temporaires réutilisés pour éviter le GC
      this._tangent = new THREE.Vector3();
      this._toCam = new THREE.Vector3();
      this._side = new THREE.Vector3();
      this._tmpColor = new THREE.Color();
    }

    _loadState() {
      try {
        const saved = localStorage.getItem(TRAIL_STORAGE_KEY);
        if (saved && TRAIL_CATALOG.some((t) => t.id === saved)) {
          this.equippedId = saved;
        }
      } catch (e) {}
    }

    _saveState() {
      try {
        localStorage.setItem(TRAIL_STORAGE_KEY, this.equippedId);
      } catch (e) {}
    }

    getMeta(id = this.equippedId) {
      return this.catalog.find((t) => t.id === id) || this.catalog[0];
    }

    equip(id) {
      if (!TRAIL_CATALOG.some((t) => t.id === id)) return false;
      this.equippedId = id;
      this._saveState();
      this.listeners.forEach((cb) => cb(this));
      return true;
    }

    onChange(cb) {
      this.listeners.push(cb);
    }

    clear() {
      this.points.length = 0;
      this.geometry.setDrawRange(0, 0);
    }

    _sampleSkinColor(t, elapsed, outColor) {
      // t = 0 près de la balle, t = 1 au bout de la traînée
      switch (this.equippedId) {
        case 'rainbow': {
          const hue = (t * 0.85 - elapsed * 0.55) % 1;
          outColor.setHSL(hue < 0 ? hue + 1 : hue, 0.95, 0.58);
          break;
        }
        case 'fire': {
          if (t < 0.35) {
            outColor.setRGB(1.0, THREE.MathUtils.lerp(0.95, 0.62, t / 0.35), THREE.MathUtils.lerp(0.65, 0.1, t / 0.35));
          } else {
            const k = (t - 0.35) / 0.65;
            outColor.setRGB(THREE.MathUtils.lerp(1.0, 0.72, k), THREE.MathUtils.lerp(0.62, 0.08, k), THREE.MathUtils.lerp(0.1, 0.06, k));
          }
          break;
        }
        case 'frost': {
          outColor.setRGB(
            THREE.MathUtils.lerp(0.96, 0.15, t),
            THREE.MathUtils.lerp(1.0, 0.72, t),
            1.0
          );
          break;
        }
        case 'neon': {
          const wave = 0.5 + 0.5 * Math.sin(t * 7.0 - elapsed * 9.0);
          outColor.setRGB(
            THREE.MathUtils.lerp(0.05, 0.98, wave),
            THREE.MathUtils.lerp(0.96, 0.15, wave),
            THREE.MathUtils.lerp(0.86, 0.58, wave)
          );
          break;
        }
        case 'gold_dust': {
          const glint = 0.85 + 0.15 * Math.sin(t * 10 - elapsed * 8);
          outColor.setRGB(
            1.0 * glint,
            THREE.MathUtils.lerp(0.93, 0.65, t) * glint,
            THREE.MathUtils.lerp(0.62, 0.12, t)
          );
          break;
        }
        case 'classic':
        default: {
          outColor.setRGB(
            THREE.MathUtils.lerp(1.0, 0.55, t),
            THREE.MathUtils.lerp(1.0, 0.86, t),
            1.0
          );
          break;
        }
      }
      return outColor;
    }

    _emitSparkle(ballPos, speed) {
      if (!this.particles || speed < 4.5) return;
      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * 0.55,
        (Math.random() - 0.5) * 0.45,
        (Math.random() - 0.5) * 0.55
      );
      const pos = ballPos.clone().add(offset);

      if (this.equippedId === 'fire') {
        this.particles.spawnTrailDot(pos, Math.random() > 0.4 ? 0xff6b2b : 0xffd166, 0.16, 0.34);
      } else if (this.equippedId === 'frost') {
        this.particles.spawnTrailDot(pos, Math.random() > 0.5 ? 0xffffff : 0x67e8f9, 0.13, 0.36);
      } else if (this.equippedId === 'rainbow') {
        const cols = [0xff3b30, 0xff9500, 0xffd60a, 0x34c759, 0x00d4ff, 0xaf52de];
        this.particles.spawnTrailDot(pos, cols[Math.floor(Math.random() * cols.length)], 0.14, 0.32);
      } else if (this.equippedId === 'neon') {
        this.particles.spawnTrailDot(pos, Math.random() > 0.5 ? 0xf72585 : 0x00f5d4, 0.14, 0.3);
      } else if (this.equippedId === 'gold_dust') {
        this.particles.spawnTrailDot(pos, Math.random() > 0.4 ? 0xffd166 : 0xfff8d6, 0.15, 0.38);
      }
    }

    update(dt, elapsed, ballPos, ballVel, camera) {
      const speed = ballVel.length();

      // Vieillit les points existants et supprime ceux trop anciens
      for (let i = this.points.length - 1; i >= 0; i--) {
        this.points[i].age += dt;
        if (this.points[i].age >= this.maxAge) {
          this.points.splice(i, 1);
        }
      }

      // Enregistre un nouveau point quand la balle bouge
      if (speed > 1.2) {
        if (this.points.length === 0) {
          this.points.unshift({ pos: ballPos.clone(), age: 0 });
        } else {
          const distSq = this.points[0].pos.distanceToSquared(ballPos);
          if (distSq >= 0.032) {
            this.points.unshift({ pos: ballPos.clone(), age: 0 });
            if (this.points.length > this.maxPoints) {
              this.points.pop();
            }
          } else {
            this.points[0].pos.copy(ballPos);
            this.points[0].age = 0;
          }
        }
      }

      // Petites particules d'accent pour les skins stylisés
      this.sparkTimer += dt;
      if (this.sparkTimer >= 0.055) {
        this.sparkTimer = 0;
        this._emitSparkle(ballPos, speed);
      }

      const count = this.points.length;
      if (count < 2 || !camera) {
        this.geometry.setDrawRange(0, 0);
        return;
      }

      // Largeur réactive à la vitesse (plus large en Driver / grand saut !)
      const baseHalfWidth = THREE.MathUtils.clamp(0.16 + speed * 0.008, 0.18, 0.34);
      const camPos = camera.position;

      for (let i = 0; i < count; i++) {
        const pt = this.points[i];
        const t = i / (count - 1);
        const ageRatio = Math.min(1, pt.age / this.maxAge);
        const taper = Math.max(0, (1 - t) * (1 - ageRatio * 0.85));
        const halfW = baseHalfWidth * Math.pow(taper, 0.85);

        // Tangente le long du ruban
        if (i === 0) {
          this._tangent.subVectors(pt.pos, this.points[1].pos);
        } else if (i === count - 1) {
          this._tangent.subVectors(this.points[i - 1].pos, pt.pos);
        } else {
          this._tangent.subVectors(this.points[i - 1].pos, this.points[i + 1].pos);
        }

        if (this._tangent.lengthSq() < 0.00001) {
          this._tangent.set(0, 0, -1);
        } else {
          this._tangent.normalize();
        }

        // Axe latéral perpendiculaire à la tangente et au vecteur caméra (billboard 3D parfait)
        this._toCam.subVectors(camPos, pt.pos).normalize();
        this._side.crossVectors(this._tangent, this._toCam);
        if (this._side.lengthSq() < 0.0001) {
          this._side.set(1, 0, 0);
        } else {
          this._side.normalize();
        }

        const vIdx = i * 2;
        const pOff = vIdx * 3;
        this.positions[pOff] = pt.pos.x + this._side.x * halfW;
        this.positions[pOff + 1] = pt.pos.y + this._side.y * halfW;
        this.positions[pOff + 2] = pt.pos.z + this._side.z * halfW;

        this.positions[pOff + 3] = pt.pos.x - this._side.x * halfW;
        this.positions[pOff + 4] = pt.pos.y - this._side.y * halfW;
        this.positions[pOff + 5] = pt.pos.z - this._side.z * halfW;

        // Couleur du skin
        this._sampleSkinColor(t, elapsed, this._tmpColor);
        const cOff = vIdx * 3;
        this.colors[cOff] = this._tmpColor.r;
        this.colors[cOff + 1] = this._tmpColor.g;
        this.colors[cOff + 2] = this._tmpColor.b;

        this.colors[cOff + 3] = this._tmpColor.r;
        this.colors[cOff + 4] = this._tmpColor.g;
        this.colors[cOff + 5] = this._tmpColor.b;
      }

      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
      this.geometry.setDrawRange(0, (count - 1) * 6);
    }
  }

  window.GolfGame.TrailManager = TrailManager;
})();
