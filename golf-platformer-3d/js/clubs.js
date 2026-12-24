// Modèles 3D des 5 clubs de golf + animations de swing dynamiques autour de la balle
(function () {
  window.GolfGame = window.GolfGame || {};

  function buildClubMesh(type) {
    const group = new THREE.Group();
    // Le pivot (0,0,0) est en haut du grip (l'axe du swing), la tête du club est en bas à y = -length
    const length = type === 'driver' ? 2.55 : type === 'rodeo' ? 2.35 : 2.15;

    const accentColors = {
      hydro: 0x00d4ff,
      sand: 0xffb703,
      lob: 0x2ec4b6,
      driver: 0xff4d29,
      rodeo: 0x9b5de5,
      putter: 0xffffff
    };
    const accent = accentColors[type] || 0xffffff;

    // Grip (poignée)
    const gripGeo = new THREE.CylinderGeometry(0.062, 0.052, 0.62, 10);
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.9 });
    const grip = new THREE.Mesh(gripGeo, gripMat);
    grip.position.y = -0.31;
    grip.userData.partRole = 'grip';
    group.add(grip);

    // Bague de couleur sur le grip
    const ringGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.08, 10);
    const accentMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.5
    });
    const gripRing = new THREE.Mesh(ringGeo, accentMat);
    gripRing.position.y = -0.62;
    gripRing.userData.partRole = 'accent';
    group.add(gripRing);

    // Manche (shaft)
    const shaftLen = length - 0.65;
    const shaftGeo = new THREE.CylinderGeometry(0.032, 0.026, shaftLen, 10);
    const shaftMat = new THREE.MeshStandardMaterial({
      color: type === 'driver' ? 0x2a2e38 : 0xdde5ed,
      metalness: 0.8,
      roughness: 0.22
    });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.y = -0.65 - shaftLen * 0.5;
    shaft.userData.partRole = 'metal';
    group.add(shaft);

    // Hosel (jonction manche-tête)
    const hoselGeo = new THREE.CylinderGeometry(0.042, 0.048, 0.16, 10);
    const hosel = new THREE.Mesh(hoselGeo, accentMat);
    hosel.position.y = -length + 0.06;
    hosel.userData.partRole = 'accent';
    group.add(hosel);

    // Tête de club spécifique par type
    const headGroup = new THREE.Group();
    headGroup.position.set(0, -length, 0);

    if (type === 'driver') {
      // Gros Driver aérodynamique carbone + bande feu
      const headGeo = new THREE.SphereGeometry(0.32, 14, 12);
      headGeo.scale(1.45, 0.85, 1.05);
      const headMat = new THREE.MeshStandardMaterial({ color: 0x1b1f27, metalness: 0.65, roughness: 0.2 });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(0.36, 0.04, 0.04);
      headGroup.add(head);

      const stripeGeo = new THREE.BoxGeometry(0.75, 0.1, 0.58);
      const stripe = new THREE.Mesh(stripeGeo, accentMat);
      stripe.position.set(0.38, 0.04, 0.04);
      headGroup.add(stripe);

      // Face titane brillante
      const faceGeo = new THREE.BoxGeometry(0.7, 0.34, 0.06);
      const faceMat = new THREE.MeshStandardMaterial({ color: 0xeaf2f8, metalness: 0.9, roughness: 0.15 });
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.position.set(0.36, 0.04, 0.34);
      headGroup.add(face);
    } else if (type === 'hydro') {
      // Fer Hydro profilé en lame hydrodynamique cyan
      const bladeGeo = new THREE.BoxGeometry(0.66, 0.28, 0.12);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd8f3ff, metalness: 0.88, roughness: 0.14 });
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.set(0.32, 0.02, 0);
      blade.rotation.x = -0.18; // angle rasant pour ricochet
      headGroup.add(blade);

      // Aileron hydro lumineux sous la semelle
      const finGeo = new THREE.BoxGeometry(0.72, 0.07, 0.24);
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(0.34, -0.12, 0);
      headGroup.add(fin);
    } else if (type === 'sand') {
      // Sand Wedge en laiton/or avec semelle large arrondie pour creuser le sable
      const wedgeGeo = new THREE.BoxGeometry(0.64, 0.34, 0.16);
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4b942, metalness: 0.78, roughness: 0.26 });
      const wedge = new THREE.Mesh(wedgeGeo, goldMat);
      wedge.position.set(0.3, 0.05, 0);
      wedge.rotation.x = -0.45; // fort loft ouvert pour pelleter
      headGroup.add(wedge);

      const soleGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.64, 12);
      soleGeo.rotateZ(Math.PI / 2);
      const sole = new THREE.Mesh(soleGeo, accentMat);
      sole.position.set(0.3, -0.1, 0.02);
      headGroup.add(sole);
    } else if (type === 'lob') {
      // Wedge Aérien léger chrome & émeraude avec fort loft
      const bladeGeo = new THREE.BoxGeometry(0.58, 0.32, 0.09);
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xeef8f6, metalness: 0.9, roughness: 0.12 });
      const blade = new THREE.Mesh(bladeGeo, chromeMat);
      blade.position.set(0.28, 0.04, 0);
      blade.rotation.x = -0.58;
      headGroup.add(blade);

      // Ailettes de vent émeraude
      const wingGeo = new THREE.ConeGeometry(0.14, 0.42, 6);
      wingGeo.rotateZ(-Math.PI / 2);
      const wing = new THREE.Mesh(wingGeo, accentMat);
      wing.position.set(0.56, 0.04, -0.06);
      headGroup.add(wing);
    } else if (type === 'rodeo') {
      // Maillet Rodéo massif (gros putter marteau violet + noyau lumineux)
      const malletGeo = new THREE.BoxGeometry(0.76, 0.42, 0.56);
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c1b47, metalness: 0.65, roughness: 0.3 });
      const mallet = new THREE.Mesh(malletGeo, darkMat);
      mallet.position.set(0.26, 0.0, 0);
      headGroup.add(mallet);

      const coreGeo = new THREE.BoxGeometry(0.82, 0.16, 0.62);
      const core = new THREE.Mesh(coreGeo, accentMat);
      core.position.set(0.26, 0.0, 0);
      headGroup.add(core);
    } else {
      // Putter / Chip léger pour le saut de base
      const putGeo = new THREE.BoxGeometry(0.54, 0.2, 0.16);
      const putMat = new THREE.MeshStandardMaterial({ color: 0xecf0f1, metalness: 0.82, roughness: 0.2 });
      const put = new THREE.Mesh(putGeo, putMat);
      put.position.set(0.25, 0, 0);
      headGroup.add(put);
    }

    // Aura lumineuse de swing (disque/arc transparent attaché près de la tête)
    const glowGeo = new THREE.TorusGeometry(0.45, 0.055, 8, 20, Math.PI * 1.1);
    const glowMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.65
    });
    const swingArc = new THREE.Mesh(glowGeo, glowMat);
    swingArc.position.set(0.32, 0, 0);
    swingArc.rotation.y = Math.PI / 2;
    swingArc.userData.partRole = 'arc';
    headGroup.add(swingArc);

    group.add(headGroup);
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.defaultMat = obj.material;
      }
    });
    group.userData = { length, swingArc, accent };
    return group;
  }

  class ClubVisualizer {
    constructor(scene) {
      this.scene = scene;
      this.root = new THREE.Group();
      this.scene.add(this.root);

      this.goldMaterials = {
        metal: new THREE.MeshStandardMaterial({
          color: 0xffd166,
          emissive: 0x996500,
          emissiveIntensity: 0.25,
          metalness: 0.94,
          roughness: 0.14
        }),
        accent: new THREE.MeshStandardMaterial({
          color: 0xfff0a6,
          emissive: 0xffb703,
          emissiveIntensity: 0.55,
          metalness: 0.9,
          roughness: 0.1
        }),
        grip: new THREE.MeshStandardMaterial({
          color: 0x2b1e12,
          roughness: 0.72,
          metalness: 0.15
        }),
        arc: new THREE.MeshBasicMaterial({
          color: 0xffe066,
          transparent: true,
          opacity: 0.78
        })
      };

      this.clubSkin = 'steel';
      this.clubs = {};
      ['hydro', 'sand', 'lob', 'driver', 'rodeo', 'putter'].forEach((id) => {
        const mesh = buildClubMesh(id);
        mesh.visible = false;
        this.root.add(mesh);
        this.clubs[id] = mesh;
      });

      this.active = null; // { id, timer, duration, yaw, mode, holdUntilRelease }
    }

    setClubSkin(skinId) {
      this.clubSkin = skinId === 'gold' ? 'gold' : 'steel';
      Object.values(this.clubs).forEach((clubGroup) => {
        clubGroup.traverse((obj) => {
          if (!obj.isMesh || !obj.userData.defaultMat) return;
          if (this.clubSkin === 'gold') {
            const role = obj.userData.partRole;
            if (role === 'grip') obj.material = this.goldMaterials.grip;
            else if (role === 'arc') obj.material = this.goldMaterials.arc;
            else if (role === 'accent') obj.material = this.goldMaterials.accent;
            else obj.material = this.goldMaterials.metal;
          } else {
            obj.material = obj.userData.defaultMat;
          }
        });
      });
    }

    trigger(id, ballPos, forwardDir, mode = 'swing') {
      // Cache les autres clubs
      Object.values(this.clubs).forEach((m) => (m.visible = false));
      const mesh = this.clubs[id];
      if (!mesh) return;

      mesh.visible = true;
      const yaw = Math.atan2(forwardDir.x, forwardDir.z);

      const durations = {
        putter: 0.26,
        lob: 0.34,
        hydro: 0.38,
        sand: 0.46,
        driver: 0.44,
        rodeo: 0.65
      };

      this.active = {
        id,
        mesh,
        timer: 0,
        duration: durations[id] || 0.38,
        yaw,
        mode, // 'swing' | 'rodeo_stall' | 'rodeo_slam'
        impactFired: false
      };

      this.update(0, ballPos);
    }

    setRodeoPhase(mode) {
      if (this.active && this.active.id === 'rodeo') {
        this.active.mode = mode;
        this.active.timer = 0;
        if (mode === 'rodeo_slam') {
          this.active.duration = 0.45;
        }
      }
    }

    update(dt, ballPos) {
      if (!this.active) return;

      const a = this.active;
      a.timer += dt;

      // Ne termine pas le club pendant le stall/chute rodéo avant impact
      if (a.mode !== 'rodeo_stall' && a.mode !== 'rodeo_fall' && a.timer >= a.duration) {
        a.mesh.visible = false;
        this.active = null;
        return;
      }

      const progress = Math.min(1, a.timer / a.duration);
      const mesh = a.mesh;
      const len = mesh.userData.length;

      // Orienter le repère du club selon la direction du tir
      this.root.position.copy(ballPos);
      this.root.rotation.set(0, a.yaw, 0);

      // Scale pop-in / fade-out
      let scale = 1;
      if (progress < 0.12) {
        scale = 0.3 + (progress / 0.12) * 0.7;
      } else if (a.mode === 'swing' && progress > 0.75) {
        scale = Math.max(0.01, 1 - (progress - 0.75) / 0.25);
      } else if (a.mode === 'rodeo_slam' && progress > 0.65) {
        scale = Math.max(0.01, 1 - (progress - 0.65) / 0.35);
      }
      mesh.scale.setScalar(scale);

      if (mesh.userData.swingArc) {
        mesh.userData.swingArc.visible = progress > 0.08 && progress < 0.72;
        mesh.userData.swingArc.material.opacity = Math.max(0, 0.75 * (1 - progress));
      }

      // Animations sur-mesure pour chaque club !
      if (a.id === 'driver') {
        // Grand swing horizontal surpuissant sur le côté
        const swingAngle = THREE.MathUtils.lerp(-1.95, 1.55, Math.min(1, progress * 1.45));
        mesh.position.set(-0.55, 1.85, 0.0);
        mesh.rotation.set(swingAngle, 0.15, -0.32);
      } else if (a.id === 'hydro') {
        // Swing rasant très bas, presque parallèle à l'eau (ricochet)
        const swingAngle = THREE.MathUtils.lerp(-1.65, 1.35, Math.min(1, progress * 1.55));
        mesh.position.set(-1.35, 0.85, 0.0);
        mesh.rotation.set(swingAngle * 0.65, -0.25, -0.95);
      } else if (a.id === 'sand') {
        // Swing plongeant vertical puis remontée explosive qui creuse le sable
        const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.35), 2.5);
        const swingAngle = THREE.MathUtils.lerp(-1.8, 1.45, ease);
        mesh.position.set(-0.42, 1.65, -0.15);
        mesh.rotation.set(swingAngle, 0, -0.15);
      } else if (a.id === 'lob') {
        // Apparaît sous la balle en plein air et la fouette vers le haut !
        const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.6), 3);
        const swingAngle = THREE.MathUtils.lerp(-1.35, 1.15, ease);
        mesh.position.set(-0.35, 1.35, 0.0);
        mesh.rotation.set(swingAngle, 0.1, -0.1);
      } else if (a.id === 'rodeo') {
        if (a.mode === 'rodeo_stall') {
          // Armement spectaculaire AU-DESSUS de la balle !
          const p = Math.min(1, a.timer / 0.16);
          mesh.position.set(-0.25, 2.55, -0.1);
          mesh.rotation.set(THREE.MathUtils.lerp(-0.4, -2.55, p), 0, 0);
        } else if (a.mode === 'rodeo_fall') {
          // Maillet écrasé sur le sommet de la balle en pleine descente !
          mesh.position.set(-0.25, 2.25, 0.0);
          mesh.rotation.set(-0.08, 0, 0);
        } else {
          // Impact au sol : suit la balle puis rebondit/disparaît
          mesh.position.set(-0.25, 2.15 - Math.sin(progress * Math.PI) * 0.25, 0.0);
          mesh.rotation.set(0.25 * progress, 0, 0);
        }
      } else {
        // Putter / saut de base : petit coup sec et propre
        const swingAngle = THREE.MathUtils.lerp(-0.95, 0.85, Math.min(1, progress * 1.7));
        mesh.position.set(-0.35, len - 0.2, 0.0);
        mesh.rotation.set(swingAngle, 0, -0.05);
      }
    }
  }

  window.GolfGame.ClubVisualizer = ClubVisualizer;
})();
