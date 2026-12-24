// Génération de textures procédurales (alvéoles de balle, bandes fairway, green, rough, sable, eau)
(function () {
  window.GolfGame = window.GolfGame || {};

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function configureRepeat(tex, rx, ry, isColor = true) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    if (isColor) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createGolfBallTextures() {
    // 1. Alvéoles (bump map)
    const bumpCanvas = makeCanvas(512, 256);
    const bctx = bumpCanvas.getContext('2d');
    bctx.fillStyle = '#ffffff';
    bctx.fillRect(0, 0, 512, 256);

    const rows = 14;
    const cols = 28;
    for (let r = 0; r <= rows; r++) {
      const y = (r / rows) * 256;
      const latFactor = Math.sin((r / rows) * Math.PI);
      const count = Math.max(6, Math.round(cols * Math.max(0.25, latFactor)));
      const offset = (r % 2) * (512 / count) * 0.5;
      for (let c = 0; c < count; c++) {
        const x = ((c / count) * 512 + offset) % 512;
        const rad = 5.4;
        const grad = bctx.createRadialGradient(x, y, 0.5, x, y, rad);
        grad.addColorStop(0, '#444444');
        grad.addColorStop(0.7, '#b5b5b5');
        grad.addColorStop(1, '#ffffff');
        bctx.fillStyle = grad;
        bctx.beginPath();
        bctx.arc(x, y, rad, 0, Math.PI * 2);
        bctx.fill();
      }
    }
    const bumpMap = new THREE.CanvasTexture(bumpCanvas);

    // 2. Diffuse map (blanc pur + bande de visée subtile pour voir la rotation)
    const colorCanvas = makeCanvas(512, 256);
    const cctx = colorCanvas.getContext('2d');
    cctx.fillStyle = '#f9fafc';
    cctx.fillRect(0, 0, 512, 256);

    // Bande équatoriale discrète style balle de golf pro
    cctx.fillStyle = '#1d3557';
    cctx.fillRect(0, 122, 512, 6);
    cctx.fillStyle = '#e63946';
    cctx.fillRect(0, 128, 512, 4);

    // Marque circulaire aux pôles
    cctx.fillStyle = '#2ec4b6';
    for (let i = 0; i < 4; i++) {
      cctx.beginPath();
      cctx.arc(64 + i * 128, 126, 10, 0, Math.PI * 2);
      cctx.fill();
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.encoding = THREE.sRGBEncoding;

    return { map, bumpMap };
  }

  function createFairwayTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    // Bandes de tonte alternées
    ctx.fillStyle = '#4ea832';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#5bb83c';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(0, 0, 256, 128);

    // Grain léger
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,40,0,0.07)';
      ctx.fillRect(x, y, 2, 2);
    }
    return new THREE.CanvasTexture(c);
  }

  function createGreenTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6bd646';
    ctx.fillRect(0, 0, 256, 256);
    // Bandes fines veloutées
    ctx.fillStyle = '#79e352';
    for (let x = 0; x < 256; x += 64) {
      ctx.fillRect(x, 0, 32, 256);
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    return new THREE.CanvasTexture(c);
  }

  function createRoughTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#285c1e';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = Math.random();
      ctx.fillStyle = r < 0.35 ? '#1c4414' : r < 0.7 ? '#347126' : '#40822d';
      ctx.fillRect(x, y, 3, 5);
    }
    return new THREE.CanvasTexture(c);
  }

  function createSandTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e7c97e';
    ctx.fillRect(0, 0, 256, 256);

    // Ondulations de bunker ratissé
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = 'rgba(180,130,50,0.16)';
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const wy = y + Math.sin((x / 256) * Math.PI * 4) * 3;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(176,130,56,0.22)';
      ctx.stroke();
    }

    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,220,0.25)' : 'rgba(155,112,48,0.2)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    return new THREE.CanvasTexture(c);
  }

  function createWaterTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#189be0';
    ctx.fillRect(0, 0, 256, 256);

    // Caustiques stylisées
    ctx.strokeStyle = 'rgba(180, 240, 255, 0.32)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const cx = Math.random() * 256;
      const cy = Math.random() * 256;
      const rad = 14 + Math.random() * 24;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  function createCheckerMarkerTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function createWoodCrateTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');

    // Planches horizontales bois chaud
    const plankColors = ['#b07a44', '#a36d39', '#ba824a', '#9c6734'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = plankColors[i];
      ctx.fillRect(0, i * 64, 256, 64);
      ctx.fillStyle = '#5c3818';
      ctx.fillRect(0, i * 64, 256, 4);
    }

    // Grain du bois
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,220,170,0.08)' : 'rgba(60,30,10,0.12)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 28 + Math.random() * 40, 2);
    }

    // Traverse diagonale
    ctx.save();
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(20, 236);
    ctx.lineTo(236, 20);
    ctx.stroke();
    ctx.strokeStyle = '#5c3818';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.restore();

    // Cadre extérieur en bois foncé
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#7d4e24';
    ctx.strokeRect(11, 11, 234, 234);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#4a2b10';
    ctx.strokeRect(2, 2, 252, 252);

    // Clous métalliques aux 4 coins
    ctx.fillStyle = '#3a3f4a';
    [[14, 14], [242, 14], [14, 242], [242, 242]].forEach(([nx, ny]) => {
      ctx.beginPath();
      ctx.arc(nx, ny, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  window.GolfGame.Textures = {
    createGolfBallTextures,
    createWoodCrateTexture,
    createTerrainMaterial(type, width, depth) {
      const scale = 6;
      const rx = Math.max(1, width / scale);
      const ry = Math.max(1, depth / scale);
      let tex;
      let roughness = 0.85;
      let metalness = 0.02;

      switch (type) {
        case 'green':
          tex = createGreenTexture();
          roughness = 0.65;
          break;
        case 'rough':
          tex = createRoughTexture();
          roughness = 0.96;
          break;
        case 'sand':
          tex = createSandTexture();
          roughness = 0.95;
          break;
        case 'water':
          tex = createWaterTexture();
          configureRepeat(tex, rx * 0.8, ry * 0.8, true);
          return new THREE.MeshStandardMaterial({
            map: tex,
            color: 0x3ec5ff,
            roughness: 0.14,
            metalness: 0.15,
            transparent: true,
            opacity: 0.82
          });
        case 'fairway':
        default:
          tex = createFairwayTexture();
          roughness = 0.82;
          break;
      }

      configureRepeat(tex, rx, ry, true);
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness,
        metalness
      });
    },
    createCheckerMarkerTexture
  };
})();
