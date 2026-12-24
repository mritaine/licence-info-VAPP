// Système de particules 3D et d'ondes de choc / ricochets
(function () {
  window.GolfGame = window.GolfGame || {};

  class ParticleSystem {
    constructor(scene) {
      this.scene = scene;
      this.particles = [];
      this.rings = [];
      this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
      this.sphereGeo = new THREE.SphereGeometry(0.5, 6, 6);
      this.ringGeo = new THREE.RingGeometry(0.65, 1.0, 28);
    }

    spawnBurst(pos, options = {}) {
      const {
        count = 16,
        color = 0xffffff,
        speedMin = 3,
        speedMax = 9,
        upBias = 4,
        size = 0.16,
        life = 0.55,
        gravity = 18,
        shape = 'sphere'
      } = options;

      const geo = shape === 'box' ? this.boxGeo : this.sphereGeo;
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: Array.isArray(color) ? color[i % color.length] : color,
          transparent: true,
          opacity: 1
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        const s = size * (0.65 + Math.random() * 0.75);
        mesh.scale.setScalar(s);
        this.scene.add(mesh);

        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        const vel = new THREE.Vector3(
          Math.cos(angle) * speed,
          upBias * (0.5 + Math.random() * 0.9),
          Math.sin(angle) * speed
        );

        this.particles.push({
          mesh,
          vel,
          gravity,
          life,
          maxLife: life,
          baseScale: s,
          spin: new THREE.Vector3(
            (Math.random() - 0.5) * 8,
            (Math.random() - 0.5) * 8,
            (Math.random() - 0.5) * 8
          )
        });
      }
    }

    spawnTrailDot(pos, color, size = 0.24, life = 0.28) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.72
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(size);
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.4, (Math.random() - 0.5) * 0.5),
        gravity: 0,
        life,
        maxLife: life,
        baseScale: size,
        spin: new THREE.Vector3()
      });
    }

    spawnRing(pos, options = {}) {
      const {
        color = 0xffffff,
        startScale = 0.5,
        endScale = 4.0,
        life = 0.45,
        normalAxis = 'y', // 'y' horizontal sur le sol/eau, 'forward' vertical
        direction = null
      } = options;

      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.position.copy(pos);

      if (normalAxis === 'y') {
        mesh.rotation.x = -Math.PI / 2;
      } else if (direction) {
        mesh.lookAt(pos.clone().add(direction));
      }

      mesh.scale.setScalar(startScale);
      this.scene.add(mesh);

      this.rings.push({
        mesh,
        startScale,
        endScale,
        life,
        maxLife: life
      });
    }

    spawnWaterSkip(pos) {
      this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.05, pos.z), {
        color: 0xb8f3ff,
        startScale: 0.4,
        endScale: 3.4,
        life: 0.52
      });
      this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.07, pos.z), {
        color: 0x00d4ff,
        startScale: 0.2,
        endScale: 2.2,
        life: 0.36
      });
      this.spawnBurst(pos, {
        count: 16,
        color: [0xffffff, 0x7ae8ff, 0x00d4ff],
        speedMin: 2.5,
        speedMax: 7.5,
        upBias: 7.0,
        size: 0.16,
        life: 0.48,
        gravity: 20
      });
    }

    spawnSandBlast(pos, big = true) {
      this.spawnBurst(pos, {
        count: big ? 28 : 12,
        color: [0xf4dc98, 0xe8c468, 0xd4a449],
        speedMin: big ? 3.5 : 1.5,
        speedMax: big ? 11.0 : 5.0,
        upBias: big ? 10.5 : 4.5,
        size: big ? 0.22 : 0.14,
        life: big ? 0.7 : 0.42,
        gravity: 22,
        shape: 'box'
      });
      if (big) {
        this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.08, pos.z), {
          color: 0xffb703,
          startScale: 0.5,
          endScale: 4.0,
          life: 0.45
        });
      }
    }

    spawnRodeoImpact(pos, radius, terrainColor) {
      this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.08, pos.z), {
        color: 0x9b5de5,
        startScale: 0.6,
        endScale: radius * 1.25,
        life: 0.42
      });
      this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.12, pos.z), {
        color: 0xf15bb5,
        startScale: 0.3,
        endScale: radius * 0.85,
        life: 0.3
      });
      this.spawnBurst(pos, {
        count: 26,
        color: [0x9b5de5, 0xf15bb5, terrainColor || 0xffffff],
        speedMin: 5,
        speedMax: 13,
        upBias: 6.5,
        size: 0.22,
        life: 0.55,
        gravity: 22,
        shape: 'box'
      });
    }

    spawnConfetti(pos) {
      this.spawnBurst(pos, {
        count: 42,
        color: [0xff4d29, 0xffb703, 0x2ec4b6, 0x00d4ff, 0x9b5de5, 0xffffff],
        speedMin: 4,
        speedMax: 13,
        upBias: 14,
        size: 0.24,
        life: 1.4,
        gravity: 14,
        shape: 'box'
      });
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
          p.mesh.material.dispose();
          this.particles.splice(i, 1);
          continue;
        }
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.spin.x * dt;
        p.mesh.rotation.y += p.spin.y * dt;
        p.mesh.rotation.z += p.spin.z * dt;

        const t = p.life / p.maxLife;
        p.mesh.scale.setScalar(Math.max(0.001, p.baseScale * t));
        p.mesh.material.opacity = t;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.scene.remove(r.mesh);
          r.mesh.material.dispose();
          this.rings.splice(i, 1);
          continue;
        }
        const progress = 1 - r.life / r.maxLife;
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const s = r.startScale + (r.endScale - r.startScale) * easeOut;
        r.mesh.scale.setScalar(s);
        r.mesh.material.opacity = (1 - progress) * 0.85;
      }
    }
  }

  window.GolfGame.ParticleSystem = ParticleSystem;
})();
