// Construction du parc de test 3D : 5 terrains, zones dédiées aux 5 clubs, cibles Rodéo & collisions
(function () {
  window.GolfGame = window.GolfGame || {};

  class TestWorld {
    constructor(scene, skinManager) {
      this.scene = scene;
      this.skinManager = skinManager;
      this.boxes = [];      // { minX, maxX, minY, maxY, minZ, maxZ, terrain }
      this.ramps = [];      // { minX, maxX, minZ, maxZ, baseY, topY, axis, dir, terrain }
      this.waters = [];     // { minX, maxX, minZ, maxZ, surfaceY, bottomY, mesh }
      this.rodeoPads = [];  // { x, y, z, radius, mesh, capMesh, pressAnim, launchVel, isGoal, label }
      this.skinCollectibles = []; // Conservé vide pour rétrocompatibilité (remplacé par npcBalls)
      this.woodCrates = []; // { cx, cy, cz, w, h, d, minX, maxX, minY, maxY, minZ, maxZ, mesh, broken }
      this.ironTees = [];   // { id, x, y, z, baseY, group, collected }
      this.goldTees = [];   // 5 Tees en Or par monde (monnaie boutique planeurs)
      this.npcBalls = [];   // PNJ balles à sauver (blanches + certaines avec skins déblocables)
      this.exitPortal = null;
      this.shopNpc = null;  // PNJ Quille de bowling marchande de skins
      this.helpZones = [];  // { id, minX, maxX, minY, maxY, minZ, maxZ, icon, title, text, color }
      this.checkpoints = []; // { id, x, y, z, label, yaw, radius, ringMat, crystalMesh, crystalMat, state }
      this.activeCheckpoint = null;
      this.flags = [];      // Drapeaux animés au vent
      this.rings = [];      // Anneaux flottants d'objectifs
      this.clouds = [];
      this.waterTextures = [];

      this.woodCrateMat = new THREE.MeshStandardMaterial({
        map: window.GolfGame.Textures.createWoodCrateTexture(),
        roughness: 0.85,
        metalness: 0.05
      });

      this._buildEnvironment();
      this._buildHub();
      this._buildTerrainLanes();
      this._buildWaterLake();
      this._buildSandBunker();
      this._buildDriverAndTower();
      this._buildGliderZone();
      this._buildRodeoZone();
      this._buildWoodCrates();
      this._buildIronTees();
      this._buildGoldTees();
      this._buildNpcBalls();
      this._buildExitPortal();
      this._buildShopKeeper();
      this._buildHelpZones();
      this._buildCheckpoints();
      this._buildScenery();
    }

    // --- Helpers de construction ---
    addBox(cx, topY, cz, w, h, d, terrain = 'fairway', opts = {}) {
      const mat = opts.material || window.GolfGame.Textures.createTerrainMaterial(terrain, w, d);
      const sideMat = new THREE.MeshStandardMaterial({
        color: terrain === 'sand' ? 0xc7a75e : terrain === 'rough' ? 0x204718 : 0x5d4b3a,
        roughness: 0.92
      });

      const geo = new THREE.BoxGeometry(w, h, d);
      const materials = [sideMat, sideMat, mat, sideMat, sideMat, sideMat];
      const mesh = new THREE.Mesh(geo, materials);
      mesh.position.set(cx, topY - h * 0.5, cz);
      mesh.receiveShadow = true;
      mesh.castShadow = opts.castShadow !== false;
      this.scene.add(mesh);

      const box = {
        minX: cx - w * 0.5,
        maxX: cx + w * 0.5,
        minY: topY - h,
        maxY: topY,
        minZ: cz - d * 0.5,
        maxZ: cz + d * 0.5,
        terrain,
        mesh
      };
      this.boxes.push(box);

      // Touffes d'herbe décoratives sur le Rough
      if (terrain === 'rough' && !opts.noTufts) {
        this._scatterRoughTufts(box);
      }

      return box;
    }

    addRamp(minX, maxX, minZ, maxZ, baseY, topY, axis, dir, terrain = 'fairway') {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const rise = topY - baseY;

      // Crée un prisme triangulaire extrudé proprement
      const shape = new THREE.Shape();
      if (axis === 'x') {
        if (dir === 1) {
          shape.moveTo(0, 0);
          shape.lineTo(w, 0);
          shape.lineTo(w, rise);
          shape.closePath();
        } else {
          shape.moveTo(0, 0);
          shape.lineTo(w, 0);
          shape.lineTo(0, rise);
          shape.closePath();
        }
        const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
        const mat = window.GolfGame.Textures.createTerrainMaterial(terrain, w, d);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(minX, baseY, minZ);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        this.scene.add(mesh);
      } else {
        // axis === 'z'
        if (dir === 1) {
          shape.moveTo(0, 0);
          shape.lineTo(d, 0);
          shape.lineTo(d, rise);
          shape.closePath();
        } else {
          shape.moveTo(0, 0);
          shape.lineTo(d, 0);
          shape.lineTo(0, rise);
          shape.closePath();
        }
        const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
        geo.rotateY(-Math.PI / 2);
        const mat = window.GolfGame.Textures.createTerrainMaterial(terrain, w, d);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(maxX, baseY, minZ);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        this.scene.add(mesh);
      }

      this.ramps.push({ minX, maxX, minZ, maxZ, baseY, topY, axis, dir, terrain });
    }

    addWater(cx, surfaceY, cz, w, d, bottomY = -3.0) {
      // Fond sableux sous l'eau
      const bedGeo = new THREE.BoxGeometry(w, 0.5, d);
      const bedMat = new THREE.MeshStandardMaterial({ color: 0x165b78, roughness: 0.95 });
      const bed = new THREE.Mesh(bedGeo, bedMat);
      bed.position.set(cx, bottomY - 0.25, cz);
      bed.receiveShadow = true;
      this.scene.add(bed);

      // Surface d'eau semi-transparente animée
      const waterMat = window.GolfGame.Textures.createTerrainMaterial('water', w, d);
      if (waterMat.map) this.waterTextures.push(waterMat.map);
      const surfGeo = new THREE.PlaneGeometry(w, d);
      surfGeo.rotateX(-Math.PI / 2);
      const surf = new THREE.Mesh(surfGeo, waterMat);
      surf.position.set(cx, surfaceY, cz);
      surf.receiveShadow = true;
      this.scene.add(surf);

      this.waters.push({
        minX: cx - w * 0.5,
        maxX: cx + w * 0.5,
        minZ: cz - d * 0.5,
        maxZ: cz + d * 0.5,
        surfaceY,
        bottomY,
        mesh: surf
      });
    }

    addRodeoPad(x, y, z, launchVel = 21.0, isGoal = false) {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      // Socle métallique
      const baseGeo = new THREE.CylinderGeometry(1.75, 1.95, 0.24, 24);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x262936, metalness: 0.6, roughness: 0.35 });
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.12;
      base.receiveShadow = true;
      group.add(base);

      // Bouton supérieur violet / doré
      const capGeo = new THREE.CylinderGeometry(1.45, 1.55, 0.28, 24);
      const capColor = isGoal ? 0xffbe0b : 0x9b5de5;
      const capMat = new THREE.MeshStandardMaterial({
        color: capColor,
        emissive: capColor,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.25
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.34;
      cap.castShadow = true;
      group.add(cap);

      // Anneau cible blanc
      const ringGeo = new THREE.RingGeometry(0.65, 0.92, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.15;
      cap.add(ring);

      this.scene.add(group);
      this.rodeoPads.push({
        x,
        y,
        z,
        radius: 1.85,
        group,
        capMesh: cap,
        pressAnim: 0,
        launchVel,
        isGoal
      });
    }

    addGolfFlag(x, y, z, color = 0xe63946, height = 4.2) {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      // Trou de golf (cup)
      const cupGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.04, 18);
      const cupMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.9 });
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.y = 0.02;
      group.add(cup);

      // Mât
      const poleGeo = new THREE.CylinderGeometry(0.055, 0.065, height, 10);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, metalness: 0.4, roughness: 0.3 });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = height * 0.5;
      pole.castShadow = true;
      group.add(pole);

      // Fanion triangulaire
      const flagShape = new THREE.Shape();
      flagShape.moveTo(0, 0);
      flagShape.lineTo(1.45, -0.38);
      flagShape.lineTo(0, -0.85);
      flagShape.closePath();
      const flagGeo = new THREE.ShapeGeometry(flagShape);
      const flagMat = new THREE.MeshStandardMaterial({
        color,
        side: THREE.DoubleSide,
        roughness: 0.5
      });
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(0.05, height - 0.12, 0);
      flag.castShadow = true;
      group.add(flag);

      this.scene.add(group);
      this.flags.push({ mesh: flag, phase: Math.random() * Math.PI * 2 });
    }

    addFloatingRing(x, y, z, color = 0x00d4ff, rotY = Math.PI / 2, radius = 1.65) {
      const geo = new THREE.TorusGeometry(radius, 0.14, 10, 28);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.4
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      this.scene.add(mesh);
      this.rings.push({ mesh, baseY: y, phase: Math.random() * Math.PI * 2 });
    }

    addSignPost(x, y, z, label, colorHex) {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      // Poteau bois
      const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 2.3, 8);
      const postMat = new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.9 });
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.y = 1.15;
      post.castShadow = true;
      group.add(post);

      // Panneau avec texte Canvas
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 160;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#141a24';
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 498, 146);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px system-ui, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 256, 82);

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const boardGeo = new THREE.BoxGeometry(3.4, 1.05, 0.16);
      const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
      const sideMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.7 });
      const board = new THREE.Mesh(boardGeo, [sideMat, sideMat, sideMat, sideMat, boardMat, boardMat]);
      board.position.y = 2.4;
      board.castShadow = true;
      group.add(board);

      this.scene.add(group);
      return group;
    }

    _scatterRoughTufts(box) {
      const tuftGeo = new THREE.ConeGeometry(0.18, 0.52, 5);
      const tuftMat = new THREE.MeshStandardMaterial({ color: 0x225219, roughness: 0.95 });
      const area = (box.maxX - box.minX) * (box.maxZ - box.minZ);
      const count = Math.min(45, Math.floor(area / 6.5));
      for (let i = 0; i < count; i++) {
        const tx = box.minX + 0.6 + Math.random() * Math.max(0.1, box.maxX - box.minX - 1.2);
        const tz = box.minZ + 0.6 + Math.random() * Math.max(0.1, box.maxZ - box.minZ - 1.2);
        const mesh = new THREE.Mesh(tuftGeo, tuftMat);
        mesh.position.set(tx, box.maxY + 0.22, tz);
        mesh.rotation.y = Math.random() * Math.PI;
        mesh.scale.setScalar(0.8 + Math.random() * 0.6);
        this.scene.add(mesh);
      }
    }

    _buildEnvironment() {
      // Ciel lumineux stylisé + brume douce à l'horizon
      this.scene.background = new THREE.Color(0x8bd6ff);
      this.scene.fog = new THREE.FogExp2(0xa5dfff, 0.0042);

      // Nuages low-poly qui dérivent doucement
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
      for (let i = 0; i < 14; i++) {
        const g = new THREE.Group();
        const puffs = 3 + (i % 3);
        for (let p = 0; p < puffs; p++) {
          const r = 2.2 + Math.random() * 2.2;
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), cloudMat);
          m.position.set((p - 1) * 2.6, Math.random() * 1.1, (Math.random() - 0.5) * 1.8);
          m.scale.y = 0.58;
          g.add(m);
        }
        g.position.set(
          (Math.random() - 0.5) * 190,
          26 + Math.random() * 16,
          (Math.random() - 0.5) * 190
        );
        this.scene.add(g);
        this.clouds.push({ group: g, speed: 0.6 + Math.random() * 0.9 });
      }
    }

    // 1. Place Centrale (Fairway)
    _buildHub() {
      this.addBox(0, 0, 0, 32, 4, 32, 'fairway');

      // Petit tapis de départ (Tee Box Green)
      this.addBox(0, 0.06, 0, 5, 0.12, 5, 'green', { castShadow: false });

      // Panneaux directionnels vers les 4 grands pôles de test
      const sNorth = this.addSignPost(0, 0, -14.5, '↑ PISTES TERRAINS', '#6ce048');
      sNorth.rotation.y = 0;

      const sEast = this.addSignPost(14.5, 0, 0, '→ LAC RICOCHETS (1)', '#00d4ff');
      sEast.rotation.y = -Math.PI / 2;

      const sSouth = this.addSignPost(0, 0, 14.5, '↓ FOSSE SABLE (2)', '#ffb703');
      sSouth.rotation.y = Math.PI;

      const sWest = this.addSignPost(-14.5, 0, -4, '← DRIVER & TOUR', '#ff4d29');
      sWest.rotation.y = Math.PI / 2;

      const sNE = this.addSignPost(12.5, 0, -13.5, '↗ ZONE PLANEUR', '#00d4ff');
      sNE.rotation.y = -Math.PI / 4;

      const sNW = this.addSignPost(-12.5, 0, -13.5, '↖ ARÈNE RODÉO', '#9b5de5');
      sNW.rotation.y = Math.PI / 4;

      // Drapeau central repère
      this.addGolfFlag(-8, 0, 8, 0xe63946, 4.0);
    }

    // 2. NORD : 4 Pistes parallèles pour comparer Green / Fairway / Rough / Sable
    _buildTerrainLanes() {
      const laneLen = 48;
      const laneZ = -16 - laneLen * 0.5; // -40

      this.addBox(-10.5, 0, laneZ, 7, 4, laneLen, 'green');
      this.addBox(-3.5, 0, laneZ, 7, 4, laneLen, 'fairway');
      this.addBox(3.5, 0, laneZ, 7, 4, laneLen, 'rough');
      this.addBox(10.5, 0, laneZ, 7, 4, laneLen, 'sand');

      // Plateforme d'arrivée Nord (Green) + Cible Rodéo
      this.addBox(0, 0, -70, 30, 4, 12, 'green');
      this.addGolfFlag(-10.5, 0, -71, 0x6ce048, 3.8);
      this.addGolfFlag(10.5, 0, -71, 0xffb703, 3.8);
      this.addRodeoPad(0, 0, -70, 20.0, false);

      // Bornes de distance tous les 12m
      const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.3, 8);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
      for (let z = -24; z >= -60; z -= 12) {
        [-14.2, 14.2].forEach((x) => {
          const p = new THREE.Mesh(poleGeo, poleMat);
          p.position.set(x, 0.65, z);
          p.castShadow = true;
          this.scene.add(p);
        });
      }
    }

    // 3. EST : Lac aux Ricochets (Test Fer Hydro + Combos)
    _buildWaterLake() {
      // Piste d'élan Green vers le lac
      this.addBox(12, 0.05, 0, 8, 0.1, 7, 'green', { castShadow: false });
      // Ponton de lancement
      this.addBox(18.5, 0.0, 0, 5, 4, 9, 'fairway');

      // Grand lac turquoise (x: 21..75, z: -20..20)
      this.addWater(48, -0.35, 0, 56, 42, -3.0);

      // Bordures rocheuses/fairway au nord et sud du lac
      this.addBox(48, 0.4, -22, 58, 4.4, 4, 'rough');
      this.addBox(48, 0.4, 22, 58, 4.4, 4, 'rough');

      // Îles relais dans le lac
      this.addBox(36, 0.15, -10, 7, 3.5, 7, 'fairway');
      this.addBox(50, 0.2, 10, 7, 3.5, 7, 'green');

      // Grande île trésor de l'autre côté du lac (x: 72..86)
      this.addBox(80, 0.25, 0, 14, 4, 18, 'green');
      this.addGolfFlag(82, 0.25, 0, 0x00d4ff, 5.0);
      this.addRodeoPad(76, 0.25, 0, 22.0, false);

      // Anneaux flottants d'alignement pour les ricochets sur l'eau !
      this.addFloatingRing(30, 1.5, 0, 0x00d4ff, Math.PI / 2);
      this.addFloatingRing(44, 1.7, 0, 0x00d4ff, Math.PI / 2);
      this.addFloatingRing(58, 1.7, 0, 0x00d4ff, Math.PI / 2);
    }

    // 4. SUD : Fosse aux Bunkers profonds (Test Sand Wedge)
    _buildSandBunker() {
      // Plancher sable profond à y = -2.2 (jointif avec le hub à z = 16)
      this.addBox(0, -2.2, 31.5, 32, 3, 31, 'sand');

      // Rampe d'entrée douce en sable depuis le hub
      this.addRamp(-6, 6, 16, 21, -2.2, 0, 'z', -1, 'sand');

      // Rebords hauts autour du bunker : impossibles à franchir avec un saut normal depuis le sable,
      // mais super fun à franchir avec le Sand Wedge (touche 2 / E) !
      // Plateforme Sud-Ouest (hauteur +3.8m depuis le sable)
      this.addBox(-11, 1.6, 50, 14, 6, 10, 'fairway');
      this.addGolfFlag(-11, 1.6, 51, 0xffb703, 4.0);

      // Plateforme Sud-Est encore plus haute (+4.8m depuis le sable)
      this.addBox(11, 2.6, 50, 14, 7, 10, 'green');
      this.addRodeoPad(11, 2.6, 50, 22.0, false);

      // Jonction centrale au fond du bunker pour fermer l'arène
      this.addBox(0, 1.6, 50, 8, 6, 10, 'rough');

      // Îlot de sable surélevé au centre du bunker pour tester des rebonds/sauts enchaînés
      this.addBox(0, -0.8, 34, 8, 2.5, 8, 'sand');
      this.addFloatingRing(0, 3.6, 34, 0xffb703, 0, 1.8);

      // Mur latéral Est en Rough + rampe de sortie de secours à l'Ouest
      this.addBox(18, 0.8, 32, 4, 5, 30, 'rough');
      this.addBox(-18, 0.8, 32, 4, 5, 30, 'fairway');
    }

    // 5. OUEST : Rampe Driver Turbo + Tour de Plateformes (Double Saut & Rodéo)
    _buildDriverAndTower() {
      // --- Piste Driver Turbo ---
      this.addBox(-25, 0, -6, 18, 4, 9, 'green');
      // Rampe de lancement vers l'Ouest (monte de 0 à 1.8m)
      this.addRamp(-39, -34, -10.5, -1.5, 0, 1.8, 'x', -1, 'green');

      // Anneaux turbo en plein air au-dessus du gouffre
      this.addFloatingRing(-44, 3.6, -6, 0xff4d29, Math.PI / 2, 2.0);
      this.addFloatingRing(-52, 3.2, -6, 0xff4d29, Math.PI / 2, 2.0);

      // Canal d'eau au fond du gouffre (pour aussi pouvoir tenter des ricochets de secours !)
      this.addWater(-48, -2.2, -6, 20, 24, -4.5);

      // Grande île d'atterrissage Driver à l'Ouest (-74..-57)
      this.addBox(-66, 0.4, -6, 18, 4.5, 16, 'green');
      this.addGolfFlag(-70, 0.4, -6, 0xff4d29, 4.8);
      this.addRodeoPad(-62, 0.4, -6, 23.0, false);

      // --- Tour des Plateformes (Double Saut + Rodéo) au Sud-Ouest ---
      // Base au sol avec 1er Tremplin Rodéo
      this.addBox(-24, 0, 11, 14, 4, 14, 'fairway');
      this.addRodeoPad(-24, 0, 11, 21.5, false);

      // Plateformes ascendantes
      this.addBox(-34, 2.2, 16, 7, 1.4, 7, 'fairway');
      this.addBox(-35, 4.5, 25, 8, 1.4, 8, 'green');
      this.addRodeoPad(-35, 4.5, 25, 22.0, false);

      this.addBox(-25, 6.8, 28, 7, 1.4, 7, 'fairway');
      this.addBox(-19, 9.2, 22, 7, 1.4, 7, 'green');

      // SOMMET : Grande plateforme finale avec Drapeau Or & Pad Victoire Rodéo !
      this.addBox(-28, 11.4, 16, 10, 1.6, 10, 'green');
      this.addGolfFlag(-30.5, 11.4, 14.5, 0xffbe0b, 5.5);
      this.addRodeoPad(-26.5, 11.4, 17.5, 16.0, true);
    }

    // 6. NORD-EST : Zone d'Apprentissage du Planage (Falaise + Vol guidé par Tees)
    _buildGliderZone() {
      // Passerelle depuis le coin Nord-Est du Hub
      this.addBox(19, 0, -21, 10, 4, 12, 'fairway');
      // Base avec Tremplin Rodéo + escalier de plateformes pour monter facilement au promontoire
      this.addBox(24, 0, -28, 10, 4, 10, 'fairway');
      this.addRodeoPad(24, 0, -28, 25.0, false);

      // Marches alternatives (accès sans Rodéo)
      this.addBox(18, 2.6, -32, 5.5, 1.4, 5.5, 'green');
      this.addBox(18, 5.4, -39, 5.5, 1.4, 5.5, 'fairway');
      this.addBox(23, 8.0, -43, 6.0, 1.4, 6.0, 'green');

      // Promontoire de lancement du Planeur (y = 10.5)
      this.addBox(28, 10.5, -36, 12, 2.0, 12, 'green');
      this.addGolfFlag(24, 10.5, -32, 0x00d4ff, 4.2);

      // Anneaux aériens qui guident le vol plané vers le Nord-Est
      this.addFloatingRing(37, 9.2, -39, 0x52e05c, -Math.PI / 3, 2.1);
      this.addFloatingRing(45, 7.2, -43, 0x52e05c, -Math.PI / 3, 2.1);
      this.addFloatingRing(52, 5.2, -46, 0x52e05c, -Math.PI / 3, 2.1);

      // Îlot relais intermédiaire optionnel (si on plane trop bas)
      this.addBox(45, 4.2, -43, 6, 1.4, 6, 'fairway');

      // Grande plateforme d'atterrissage du Planeur (y = 2.0)
      this.addBox(59, 2.0, -49, 16, 4.0, 16, 'green');
      this.addGolfFlag(63, 2.0, -52, 0x52e05c, 5.0);
      // Tremplin de retour vers le promontoire
      this.addRodeoPad(55, 2.0, -45, 23.0, false);
    }

    // 7. NORD-OUEST : Zone d'Apprentissage du Rodéo (Arène + Caisses bois + Tremplin caché)
    _buildRodeoZone() {
      // Passerelle d'accès depuis le coin Nord-Ouest du Hub
      this.addBox(-19, 0, -21, 10, 4, 12, 'fairway');

      // Grande Arène d'apprentissage Rodéo
      this.addBox(-36, 0, -38, 32, 4, 28, 'fairway');
      // Zone centrale Green pour rebonds propres
      this.addBox(-36, 0.05, -38, 22, 0.1, 18, 'green', { castShadow: false });

      // Petits blocs de saut pour prendre facilement de la hauteur avant un Rodéo
      this.addBox(-26, 1.4, -32, 4.5, 1.4, 4.5, 'fairway');
      this.addBox(-26, 2.8, -38, 4.5, 2.8, 4.5, 'green');

      // Tremplin Rodéo caché SOUS une caisse en bois au coin (-42, 0, -42)
      this.addRodeoPad(-42, 0, -42, 22.0, false);

      // Balcon supérieur de l'arène accessible via le tremplin Rodéo
      this.addBox(-44, 6.2, -32, 10, 1.6, 10, 'green');
      this.addGolfFlag(-47, 6.2, -29, 0x9b5de5, 4.5);
    }

    // --- Caisses en bois destructibles (Rodéo & Driver Turbo) ---
    addWoodCrate(cx, bottomY, cz, size = 1.9) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), this.woodCrateMat);
      mesh.position.set(cx, bottomY + size * 0.5, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const crate = {
        cx,
        cy: bottomY + size * 0.5,
        cz,
        w: size,
        h: size,
        d: size,
        minX: cx - size * 0.5,
        maxX: cx + size * 0.5,
        minY: bottomY,
        maxY: bottomY + size,
        minZ: cz - size * 0.5,
        maxZ: cz + size * 0.5,
        mesh,
        broken: false
      };
      this.woodCrates.push(crate);
      return crate;
    }

    _buildWoodCrates() {
      // 1. Arène Rodéo (Nord-Ouest) : pyramide de caisses + caisse sur le tremplin + rangée d'entraînement
      this.addWoodCrate(-32.0, 0.05, -34.0, 1.9);
      this.addWoodCrate(-34.2, 0.05, -34.0, 1.9);
      this.addWoodCrate(-33.1, 1.95, -34.0, 1.9); // empilée au-dessus (cache un Tee !)
      this.addWoodCrate(-42.0, 0.52, -42.0, 2.0); // couvre le Tremplin Rodéo !
      this.addWoodCrate(-29.0, 0.05, -44.0, 1.9);
      this.addWoodCrate(-31.2, 0.05, -44.0, 1.9);
      this.addWoodCrate(-33.4, 0.05, -44.0, 1.9);

      // 2. Piste Driver (Ouest) : barricade de bois à pulvériser en plein turbo !
      this.addWoodCrate(-29.0, 0, -8.1, 2.0);
      this.addWoodCrate(-29.0, 0, -6.0, 2.0);
      this.addWoodCrate(-29.0, 0, -3.9, 2.0);

      // 3. Île d'atterrissage Driver : mur de caisses protégeant un Tee
      this.addWoodCrate(-60.0, 0.4, -8.1, 2.0);
      this.addWoodCrate(-60.0, 0.4, -6.0, 2.0);
      this.addWoodCrate(-60.0, 0.4, -3.9, 2.0);

      // 4. Quelques caisses bonus à l'arrivée des Pistes Nord
      this.addWoodCrate(-4.5, 0, -69.0, 1.8);
      this.addWoodCrate(4.5, 0, -69.0, 1.8);
    }

    destroyCrate(crate, particles) {
      if (!crate || crate.broken) return false;
      crate.broken = true;
      crate.mesh.visible = false;
      if (particles) {
        particles.spawnBurst(new THREE.Vector3(crate.cx, crate.cy, crate.cz), {
          count: 18,
          color: [0xb8814a, 0x8b5a2b, 0x633c18, 0xdfb27c],
          speedMin: 4,
          speedMax: 11,
          upBias: 7.5,
          size: 0.28,
          life: 0.72,
          gravity: 22,
          shape: 'box'
        });
      }
      window.GolfGame.sound.playWoodBreak();
      return true;
    }

    destroyCratesInRadius(pos, radius, particles) {
      let brokenCount = 0;
      for (let i = 0; i < this.woodCrates.length; i++) {
        const c = this.woodCrates[i];
        if (c.broken) continue;
        const dx = pos.x - c.cx;
        const dy = pos.y - c.cy;
        const dz = pos.z - c.cz;
        const reach = radius + c.w * 0.65;
        if (dx * dx + dy * dy + dz * dz <= reach * reach) {
          if (this.destroyCrate(c, particles)) brokenCount++;
        }
      }
      return brokenCount;
    }

    respawnWoodCrates() {
      for (let i = 0; i < this.woodCrates.length; i++) {
        this.woodCrates[i].broken = false;
        this.woodCrates[i].mesh.visible = true;
      }
    }

    // --- Collectibles : 24 Petits Tees en Fer (guide visuel -> débloque le skin Clubs en Or) ---
    addIronTee(id, x, y, z) {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      const ironMat = new THREE.MeshStandardMaterial({
        color: 0xdce6f2,
        emissive: 0x3b4d63,
        emissiveIntensity: 0.35,
        metalness: 0.92,
        roughness: 0.16
      });
      const glintMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.6
      });

      // Pointe inférieure du tee
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 10), ironMat);
      tip.rotation.x = Math.PI;
      tip.position.y = -0.34;
      group.add(tip);

      // Tige du tee
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.44, 10), ironMat);
      stem.position.y = 0.02;
      stem.castShadow = true;
      group.add(stem);

      // Coupelle supérieure évasée du tee
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.09, 0.16, 12), ironMat);
      cup.position.y = 0.30;
      cup.castShadow = true;
      group.add(cup);

      // Petit anneau d'éclat discret pour la lisibilité en plein air
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 18), glintMat);
      halo.position.y = 0.05;
      group.add(halo);

      // Légère inclinaison stylisée
      group.rotation.z = 0.18;

      this.scene.add(group);
      this.ironTees.push({
        id,
        x,
        y,
        z,
        baseY: y,
        group,
        halo,
        collected: false
      });
    }

    _buildIronTees() {
      const coords = [
        // Pistes Nord — guide sur la piste Green (3)
        [-10.5, 1.0, -24],
        [-10.5, 1.0, -38],
        [-10.5, 1.0, -52],

        // Lac aux Ricochets (Est) — trajectoire Fer Hydro (4)
        [28, 1.25, 0],
        [40, 1.55, 0],
        [52, 1.55, 0],
        [65, 1.55, 0],

        // Fosse aux Bunkers (Sud) — arc d'éjection Sand Wedge (3)
        [0, 0.25, 34],
        [-5.5, 2.8, 41],
        [-11, 2.8, 47],

        // Rampe Driver & Gouffre (Ouest) — à travers les caisses & anneaux (4)
        [-29, 2.5, -6],
        [-43, 3.6, -6],
        [-51, 3.2, -6],
        [-60, 2.9, -6],

        // Tour Double Saut (Sud-Ouest) — guide d'ascension (3)
        [-34, 3.3, 16],
        [-25, 7.9, 28],
        [-19, 10.3, 22],

        // Zone d'Apprentissage du Planage (Nord-Est) — courbe de vol 3s (4)
        [37, 9.2, -39],
        [45, 7.2, -43],
        [52, 5.2, -46],
        [58, 3.2, -48],

        // Arène d'Apprentissage Rodéo (Nord-Ouest) — caisses & balcon (3)
        [-33.1, 4.5, -34],
        [-42, 3.4, -42],
        [-44, 7.3, -32]
      ];

      coords.forEach(([x, y, z], i) => {
        this.addIronTee(`tee_${i + 1}`, x, y, z);
      });

      if (this.skinManager) {
        this.skinManager.setTotalTees(this.ironTees.length);
      }
      this.syncIronTees();
    }

    syncIronTees() {
      if (!this.skinManager) return;
      for (let i = 0; i < this.ironTees.length; i++) {
        const t = this.ironTees[i];
        const done = this.skinManager.isTeeCollected(t.id);
        t.collected = done;
        t.group.visible = !done;
      }
    }

    checkIronTees(pos) {
      const picked = [];
      for (let i = 0; i < this.ironTees.length; i++) {
        const t = this.ironTees[i];
        if (t.collected) continue;
        const dx = pos.x - t.x;
        const dy = pos.y - t.y;
        const dz = pos.z - t.z;
        if (dx * dx + dy * dy + dz * dz <= 1.45 * 1.45) {
          t.collected = true;
          t.group.visible = false;
          picked.push(t);
        }
      }
      return picked;
    }

    // --- 5 Tees en Or par monde (monnaie pour acheter les Planeurs) ---
    addGoldTee(id, x, y, z) {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xd97706,
        emissiveIntensity: 0.52,
        metalness: 0.94,
        roughness: 0.12
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffe680,
        transparent: true,
        opacity: 0.8
      });

      const body = new THREE.Group();
      body.scale.setScalar(1.38);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 12), goldMat);
      tip.rotation.x = Math.PI;
      tip.position.y = -0.36;
      body.add(tip);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.48, 12), goldMat);
      stem.position.y = 0.04;
      stem.castShadow = true;
      body.add(stem);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.1, 0.18, 14), goldMat);
      cup.position.y = 0.34;
      cup.castShadow = true;
      body.add(cup);

      body.rotation.z = 0.16;
      group.add(body);

      const haloA = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 24), ringMat);
      const haloB = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.025, 8, 24), ringMat);
      haloB.rotation.x = Math.PI / 2;
      group.add(haloA, haloB);

      // Faisceau doré vertical discret
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.45, 9, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      beam.position.y = 4.2;
      group.add(beam);

      this.scene.add(group);
      this.goldTees.push({
        id,
        x,
        y,
        z,
        baseY: y,
        group,
        body,
        haloA,
        haloB,
        collected: false
      });
    }

    _buildGoldTees() {
      // Exactement 5 Tees en Or dans ce monde
      const spots = [
        ['gold_tee_1', 0, 1.35, -72.5],     // Arrivée des Pistes Nord
        ['gold_tee_2', 36, 1.45, -10.0],    // Île Relais Nord du Lac
        ['gold_tee_3', 11, 3.85, 52.0],     // Terrasse Haute Est du Bunker
        ['gold_tee_4', -69, 1.65, -9.0],    // Île d'Atterrissage Driver
        ['gold_tee_5', 63, 3.3, -46.0]      // Plateau d'Atterrissage Planeur
      ];
      spots.forEach(([id, x, y, z]) => this.addGoldTee(id, x, y, z));
      if (this.skinManager) this.skinManager.setTotalGoldTees(this.goldTees.length);
      this.syncGoldTees();
    }

    syncGoldTees() {
      if (!this.skinManager) return;
      for (let i = 0; i < this.goldTees.length; i++) {
        const g = this.goldTees[i];
        const done = this.skinManager.isGoldTeeCollected(g.id);
        g.collected = done;
        g.group.visible = !done;
      }
    }

    checkGoldTees(pos) {
      for (let i = 0; i < this.goldTees.length; i++) {
        const g = this.goldTees[i];
        if (g.collected) continue;
        const dx = pos.x - g.x;
        const dy = pos.y - g.y;
        const dz = pos.z - g.z;
        if (dx * dx + dy * dy + dz * dz <= 1.6 * 1.6) {
          g.collected = true;
          g.group.visible = false;
          return g;
        }
      }
      return null;
    }

    // --- PNJ Balles à sauver (nécessaires pour ouvrir le niveau suivant + débloquent des skins !) ---
    addNpcBall(id, x, y, z, skinId = null, zoneLabel = '') {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      const hasSkin = !!skinId;
      const accentHex = skinId === 'obsidian' ? 0xb366ff : skinId === 'equalizer' ? 0x00f5d4 : 0xff758f;

      // Personnage balle PNJ (balle + 2 petits yeux expressifs !)
      const charGroup = new THREE.Group();
      charGroup.position.y = 0.44;
      group.add(charGroup);

      const ballMat = this.skinManager
        ? this.skinManager.getMaterial(skinId || 'classic')
        : new THREE.MeshStandardMaterial({ color: 0xffffff });
      const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), ballMat);
      bodyMesh.castShadow = true;
      charGroup.add(bodyMesh);

      // Yeux expressifs
      const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111520 });
      [-0.14, 0.14].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), eyeWhiteMat);
        eye.position.set(ex, 0.1, 0.36);
        charGroup.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), pupilMat);
        pupil.position.set(ex, 0.1, 0.43);
        charGroup.add(pupil);
      });

      // Cage d'énergie (visible tant que le PNJ n'est pas sauvé)
      const cageGroup = new THREE.Group();
      const cageColor = hasSkin ? accentHex : 0xff595e;
      const cageMat = new THREE.MeshBasicMaterial({
        color: cageColor,
        transparent: true,
        opacity: 0.72
      });
      const botRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.04, 8, 22), cageMat);
      botRing.rotation.x = Math.PI / 2;
      botRing.position.y = 0.06;
      cageGroup.add(botRing);

      const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.04, 8, 22), cageMat);
      topRing.rotation.x = Math.PI / 2;
      topRing.position.y = 1.38;
      cageGroup.add(topRing);

      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.32, 6), cageMat);
        bar.position.set(Math.cos(ang) * 0.74, 0.72, Math.sin(ang) * 0.74);
        cageGroup.add(bar);
      }

      // Petit faisceau vertical pour repérer les PNJ à sauver (plus haut pour les PNJ à skin !)
      const beamH = hasSkin ? 15 : 7.5;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.55, beamH, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: cageColor,
          transparent: true,
          opacity: hasSkin ? 0.18 : 0.09,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      beam.position.y = beamH * 0.5;
      cageGroup.add(beam);

      group.add(cageGroup);

      // Auréole verte joyeuse une fois sauvée
      const savedRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.035, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x2ee68a, transparent: true, opacity: 0.85 })
      );
      savedRing.rotation.x = Math.PI / 2;
      savedRing.position.y = 0.06;
      savedRing.visible = false;
      group.add(savedRing);

      this.scene.add(group);
      this.npcBalls.push({
        id,
        x,
        y,
        z,
        skinId,
        zoneLabel,
        accentHex,
        group,
        charGroup,
        cageGroup,
        savedRing,
        rescued: false,
        rescueBounce: 0,
        phase: Math.random() * Math.PI * 2
      });
    }

    _buildNpcBalls() {
      // 8 PNJ balles à sauver : 6 balles blanches basiques + 2 balles plus difficiles portant les skins déblocables !
      this.addNpcBall('npc_lanes', -3.5, 0, -68.0, null, 'Pistes Nord');
      this.addNpcBall('npc_lake_mid', 50.0, 0.2, 10.0, null, 'Île Sud du Lac');
      this.addNpcBall('npc_bunker', -11.0, 1.6, 51.0, null, 'Terrasse Bunker');
      this.addNpcBall('npc_rodeo', -44.0, 6.2, -30.0, null, 'Balcon Arène Rodéo');
      this.addNpcBall('npc_driver', -66.0, 0.4, -3.0, null, 'Île Driver');
      this.addNpcBall('npc_glider', 59.0, 2.0, -52.0, null, 'Plateau Planeur');

      // Les 2 PNJ plus compliquées à atteindre, portant les skins déblocables !
      this.addNpcBall('npc_obsidian', -25.2, 11.4, 13.5, 'obsidian', 'Sommet Tour Rodéo');
      this.addNpcBall('npc_equalizer', 80.0, 0.25, 5.2, 'equalizer', 'Île Trésor du Lac');

      if (this.skinManager) this.skinManager.setTotalNpcs(this.npcBalls.length);
      this.syncNpcBalls();
    }

    syncNpcBalls() {
      if (!this.skinManager) return;
      for (let i = 0; i < this.npcBalls.length; i++) {
        const n = this.npcBalls[i];
        const saved = this.skinManager.isNpcRescued(n.id);
        n.rescued = saved;
        n.cageGroup.visible = !saved;
        n.savedRing.visible = saved;
      }
      this.syncExitPortal();
    }

    checkNpcBalls(pos) {
      for (let i = 0; i < this.npcBalls.length; i++) {
        const n = this.npcBalls[i];
        if (n.rescued) continue;
        const dx = pos.x - n.x;
        const dy = pos.y - (n.y + 0.6);
        const dz = pos.z - n.z;
        if (dx * dx + dy * dy + dz * dz <= 1.65 * 1.65) {
          n.rescued = true;
          n.rescueBounce = 1.0;
          n.cageGroup.visible = false;
          n.savedRing.visible = true;
          return n;
        }
      }
      return null;
    }

    // --- Portail de Fin de Niveau (s'ouvre quand toutes les balles PNJ sont sauvées) ---
    _buildExitPortal() {
      const x = 9.5;
      const y = 0;
      const z = -9.5;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.y = -Math.PI / 4;

      // Arche de portail
      const archMat = new THREE.MeshStandardMaterial({ color: 0x1e2534, metalness: 0.72, roughness: 0.25 });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.26, 12, 32, Math.PI), archMat);
      arch.position.y = 2.0;
      arch.castShadow = true;
      group.add(arch);

      [-2.2, 2.2].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.1, 10), archMat);
        pillar.position.set(px, 1.05, 0);
        pillar.castShadow = true;
        group.add(pillar);
      });

      // Vortex central (rouge verrouillé -> vert émeraude ouvert)
      const vortexMat = new THREE.MeshBasicMaterial({
        color: 0xff595e,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide
      });
      const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.95, 28), vortexMat);
      vortex.position.y = 2.05;
      group.add(vortex);

      // Panneau d'état dynamique au sommet de l'arche
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 512;
      signCanvas.height = 128;
      const signTex = new THREE.CanvasTexture(signCanvas);
      signTex.encoding = THREE.sRGBEncoding;
      const signBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 1.1),
        new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
      );
      signBoard.position.set(0, 4.95, 0);
      group.add(signBoard);

      this.scene.add(group);
      this.exitPortal = {
        x,
        y,
        z,
        radius: 2.15,
        group,
        vortex,
        vortexMat,
        signCanvas,
        signTex,
        unlocked: false,
        cooldown: 0
      };
      this.syncExitPortal();
    }

    syncExitPortal() {
      if (!this.exitPortal || !this.skinManager) return;
      const got = this.skinManager.getRescuedNpcCount();
      const total = this.skinManager.totalNpcs || this.npcBalls.length || 8;
      const unlocked = this.skinManager.areAllNpcsRescued();
      this.exitPortal.unlocked = unlocked;
      this.exitPortal.vortexMat.color.setHex(unlocked ? 0x2ee68a : 0xff595e);
      this.exitPortal.vortexMat.opacity = unlocked ? 0.58 : 0.28;

      const ctx = this.exitPortal.signCanvas.getContext('2d');
      ctx.fillStyle = '#101724';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = unlocked ? '#2ee68a' : '#ff595e';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 502, 118);
      ctx.fillStyle = unlocked ? '#6ce048' : '#ff9f1c';
      ctx.font = 'bold 34px system-ui, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        unlocked ? '✨ NIVEAU SUIVANT OUVERT !' : `🔒 NIVEAU SUIVANT (${got}/${total} BALLES)`,
        256,
        64
      );
      this.exitPortal.signTex.needsUpdate = true;
    }

    checkExitPortal(pos) {
      if (!this.exitPortal || this.exitPortal.cooldown > 0) return null;
      const p = this.exitPortal;
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      const dy = Math.abs(pos.y - (p.y + 1.4));
      if (dx * dx + dz * dz <= p.radius * p.radius && dy < 2.2) {
        p.cooldown = 2.5;
        return { unlocked: p.unlocked };
      }
      return null;
    }

    // --- PNJ Quille de Bowling Marchande (vend les skins de planeurs contre des Tees en Or) ---
    _buildShopKeeper() {
      const x = -9.5;
      const y = 0;
      const z = -9.5;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.y = Math.PI / 4; // Regarde vers le centre du Hub

      // Tapis doré interactif devant le comptoir
      const rug = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.24, depthWrite: false })
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.04, 1.35);
      group.add(rug);

      const rugRing = new THREE.Mesh(
        new THREE.RingGeometry(2.15, 2.38, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
      );
      rugRing.rotation.x = -Math.PI / 2;
      rugRing.position.set(0, 0.05, 1.35);
      group.add(rugRing);

      // Petit comptoir en bois chaleureux
      const counterMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 });
      const topMat = new THREE.MeshStandardMaterial({ color: 0xdfb27c, roughness: 0.65 });
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 0.85), counterMat);
      counter.position.set(0, 0.475, 0.55);
      counter.castShadow = true;
      counter.receiveShadow = true;
      group.add(counter);

      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.14, 1.05), topMat);
      counterTop.position.set(0, 0.98, 0.55);
      counterTop.castShadow = true;
      group.add(counterTop);

      // Deux poteaux + enseigne "BOUTIQUE QUILLE 🌟"
      const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3818, roughness: 0.85 });
      [-1.45, 1.45].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 3.2, 8), postMat);
        post.position.set(px, 1.6, 0.55);
        post.castShadow = true;
        group.add(post);
      });

      const signCanvas = document.createElement('canvas');
      signCanvas.width = 512;
      signCanvas.height = 128;
      const sctx = signCanvas.getContext('2d');
      sctx.fillStyle = '#1b1328';
      sctx.fillRect(0, 0, 512, 128);
      sctx.strokeStyle = '#ffd166';
      sctx.lineWidth = 10;
      sctx.strokeRect(5, 5, 502, 118);
      sctx.fillStyle = '#ffd166';
      sctx.font = 'bold 38px system-ui, Segoe UI, sans-serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText('🎳 BOUTIQUE QUILLE 🌟', 256, 64);

      const signTex = new THREE.CanvasTexture(signCanvas);
      signTex.encoding = THREE.sRGBEncoding;
      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.9, 0.14),
        [
          postMat, postMat, postMat, postMat,
          new THREE.MeshBasicMaterial({ map: signTex }),
          new THREE.MeshBasicMaterial({ map: signTex })
        ]
      );
      signMesh.position.set(0, 3.25, 0.55);
      signMesh.castShadow = true;
      group.add(signMesh);

      // Modèle 3D authentique de la Quille de Bowling (LatheGeometry)
      const pinGroup = new THREE.Group();
      pinGroup.position.set(0, 0.02, -0.55);

      const lathePts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.32, 0.0),
        new THREE.Vector2(0.52, 0.48),
        new THREE.Vector2(0.56, 0.92),
        new THREE.Vector2(0.36, 1.48),
        new THREE.Vector2(0.24, 1.82),
        new THREE.Vector2(0.26, 2.02),
        new THREE.Vector2(0.36, 2.24),
        new THREE.Vector2(0.32, 2.52),
        new THREE.Vector2(0.16, 2.66),
        new THREE.Vector2(0.0, 2.70)
      ];
      const pinGeo = new THREE.LatheGeometry(lathePts, 24);
      const pinMat = new THREE.MeshStandardMaterial({
        color: 0xfbfaf5,
        roughness: 0.16,
        metalness: 0.05
      });
      const pinMesh = new THREE.Mesh(pinGeo, pinMat);
      pinMesh.castShadow = true;
      pinGroup.add(pinMesh);

      // Deux bandes rouges classiques autour du cou de la quille
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.25 });
      [1.76, 1.94].forEach((sy) => {
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.036, 8, 22), stripeMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.y = sy;
        pinGroup.add(stripe);
      });

      // Petit nœud papillon doré de commerçante
      const bowMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.4 });
      const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), bowMat);
      bowL.rotation.z = -Math.PI / 2;
      bowL.position.set(-0.11, 1.62, 0.28);
      const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), bowMat);
      bowR.rotation.z = Math.PI / 2;
      bowR.position.set(0.11, 1.62, 0.28);
      pinGroup.add(bowL, bowR);

      // Visière dorée de vendeuse sur la tête
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.06, 16, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
        bowMat
      );
      visor.position.set(0, 2.48, 0.14);
      visor.rotation.x = 0.22;
      pinGroup.add(visor);

      // Yeux sympathiques sur la tête de la quille
      const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111520 });
      [-0.12, 0.12].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeWhite);
        eye.position.set(ex, 2.28, 0.33);
        pinGroup.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), pupilMat);
        pupil.position.set(ex, 2.28, 0.39);
        pinGroup.add(pupil);
      });

      group.add(pinGroup);
      this.scene.add(group);

      // Centre de la zone d'interaction (devant le comptoir, sur le tapis doré)
      const rugWorld = new THREE.Vector3(0, 0, 1.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4).add(new THREE.Vector3(x, y, z));

      this.shopNpc = {
        x: rugWorld.x,
        y: rugWorld.y,
        z: rugWorld.z,
        radius: 3.1,
        group,
        pinGroup,
        rugRing
      };
    }

    isPlayerNearShop(pos) {
      if (!this.shopNpc) return false;
      const dx = pos.x - this.shopNpc.x;
      const dz = pos.z - this.shopNpc.z;
      const dy = Math.abs(pos.y - this.shopNpc.y);
      return dx * dx + dz * dz <= this.shopNpc.radius * this.shopNpc.radius && dy < 2.5;
    }

    // --- Zones d'aide contextuelles pour l'apprentissage de chaque club & du planeur ---
    _buildHelpZones() {
      this.helpZones = [
        {
          id: 'hydro',
          minX: 8, maxX: 25, minY: -2, maxY: 8, minZ: -10, maxZ: 10,
          icon: '🌊',
          title: 'Zone Fer Hydro [1 / F]',
          text: 'Déclenche le Fer Hydro en roulant vers le lac pour ricocher jusqu\'à 4 fois sur l\'eau. Appuie sur Espace au rebond pour sauter plus haut !',
          color: '#00d4ff'
        },
        {
          id: 'sand',
          minX: -18, maxX: 18, minY: -4, maxY: 6, minZ: 14, maxZ: 47,
          icon: '🏜️',
          title: 'Zone Sand Wedge [2 / E]',
          text: 'Dans le sable, la balle s\'enlise et saute bas. Utilise le Sand Wedge [2 / E] pour t\'éjecter très haut hors du bunker !',
          color: '#ffb703'
        },
        {
          id: 'lob',
          minX: -41, maxX: -16, minY: -1, maxY: 16, minZ: 4, maxZ: 34,
          icon: '🪶',
          title: 'Zone Wedge Aérien [3 / Espace×2]',
          text: 'Appuie sur Espace une 2e fois en l\'air pour faire un double saut et grimper de plateforme en plateforme.',
          color: '#2ec4b6'
        },
        {
          id: 'driver',
          minX: -41, maxX: -15, minY: -2, maxY: 8, minZ: -13, maxZ: 2,
          icon: '⚡',
          title: 'Zone Driver Turbo [4 / X]',
          text: 'Frappe avec le Driver [4 / X] pour pulvériser les caisses en bois à pleine vitesse et franchir le gouffre ! (Maintiens Shift pour sprinter)',
          color: '#ff4d29'
        },
        {
          id: 'rodeo',
          minX: -53, maxX: -18, minY: -1, maxY: 12, minZ: -54, maxZ: -20,
          icon: '🔨',
          title: 'Zone Apprentissage Rodéo [5 / C]',
          text: 'Saute puis appuie sur [5 / C] pour t\'écraser au sol : détruis les caisses en bois, révèle le tremplin caché et appuie sur Espace à l\'impact pour un Super Rebond !',
          color: '#9b5de5'
        },
        {
          id: 'glider',
          minX: 17, maxX: 68, minY: -1, maxY: 18, minZ: -58, maxZ: -22,
          icon: '🪂',
          title: 'Zone Apprentissage Planeur [Maintenir G]',
          text: 'Monte sur le promontoire (via le tremplin ou les marches), saute et maintiens [G] (ou Espace en l\'air) pour planer 3 s en suivant les tees en fer !',
          color: '#52e05c'
        }
      ];
    }

    getHelpZoneAt(pos) {
      for (let i = 0; i < this.helpZones.length; i++) {
        const z = this.helpZones[i];
        if (
          pos.x >= z.minX && pos.x <= z.maxX &&
          pos.y >= z.minY && pos.y <= z.maxY &&
          pos.z >= z.minZ && pos.z <= z.maxZ
        ) {
          return z;
        }
      }
      return null;
    }

    _buildSkinCollectibles() {
      // 1. Skin Obsidienne : au sommet de la Tour Rodéo (Ouest)
      this.addSkinCollectible('obsidian', -25.2, 11.4, 13.5, 0xb366ff);
      // 2. Skin Égaliseur Audio : sur l'Île Trésor au bout du Lac aux Ricochets (Est)
      this.addSkinCollectible('equalizer', 80.0, 0.25, 5.2, 0x00f5d4);
      this.syncSkinCollectibles();
    }

    addSkinCollectible(skinId, x, y, z, accentHex) {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      // Piédestal au sol
      const pedGeo = new THREE.CylinderGeometry(0.95, 1.2, 0.32, 16);
      const pedMat = new THREE.MeshStandardMaterial({ color: 0x1a1f2c, metalness: 0.7, roughness: 0.28 });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.y = 0.16;
      ped.receiveShadow = true;
      ped.castShadow = true;
      group.add(ped);

      const trimGeo = new THREE.TorusGeometry(0.96, 0.055, 8, 24);
      trimGeo.rotateX(Math.PI / 2);
      const trimMat = new THREE.MeshBasicMaterial({ color: accentHex });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = 0.33;
      group.add(trim);

      // Groupe flottant (masqué une fois collecté)
      const visualGroup = new THREE.Group();
      const baseY = 1.45;
      visualGroup.position.y = baseY;
      group.add(visualGroup);

      // Sphère de prévisualisation avec le VRAI matériau du skin !
      const orbGeo = new THREE.SphereGeometry(0.56, 28, 20);
      const orbMat = this.skinManager ? this.skinManager.getMaterial(skinId) : new THREE.MeshStandardMaterial({ color: accentHex });
      const orbMesh = new THREE.Mesh(orbGeo, orbMat);
      orbMesh.castShadow = true;
      visualGroup.add(orbMesh);

      // 2 anneaux holographiques tournants autour de la balle
      const ringMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.82
      });
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.04, 8, 28), ringMat);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.03, 8, 28), ringMat);
      ringB.rotation.x = Math.PI / 2;
      visualGroup.add(ringA);
      visualGroup.add(ringB);

      // Faisceau lumineux vertical discret pour repérer le collectible de loin
      const beamGeo = new THREE.CylinderGeometry(0.18, 0.65, 15, 12, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.y = 7.5;
      group.add(beamMesh);

      this.scene.add(group);
      this.skinCollectibles.push({
        skinId,
        x,
        y,
        z,
        baseY,
        accentHex,
        group,
        visualGroup,
        orbMesh,
        ringA,
        ringB,
        beamMesh,
        collected: false
      });
    }

    syncSkinCollectibles() {
      if (!this.skinManager) return;
      for (let i = 0; i < this.skinCollectibles.length; i++) {
        const c = this.skinCollectibles[i];
        const unlocked = this.skinManager.isUnlocked(c.skinId);
        c.collected = unlocked;
        c.visualGroup.visible = !unlocked;
        c.beamMesh.visible = !unlocked;
      }
    }

    checkSkinCollectibles(pos) {
      for (let i = 0; i < this.skinCollectibles.length; i++) {
        const c = this.skinCollectibles[i];
        if (c.collected) continue;
        const dx = pos.x - c.x;
        const dy = pos.y - (c.y + c.baseY);
        const dz = pos.z - c.z;
        if (dx * dx + dy * dy + dz * dz <= 1.65 * 1.65) {
          c.collected = true;
          c.visualGroup.visible = false;
          c.beamMesh.visible = false;
          return c;
        }
      }
      return null;
    }

    _buildCheckpoints() {
      // Points de passage placés en zones sûres (loin des bords de mort / eau)
      this.addCheckpoint('hub', 0, 0.06, 0, 'Hub Central', 0, true);
      this.addCheckpoint('lanes_start', -3.5, 0, -13.5, 'Entrée Pistes Terrains', 0);
      this.addCheckpoint('lanes_end', 0, 0, -66.5, 'Arrivée Pistes Nord', Math.PI);
      this.addCheckpoint('lake_dock', 11.5, 0.05, 0, 'Quai Lac aux Ricochets', -Math.PI / 2);
      this.addCheckpoint('lake_island', 79, 0.25, -4.5, 'Île Trésor (Lac)', Math.PI / 2);
      this.addCheckpoint('bunker_rim', 0, 0, 12, 'Entrée Fosse Sable', Math.PI);
      this.addCheckpoint('bunker_high', -11, 1.6, 48, 'Terrasse Haute Bunker', 0);
      this.addCheckpoint('driver_start', -20, 0, -6, 'Départ Rampe Driver', Math.PI / 2);
      this.addCheckpoint('driver_land', -64, 0.4, -2, 'Île Atterrissage Driver', -Math.PI / 2);
      this.addCheckpoint('tower_base', -21.5, 0, 7.5, 'Pied Tour Rodéo', Math.PI);
      this.addCheckpoint('tower_mid', -35, 4.5, 22, 'Palier Tour Rodéo', -Math.PI / 2);
      this.addCheckpoint('tower_top', -29, 11.4, 18.5, 'Sommet Tour Rodéo', 0);
      this.addCheckpoint('glider_cliff', 26, 10.5, -35, 'Promontoire Planeur', -Math.PI / 3);
      this.addCheckpoint('glider_land', 60, 2.0, -49, 'Plateau Planeur', Math.PI * 0.65);
      this.addCheckpoint('rodeo_arena', -23, 0, -29, 'Arène Rodéo', Math.PI / 2);
    }

    addCheckpoint(id, x, y, z, label, yaw = 0, isDefault = false) {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      // Disque de zone sûre au sol
      const padGeo = new THREE.CircleGeometry(1.7, 24);
      padGeo.rotateX(-Math.PI / 2);
      const padMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.14,
        depthWrite: false
      });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.y = 0.03;
      group.add(pad);

      // Anneau lumineux périphérique
      const ringGeo = new THREE.RingGeometry(1.55, 1.82, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.04;
      group.add(ring);

      // Borne latérale + cristal rotatif (hors du centre pour ne pas gêner le roulement)
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 1.65, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 })
      );
      post.position.set(1.55, 0.82, 0);
      post.castShadow = true;
      group.add(post);

      const crystalMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0x64748b,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.4
      });
      const crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), crystalMat);
      crystalMesh.position.set(1.55, 1.98, 0);
      crystalMesh.castShadow = true;
      group.add(crystalMesh);

      this.scene.add(group);

      const cp = {
        id,
        x,
        y,
        z,
        label,
        yaw,
        radius: 2.35,
        group,
        padMat,
        ringMat,
        crystalMesh,
        crystalMat,
        state: 'idle' // 'idle' | 'visited' | 'active'
      };
      this.checkpoints.push(cp);
      if (isDefault) {
        this.setActiveCheckpoint(cp);
      }
      return cp;
    }

    setActiveCheckpoint(cp) {
      if (!cp) return;
      if (this.activeCheckpoint && this.activeCheckpoint !== cp) {
        this.activeCheckpoint.state = 'visited';
        this._applyCheckpointVisual(this.activeCheckpoint);
      }
      this.activeCheckpoint = cp;
      cp.state = 'active';
      this._applyCheckpointVisual(cp);
    }

    _applyCheckpointVisual(cp) {
      if (cp.state === 'active') {
        cp.ringMat.color.setHex(0x2ee68a);
        cp.padMat.color.setHex(0x2ee68a);
        cp.padMat.opacity = 0.22;
        cp.crystalMat.color.setHex(0x6ce048);
        cp.crystalMat.emissive.setHex(0x2ee68a);
        cp.crystalMat.emissiveIntensity = 0.95;
      } else if (cp.state === 'visited') {
        cp.ringMat.color.setHex(0x38bdf8);
        cp.padMat.color.setHex(0x38bdf8);
        cp.padMat.opacity = 0.14;
        cp.crystalMat.color.setHex(0x38bdf8);
        cp.crystalMat.emissive.setHex(0x0284c7);
        cp.crystalMat.emissiveIntensity = 0.45;
      } else {
        cp.ringMat.color.setHex(0xcbd5e1);
        cp.padMat.color.setHex(0xffffff);
        cp.padMat.opacity = 0.1;
        cp.crystalMat.color.setHex(0x94a3b8);
        cp.crystalMat.emissive.setHex(0x475569);
        cp.crystalMat.emissiveIntensity = 0.25;
      }
    }

    getActiveCheckpoint() {
      return this.activeCheckpoint || this.checkpoints[0];
    }

    activateNearestCheckpoint(x, y, z) {
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < this.checkpoints.length; i++) {
        const c = this.checkpoints[i];
        const d = Math.hypot(c.x - x, c.y - y, c.z - z);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (best) this.setActiveCheckpoint(best);
      return best;
    }

    checkCheckpoints(pos) {
      for (let i = 0; i < this.checkpoints.length; i++) {
        const cp = this.checkpoints[i];
        if (cp === this.activeCheckpoint) continue;
        const dx = pos.x - cp.x;
        const dz = pos.z - cp.z;
        const dy = Math.abs(pos.y - (cp.y + 0.5));
        if (dx * dx + dz * dz <= cp.radius * cp.radius && dy < 2.2) {
          this.setActiveCheckpoint(cp);
          return cp;
        }
      }
      return null;
    }

    _buildScenery() {
      // Arbres stylisés de parcours de golf autour du parc (dégagés des accès NE/NW)
      const positions = [
        [-15, 0, 14], [15, 0, 14],
        [-15, 0, -58], [15, 0, -58],
        [85, 0.25, -7], [85, 0.25, 7], [-73, 0.4, -12], [-73, 0.4, 0],
        [-16, 1.6, 53], [16, 2.6, 53],
        [65, 2.0, -55], [-50, 0, -50]
      ];
      const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.2, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.95 });
      const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x267339, roughness: 0.85 });
      const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x359445, roughness: 0.85 });

      positions.forEach(([x, y, z], idx) => {
        const tree = new THREE.Group();
        tree.position.set(x, y, z);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 1.1;
        trunk.castShadow = true;
        tree.add(trunk);

        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.85, 3.2, 7), leafMat1);
        c1.position.y = 3.2;
        c1.castShadow = true;
        tree.add(c1);

        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.6, 7), leafMat2);
        c2.position.y = 4.9;
        c2.castShadow = true;
        tree.add(c2);

        const s = 0.85 + (idx % 4) * 0.14;
        tree.scale.setScalar(s);
        this.scene.add(tree);
      });
    }

    // --- Requêtes physiques & collisions ---
    getWaterAt(x, z) {
      for (let i = 0; i < this.waters.length; i++) {
        const w = this.waters[i];
        if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) {
          return w;
        }
      }
      return null;
    }

    // Retourne la hauteur exacte du sol directement sous (x, y, z) pour l'ombre projetée
    getShadowHeight(x, y, z) {
      let bestY = -999;

      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
          if (b.maxY <= y + 0.15 && b.maxY > bestY) {
            bestY = b.maxY;
          }
        }
      }

      for (let i = 0; i < this.woodCrates.length; i++) {
        const c = this.woodCrates[i];
        if (c.broken) continue;
        if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
          if (c.maxY <= y + 0.15 && c.maxY > bestY) {
            bestY = c.maxY;
          }
        }
      }

      for (let i = 0; i < this.ramps.length; i++) {
        const r = this.ramps[i];
        if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
          const ry = this._rampHeightAt(r, x, z);
          if (ry <= y + 0.25 && ry > bestY) {
            bestY = ry;
          }
        }
      }

      for (let i = 0; i < this.waters.length; i++) {
        const w = this.waters[i];
        if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) {
          if (w.surfaceY <= y + 0.15 && w.surfaceY > bestY) {
            bestY = w.surfaceY;
          }
        }
      }

      return bestY;
    }

    _rampHeightAt(r, x, z) {
      let t = 0;
      if (r.axis === 'x') {
        t = (x - r.minX) / (r.maxX - r.minX);
        if (r.dir === -1) t = 1 - t;
      } else {
        t = (z - r.minZ) / (r.maxZ - r.minZ);
        if (r.dir === -1) t = 1 - t;
      }
      t = Math.max(0, Math.min(1, t));
      return r.baseY + t * (r.topY - r.baseY);
    }

    _rampNormal(r) {
      const rise = r.topY - r.baseY;
      if (r.axis === 'x') {
        const run = r.maxX - r.minX;
        const n = new THREE.Vector3(-r.dir * rise, run, 0).normalize();
        return n;
      } else {
        const run = r.maxZ - r.minZ;
        const n = new THREE.Vector3(0, run, -r.dir * rise).normalize();
        return n;
      }
    }

    // Résout les collisions sphère vs monde solide ; renvoie { grounded, terrain, normal, impactSpeed, hitCrate }
    resolveCollisions(pos, vel, radius, canSmashWood = false, particles = null) {
      const cfg = window.GolfGame.CONFIG;
      let grounded = false;
      let groundTerrain = null;
      const groundNormal = new THREE.Vector3(0, 1, 0);
      let impactSpeed = 0;
      let smashedWoodCount = 0;

      // 0. Caisses en bois destructibles (si canSmashWood, elles explosent au contact sans arrêter la balle !)
      for (let i = 0; i < this.woodCrates.length; i++) {
        const b = this.woodCrates[i];
        if (b.broken) continue;
        const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const cy = Math.max(b.minY, Math.min(pos.y, b.maxY));
        const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));

        const dx = pos.x - cx;
        const dy = pos.y - cy;
        const dz = pos.z - cz;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < radius * radius) {
          if (canSmashWood) {
            if (this.destroyCrate(b, particles)) smashedWoodCount++;
            continue;
          }

          let nx = 0, ny = 0, nz = 0, pen = 0;
          if (distSq > 0.000001) {
            const dist = Math.sqrt(distSq);
            nx = dx / dist;
            ny = dy / dist;
            nz = dz / dist;
            pen = radius - dist;
          } else {
            nx = 0; ny = 1; nz = 0;
            pen = (b.maxY - pos.y) + radius;
          }

          pos.x += nx * pen;
          pos.y += ny * pen;
          pos.z += nz * pen;

          const vn = vel.x * nx + vel.y * ny + vel.z * nz;
          if (vn < 0) {
            const bounce = ny > cfg.physics.slopeLimit ? 0.12 : 0.35;
            if (ny > cfg.physics.slopeLimit && -vn > impactSpeed) impactSpeed = -vn;
            vel.x -= (1 + bounce) * vn * nx;
            vel.y -= (1 + bounce) * vn * ny;
            vel.z -= (1 + bounce) * vn * nz;
          }

          if (ny > cfg.physics.slopeLimit) {
            grounded = true;
            groundTerrain = 'fairway';
            groundNormal.set(nx, ny, nz);
          }
        }
      }

      // 1. Boîtes solides (AABB)
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        // Point le plus proche sur la boîte
        const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const cy = Math.max(b.minY, Math.min(pos.y, b.maxY));
        const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));

        const dx = pos.x - cx;
        const dy = pos.y - cy;
        const dz = pos.z - cz;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < radius * radius) {
          let nx = 0, ny = 0, nz = 0, pen = 0;
          if (distSq > 0.000001) {
            const dist = Math.sqrt(distSq);
            nx = dx / dist;
            ny = dy / dist;
            nz = dz / dist;
            pen = radius - dist;
          } else {
            // Centre à l'intérieur : expulser vers le haut ou face la plus proche
            const penTop = b.maxY - pos.y;
            nx = 0; ny = 1; nz = 0;
            pen = penTop + radius;
          }

          pos.x += nx * pen;
          pos.y += ny * pen;
          pos.z += nz * pen;

          const vn = vel.x * nx + vel.y * ny + vel.z * nz;
          if (vn < 0) {
            const terrainCfg = cfg.terrains[b.terrain] || cfg.terrains.fairway;
            const bounce = ny > cfg.physics.slopeLimit ? terrainCfg.bounce : 0.35;
            const absVn = -vn;
            if (ny > cfg.physics.slopeLimit) {
              if (absVn > impactSpeed) impactSpeed = absVn;
              // Rebond seulement si chute rapide (hors micro-rebonds au roulement)
              const effBounce = absVn > 5.5 ? bounce : 0;
              vel.x -= (1 + effBounce) * vn * nx;
              vel.y -= (1 + effBounce) * vn * ny;
              vel.z -= (1 + effBounce) * vn * nz;
            } else {
              vel.x -= (1 + bounce) * vn * nx;
              vel.y -= (1 + bounce) * vn * ny;
              vel.z -= (1 + bounce) * vn * nz;
            }
          }

          if (ny > cfg.physics.slopeLimit) {
            grounded = true;
            groundTerrain = b.terrain;
            groundNormal.set(nx, ny, nz);
          }
        }
      }

      // 2. Rampes inclinées
      for (let i = 0; i < this.ramps.length; i++) {
        const r = this.ramps[i];
        if (
          pos.x >= r.minX - radius &&
          pos.x <= r.maxX + radius &&
          pos.z >= r.minZ - radius &&
          pos.z <= r.maxZ + radius
        ) {
          const clampX = Math.max(r.minX, Math.min(pos.x, r.maxX));
          const clampZ = Math.max(r.minZ, Math.min(pos.z, r.maxZ));
          const surfY = this._rampHeightAt(r, clampX, clampZ);
          if (pos.y - radius < surfY && pos.y + radius > r.baseY - 0.5) {
            const n = this._rampNormal(r);
            const targetY = surfY + radius / Math.max(0.5, n.y);
            if (pos.y < targetY && pos.y > surfY - 1.2) {
              pos.y = targetY;
              const vn = vel.dot(n);
              if (vn < 0) {
                if (-vn > impactSpeed) impactSpeed = -vn;
                vel.addScaledVector(n, -vn);
              }
              grounded = true;
              groundTerrain = r.terrain;
              groundNormal.copy(n);
            }
          }
        }
      }

      return { grounded, terrain: groundTerrain, normal: groundNormal, impactSpeed, smashedWoodCount };
    }

    checkRodeoPadHit(pos) {
      for (let i = 0; i < this.rodeoPads.length; i++) {
        const p = this.rodeoPads[i];
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dy = Math.abs(pos.y - p.y);
        if (dx * dx + dz * dz <= (p.radius + 0.6) * (p.radius + 0.6) && dy < 1.8) {
          p.pressAnim = 1.0;
          return p;
        }
      }
      return null;
    }

    update(dt, elapsed) {
      // Défilement doux de la texture d'eau
      for (let i = 0; i < this.waterTextures.length; i++) {
        this.waterTextures[i].offset.x = (elapsed * 0.06) % 1;
        this.waterTextures[i].offset.y = Math.sin(elapsed * 0.4) * 0.04;
      }

      // Flottement des drapeaux
      for (let i = 0; i < this.flags.length; i++) {
        const f = this.flags[i];
        f.mesh.rotation.y = Math.sin(elapsed * 4.5 + f.phase) * 0.28;
      }

      // Anneaux flottants
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        r.mesh.position.y = r.baseY + Math.sin(elapsed * 2.4 + r.phase) * 0.25;
      }

      // Animation de ressort des Cibles Rodéo
      for (let i = 0; i < this.rodeoPads.length; i++) {
        const p = this.rodeoPads[i];
        if (p.pressAnim > 0) {
          p.pressAnim = Math.max(0, p.pressAnim - dt * 2.4);
          p.capMesh.position.y = 0.34 - Math.sin(p.pressAnim * Math.PI) * 0.22;
        }
      }

      // Collectibles de skins (flottement + rotation des anneaux)
      for (let i = 0; i < this.skinCollectibles.length; i++) {
        const c = this.skinCollectibles[i];
        if (c.collected) continue;
        c.visualGroup.position.y = c.baseY + Math.sin(elapsed * 2.6 + i * 1.7) * 0.24;
        c.orbMesh.rotation.y = elapsed * 1.1;
        c.orbMesh.rotation.x = Math.sin(elapsed * 0.8 + i) * 0.22;
        c.ringA.rotation.x = elapsed * 1.5;
        c.ringA.rotation.y = elapsed * 1.1;
        c.ringB.rotation.y = -elapsed * 1.3;
        c.ringB.rotation.z = elapsed * 0.9;
        c.beamMesh.material.opacity = 0.13 + Math.sin(elapsed * 3.0 + i) * 0.05;
      }

      // Animation des cristaux de points de passage
      for (let i = 0; i < this.checkpoints.length; i++) {
        const cp = this.checkpoints[i];
        const spd = cp.state === 'active' ? 2.8 : 1.1;
        cp.crystalMesh.rotation.y += dt * spd;
        cp.crystalMesh.position.y = 1.98 + Math.sin(elapsed * 3.0 + i) * (cp.state === 'active' ? 0.16 : 0.08);
      }

      // Animation des 24 Tees en Fer
      for (let i = 0; i < this.ironTees.length; i++) {
        const t = this.ironTees[i];
        if (t.collected) continue;
        t.group.position.y = t.baseY + Math.sin(elapsed * 3.2 + i * 0.7) * 0.16;
        t.group.rotation.y = elapsed * 2.1 + i * 0.5;
        t.halo.rotation.x = elapsed * 1.8;
      }

      // Animation des 5 Tees en Or
      for (let i = 0; i < this.goldTees.length; i++) {
        const g = this.goldTees[i];
        if (g.collected) continue;
        g.group.position.y = g.baseY + Math.sin(elapsed * 2.6 + i * 1.3) * 0.22;
        g.body.rotation.y = elapsed * 1.8 + i;
        g.haloA.rotation.x = elapsed * 1.6;
        g.haloA.rotation.y = elapsed * 1.1;
        g.haloB.rotation.y = -elapsed * 1.4;
      }

      // Animation des 8 PNJ Balles à sauver
      for (let i = 0; i < this.npcBalls.length; i++) {
        const n = this.npcBalls[i];
        if (!n.rescued) {
          // Petits sauts inquiets dans la cage
          const hop = Math.abs(Math.sin(elapsed * 4.5 + n.phase)) * 0.28;
          n.charGroup.position.y = 0.44 + hop;
          n.charGroup.rotation.y = Math.sin(elapsed * 2.2 + n.phase) * 0.65;
          n.cageGroup.rotation.y = elapsed * 0.7;
        } else {
          if (n.rescueBounce > 0) {
            n.rescueBounce = Math.max(0, n.rescueBounce - dt * 1.4);
            n.charGroup.position.y = 0.44 + Math.sin(n.rescueBounce * Math.PI) * 2.2;
            n.charGroup.rotation.y += dt * 12;
          } else {
            // Petit rebond joyeux une fois libre
            n.charGroup.position.y = 0.44 + Math.abs(Math.sin(elapsed * 2.6 + n.phase)) * 0.12;
            n.charGroup.rotation.y = elapsed * 0.9 + n.phase;
          }
        }
      }

      // Animation Portail Fin de Niveau
      if (this.exitPortal) {
        if (this.exitPortal.cooldown > 0) this.exitPortal.cooldown = Math.max(0, this.exitPortal.cooldown - dt);
        this.exitPortal.vortex.rotation.z = elapsed * (this.exitPortal.unlocked ? 2.2 : 0.6);
        const pulse = 1 + Math.sin(elapsed * 3.5) * 0.04;
        this.exitPortal.vortex.scale.setScalar(pulse);
      }

      // Animation de la Quille de Bowling Marchande (léger balancement joyeux)
      if (this.shopNpc) {
        this.shopNpc.pinGroup.rotation.z = Math.sin(elapsed * 2.4) * 0.075;
        this.shopNpc.pinGroup.position.y = 0.02 + Math.abs(Math.sin(elapsed * 2.4)) * 0.06;
        const s = 1 + Math.sin(elapsed * 3.2) * 0.03;
        this.shopNpc.rugRing.scale.setScalar(s);
      }

      // Nuages
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 110) c.group.position.x = -110;
      }
    }
  }

  window.GolfGame.TestWorld = TestWorld;
})();
