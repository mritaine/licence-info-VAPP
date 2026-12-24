// Système de Skins de balle (Classique, Obsidienne brillante, Égaliseur Audio animé) + persistance
(function () {
  window.GolfGame = window.GolfGame || {};

  const STORAGE_KEY = 'golf_explorer_skins_v3';

  const CLUB_SKIN_CATALOG = [
    {
      id: 'steel',
      name: 'Acier Pro',
      subtitle: 'Équipement standard',
      description: 'Manches acier & carbone avec têtes techniques aux couleurs de chaque club.',
      accent: '#94a3b8',
      collectible: false,
      hint: 'Disponible dès le départ'
    },
    {
      id: 'gold',
      name: 'Clubs en Or Massif',
      subtitle: 'Collection complète des Tees',
      description: 'Les 5 clubs forgés en or 24 carats étincelant avec gerbes dorées à chaque frappe.',
      accent: '#ffd166',
      collectible: true,
      hint: 'Récupère tous les tees en fer sur le parcours pour le débloquer !'
    }
  ];

  const SKIN_CATALOG = [
    {
      id: 'classic',
      name: 'Classique Pro',
      subtitle: 'Balle de tournoi alvéolée',
      description: 'Le grand classique blanc brillant avec bande de visée bicolore.',
      accent: '#6ce048',
      collectible: false,
      hint: 'Disponible dès le départ'
    },
    {
      id: 'obsidian',
      name: 'Obsidienne',
      subtitle: 'Verre volcanique lumineux',
      description: 'Roche volcanique noire polie aux reflets améthyste qui scintille intensément sous la lumière.',
      accent: '#b366ff',
      collectible: true,
      hint: 'Sauve la balle PNJ Obsidienne au sommet de la Tour Rodéo (Ouest)'
    },
    {
      id: 'equalizer',
      name: 'Égaliseur Audio',
      subtitle: 'Jauges spectrales animées',
      description: 'Barres de carrés LED inspirées des analyseurs de fréquences qui montent et descendent en rythme.',
      accent: '#00f5d4',
      collectible: true,
      hint: 'Sauve la balle PNJ Égaliseur sur l\'Île Trésor du Lac aux Ricochets (Est)'
    }
  ];

  // --- Générateur de textures Obsidienne (brille fortement à la lumière) ---
  function createObsidianMaterial(dimpleBumpMap) {
    // 1. Diffuse : noir volcanique profond + veines cristallines violet/indigo
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#0a0612');
    grad.addColorStop(0.35, '#190c2b');
    grad.addColorStop(0.65, '#0d0718');
    grad.addColorStop(1, '#211038');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Facettes sombres cristallines
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const w = 18 + Math.random() * 55;
      const h = 14 + Math.random() * 40;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(138, 63, 252, 0.16)' : 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h * 0.3);
      ctx.lineTo(x + w * 0.5, y + h);
      ctx.closePath();
      ctx.fill();
    }

    // Veines d'éclat violet/magenta subtiles
    ctx.strokeStyle = 'rgba(199, 125, 255, 0.42)';
    ctx.lineWidth = 1.6;
    for (let v = 0; v < 11; v++) {
      let vx = Math.random() * 512;
      let vy = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 5; s++) {
        vx += (Math.random() - 0.5) * 65;
        vy += (Math.random() - 0.5) * 45;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;

    // 2. Emissive map : reflets cristallins + éclats qui répondent à la lumière
    const ec = document.createElement('canvas');
    ec.width = 512;
    ec.height = 256;
    const ectx = ec.getContext('2d');
    ectx.fillStyle = '#07030e';
    ectx.fillRect(0, 0, 512, 256);

    // Éclats prismatiques le long de facettes
    for (let i = 0; i < 28; i++) {
      const x = Math.random() * 512;
      const y = 25 + Math.random() * 206;
      const rad = 10 + Math.random() * 28;
      const rg = ectx.createRadialGradient(x, y, 0.5, x, y, rad);
      rg.addColorStop(0, i % 2 === 0 ? 'rgba(220, 170, 255, 0.85)' : 'rgba(130, 190, 255, 0.72)');
      rg.addColorStop(0.45, 'rgba(140, 60, 240, 0.25)');
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ectx.fillStyle = rg;
      ectx.beginPath();
      ectx.arc(x, y, rad, 0, Math.PI * 2);
      ectx.fill();
    }

    const emissiveMap = new THREE.CanvasTexture(ec);
    emissiveMap.encoding = THREE.sRGBEncoding;

    // 3. Roughness map : zones ultra-miroir + arêtes micro-polies
    const rc = document.createElement('canvas');
    rc.width = 256;
    rc.height = 128;
    const rctx = rc.getContext('2d');
    rctx.fillStyle = '#181818';
    rctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 60; i++) {
      rctx.fillStyle = i % 2 === 0 ? '#050505' : '#3a3a3a';
      rctx.fillRect(Math.random() * 256, Math.random() * 128, 18, 12);
    }
    const roughnessMap = new THREE.CanvasTexture(rc);

    return new THREE.MeshPhysicalMaterial({
      map,
      bumpMap: dimpleBumpMap,
      bumpScale: 0.022,
      roughnessMap,
      roughness: 0.1,
      metalness: 0.58,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      emissive: new THREE.Color(0x9d4edd),
      emissiveMap,
      emissiveIntensity: 0.65
    });
  }

  // --- Générateur de texture animée Égaliseur Audio (jauges à carrés lumineux) ---
  class EqualizerTextureAnimator {
    constructor() {
      this.width = 512;
      this.height = 256;
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      this.ctx = this.canvas.getContext('2d');

      this.cols = 16;   // 16 colonnes de fréquences autour de la balle
      this.rows = 9;    // 9 carrés empilés par colonne (bas -> haut)
      this.bars = [];

      for (let i = 0; i < this.cols; i++) {
        this.bars.push({
          level: 1 + Math.random() * 5,
          target: 2 + Math.random() * 6,
          peak: 4,
          peakHold: 0.25,
          timer: Math.random() * 0.18,
          // Les colonnes basses (à gauche/droite) pulsent un peu plus fort
          bassWeight: 0.75 + 0.45 * Math.sin((i / this.cols) * Math.PI * 2) * 0.5 + 0.25
        });
      }

      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.encoding = THREE.sRGBEncoding;
      this.texture.wrapS = THREE.RepeatWrapping;
      this.texture.wrapT = THREE.ClampToEdgeWrapping;
      this.accum = 0;
      this.energyBoost = 0;

      this._draw();
    }

    pulse(amount = 0.6) {
      this.energyBoost = Math.min(1.0, this.energyBoost + amount);
    }

    update(dt, ballSpeed = 0) {
      this.energyBoost = Math.max(0, this.energyBoost - dt * 1.8);
      const speedFactor = Math.min(0.45, ballSpeed / 32);
      const boost = this.energyBoost + speedFactor;

      for (let i = 0; i < this.cols; i++) {
        const b = this.bars[i];
        b.timer -= dt;
        if (b.timer <= 0) {
          b.timer = 0.08 + Math.random() * 0.16;
          // Nouvelle cible aléatoire façon jauge de basses / fréquences
          const raw = Math.random();
          const spike = raw > 0.72 ? 0.65 + Math.random() * 0.35 : Math.random() * 0.68;
          b.target = Math.min(this.rows, Math.max(0.8, (spike + boost * 0.55) * this.rows * (0.78 + Math.random() * 0.3)));
        }

        // Montée vive, descente un peu plus douce (comportement vrai VU-mètre)
        if (b.target > b.level) {
          b.level += (b.target - b.level) * Math.min(1, dt * 18);
        } else {
          b.level += (b.target - b.level) * Math.min(1, dt * 7.5);
        }

        // Carré de crête (peak hold)
        if (b.level >= b.peak) {
          b.peak = b.level;
          b.peakHold = 0.26;
        } else {
          b.peakHold -= dt;
          if (b.peakHold <= 0) {
            b.peak = Math.max(b.level, b.peak - dt * 4.2);
          }
        }
      }

      // Redessine le canvas à ~30 FPS pour rester ultra fluide
      this.accum += dt;
      if (this.accum >= 0.032) {
        this.accum = 0;
        this._draw();
        this.texture.needsUpdate = true;
      }
    }

    _rowColor(rowIdx) {
      // rowIdx = 0 en bas, rows - 1 en haut
      const ratio = rowIdx / (this.rows - 1);
      if (ratio < 0.35) return '#00f5a0'; // Vert/Cyan basses
      if (ratio < 0.62) return '#00d4ff'; // Cyan électrique médiums
      if (ratio < 0.82) return '#ffd60a'; // Jaune vif
      return '#ff2a6d';                   // Rose/Rouge crêtes !
    }

    _draw() {
      const ctx = this.ctx;
      const W = this.width;
      const H = this.height;

      // Fond studio noir profond + pôles propres
      ctx.fillStyle = '#090c14';
      ctx.fillRect(0, 0, W, H);

      // Lignes néon subtiles près des pôles (haut & bas de la sphère)
      ctx.fillStyle = '#131a2a';
      ctx.fillRect(0, 0, W, 32);
      ctx.fillRect(0, H - 32, W, 32);
      ctx.fillStyle = '#00f5d4';
      ctx.fillRect(0, 30, W, 3);
      ctx.fillRect(0, H - 33, W, 3);

      // Zone équatoriale des jauges (y: 38..218)
      const padTop = 38;
      const usableH = H - padTop * 2;
      const colW = W / this.cols;
      const cellH = usableH / this.rows;
      const gapX = 5;
      const gapY = 4;

      for (let c = 0; c < this.cols; c++) {
        const bar = this.bars[c];
        const litCount = Math.round(bar.level);
        const peakRow = Math.min(this.rows - 1, Math.floor(bar.peak));

        for (let r = 0; r < this.rows; r++) {
          // r = 0 en bas, r = rows - 1 en haut
          const x = c * colW + gapX * 0.5;
          const y = padTop + (this.rows - 1 - r) * cellH + gapY * 0.5;
          const bw = colW - gapX;
          const bh = cellH - gapY;

          const isLit = r < litCount;
          const isPeak = r === peakRow && peakRow >= 1;

          if (isLit) {
            const col = this._rowColor(r);
            ctx.fillStyle = col;
            ctx.fillRect(x, y, bw, bh);
            // Petit reflet interne lumineux façon LED
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fillRect(x + 2, y + 2, bw - 4, Math.max(2, bh * 0.25));
          } else if (isPeak) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, bw, bh);
          } else {
            // Carré éteint visible en filigrane
            ctx.fillStyle = '#151c2c';
            ctx.fillRect(x, y, bw, bh);
          }
        }
      }
    }
  }

  class SkinManager {
    constructor() {
      this.catalog = SKIN_CATALOG;
      this.clubCatalog = CLUB_SKIN_CATALOG;
      this.unlocked = new Set(['classic']);
      this.equippedId = 'classic';
      this.unlockedClubs = new Set(['steel']);
      this.equippedClubSkin = 'steel';
      this.collectedTees = new Set();
      this.totalTees = 0;
      this.collectedGoldTees = new Set();
      this.totalGoldTees = 5;
      this.spentGoldTees = 0;
      this.rescuedNpcs = new Set();
      this.totalNpcs = 0;
      this.materials = {};
      this.equalizerAnim = null;
      this.obsidianMat = null;
      this.listeners = [];

      this._loadState();
      this._buildMaterials();
    }

    _loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.unlocked)) {
          parsed.unlocked.forEach((id) => this.unlocked.add(id));
        }
        if (parsed.equippedId && this.unlocked.has(parsed.equippedId)) {
          this.equippedId = parsed.equippedId;
        }
        if (Array.isArray(parsed.unlockedClubs)) {
          parsed.unlockedClubs.forEach((id) => this.unlockedClubs.add(id));
        }
        if (parsed.equippedClubSkin && this.unlockedClubs.has(parsed.equippedClubSkin)) {
          this.equippedClubSkin = parsed.equippedClubSkin;
        }
        if (Array.isArray(parsed.collectedTees)) {
          parsed.collectedTees.forEach((id) => this.collectedTees.add(id));
        }
        if (Array.isArray(parsed.collectedGoldTees)) {
          parsed.collectedGoldTees.forEach((id) => this.collectedGoldTees.add(id));
        }
        if (typeof parsed.spentGoldTees === 'number' && parsed.spentGoldTees >= 0) {
          this.spentGoldTees = parsed.spentGoldTees;
        }
        if (Array.isArray(parsed.rescuedNpcs)) {
          parsed.rescuedNpcs.forEach((id) => this.rescuedNpcs.add(id));
        }
      } catch (e) {
        // Ignore les erreurs de stockage privé
      }
    }

    _saveState() {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            unlocked: Array.from(this.unlocked),
            equippedId: this.equippedId,
            unlockedClubs: Array.from(this.unlockedClubs),
            equippedClubSkin: this.equippedClubSkin,
            collectedTees: Array.from(this.collectedTees),
            collectedGoldTees: Array.from(this.collectedGoldTees),
            spentGoldTees: this.spentGoldTees,
            rescuedNpcs: Array.from(this.rescuedNpcs)
          })
        );
      } catch (e) {
        // Ignore
      }
    }

    _buildMaterials() {
      const { map, bumpMap } = window.GolfGame.Textures.createGolfBallTextures();
      this.bumpMap = bumpMap;

      // 1. Classique Pro
      this.materials.classic = new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.025,
        roughness: 0.28,
        metalness: 0.06
      });

      // 2. Obsidienne brillante
      this.obsidianMat = createObsidianMaterial(bumpMap);
      this.materials.obsidian = this.obsidianMat;

      // 3. Égaliseur Audio animé
      this.equalizerAnim = new EqualizerTextureAnimator();
      this.materials.equalizer = new THREE.MeshStandardMaterial({
        map: this.equalizerAnim.texture,
        emissiveMap: this.equalizerAnim.texture,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.92,
        bumpMap,
        bumpScale: 0.018,
        roughness: 0.26,
        metalness: 0.22
      });
    }

    getMaterial(id) {
      return this.materials[id] || this.materials.classic;
    }

    getEquippedMaterial() {
      return this.getMaterial(this.equippedId);
    }

    getSkinMeta(id) {
      return this.catalog.find((s) => s.id === id) || this.catalog[0];
    }

    isUnlocked(id) {
      return this.unlocked.has(id);
    }

    getUnlockedCollectibleCount() {
      return this.catalog.filter((s) => s.collectible && this.unlocked.has(s.id)).length;
    }

    getTotalCollectibleCount() {
      return this.catalog.filter((s) => s.collectible).length;
    }

    unlock(id) {
      if (this.unlocked.has(id)) return false;
      this.unlocked.add(id);
      this._saveState();
      this._notify();
      return true;
    }

    equip(id) {
      if (!this.unlocked.has(id)) return false;
      this.equippedId = id;
      this._saveState();
      this._notify();
      return true;
    }

    // --- Skins de Clubs & Collectibles Tees en Fer ---
    setTotalTees(total) {
      this.totalTees = total;
      if (total > 0 && this.collectedTees.size >= total && !this.unlockedClubs.has('gold')) {
        this.unlockedClubs.add('gold');
        this._saveState();
      }
    }

    isTeeCollected(teeId) {
      return this.collectedTees.has(teeId);
    }

    getCollectedTeeCount() {
      return this.collectedTees.size;
    }

    collectTee(teeId) {
      if (this.collectedTees.has(teeId)) return { isNew: false, unlockedGold: false };
      this.collectedTees.add(teeId);
      let unlockedGold = false;
      if (this.totalTees > 0 && this.collectedTees.size >= this.totalTees && !this.unlockedClubs.has('gold')) {
        this.unlockedClubs.add('gold');
        unlockedGold = true;
      }
      this._saveState();
      this._notify();
      return { isNew: true, unlockedGold };
    }

    isClubSkinUnlocked(id) {
      return this.unlockedClubs.has(id);
    }

    equipClubSkin(id) {
      if (!this.unlockedClubs.has(id)) return false;
      this.equippedClubSkin = id;
      this._saveState();
      this._notify();
      return true;
    }

    getClubSkinMeta(id = this.equippedClubSkin) {
      return this.clubCatalog.find((c) => c.id === id) || this.clubCatalog[0];
    }

    // --- Tees en Or (monnaie pour acheter les planeurs, 5 par monde) ---
    setTotalGoldTees(total) {
      this.totalGoldTees = total;
    }

    isGoldTeeCollected(id) {
      return this.collectedGoldTees.has(id);
    }

    getCollectedGoldTeeCount() {
      return this.collectedGoldTees.size;
    }

    getGoldTeeBalance() {
      return Math.max(0, this.collectedGoldTees.size - this.spentGoldTees);
    }

    collectGoldTee(id) {
      if (this.collectedGoldTees.has(id)) return false;
      this.collectedGoldTees.add(id);
      this._saveState();
      this._notify();
      return true;
    }

    spendGoldTees(cost) {
      if (this.getGoldTeeBalance() < cost) return false;
      this.spentGoldTees += cost;
      this._saveState();
      this._notify();
      return true;
    }

    // --- PNJ Balles à sauver (condition pour passer au niveau suivant + débloque skins) ---
    setTotalNpcs(total) {
      this.totalNpcs = total;
    }

    isNpcRescued(id) {
      return this.rescuedNpcs.has(id);
    }

    getRescuedNpcCount() {
      return this.rescuedNpcs.size;
    }

    areAllNpcsRescued() {
      return this.totalNpcs > 0 && this.rescuedNpcs.size >= this.totalNpcs;
    }

    rescueNpc(npcId, skinId = null) {
      if (this.rescuedNpcs.has(npcId)) {
        return { isNew: false, unlockedSkin: null, allRescued: this.areAllNpcsRescued() };
      }
      this.rescuedNpcs.add(npcId);
      let unlockedSkin = null;
      if (skinId && !this.unlocked.has(skinId)) {
        this.unlocked.add(skinId);
        unlockedSkin = skinId;
      }
      this._saveState();
      this._notify();
      return { isNew: true, unlockedSkin, allRescued: this.areAllNpcsRescued() };
    }

    resetCollection() {
      this.unlocked = new Set(['classic']);
      this.equippedId = 'classic';
      this.unlockedClubs = new Set(['steel']);
      this.equippedClubSkin = 'steel';
      this.collectedTees = new Set();
      this.collectedGoldTees = new Set();
      this.spentGoldTees = 0;
      this.rescuedNpcs = new Set();
      this._saveState();
      this._notify();
    }

    onChange(cb) {
      this.listeners.push(cb);
    }

    _notify() {
      this.listeners.forEach((cb) => cb(this));
    }

    pulseEqualizer(amount = 0.65) {
      if (this.equalizerAnim) this.equalizerAnim.pulse(amount);
    }

    update(dt, elapsed, ballSpeed = 0) {
      // Anime l'égaliseur audio (à la fois pour la balle équipée ET pour le collectible sur la map !)
      if (this.equalizerAnim) {
        this.equalizerAnim.update(dt, ballSpeed);
      }

      // Fait miroiter subtilement l'obsidienne avec la lumière et la vitesse de rotation
      if (this.obsidianMat) {
        const shimmer = 0.58 + Math.sin(elapsed * 3.2) * 0.16 + Math.min(0.45, ballSpeed * 0.02);
        this.obsidianMat.emissiveIntensity = shimmer;
      }
    }
  }

  window.GolfGame.SkinManager = SkinManager;
})();
