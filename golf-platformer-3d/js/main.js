// Point d'entrée principal : scène Three.js, lumières, entrées AZERTY/QWERTY et boucle de jeu
(function () {
  window.GolfGame = window.GolfGame || {};

  function initGame() {
    const container = document.getElementById('viewport');

    // Renderer WebGL
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // Scène & Caméra
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 320);

    // Éclairage ensoleillé chaleureux
    const hemiLight = new THREE.HemisphereLight(0xdaf3ff, 0x3b6e28, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff6e0, 1.15);
    sunLight.position.set(42, 68, 32);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 220;
    const d = 95;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight);

    // Construction des systèmes du jeu
    const skinManager = new window.GolfGame.SkinManager();
    const world = new window.GolfGame.TestWorld(scene, skinManager);
    const particles = new window.GolfGame.ParticleSystem(scene);
    const enemyManager = new window.GolfGame.EnemyManager(scene, world, particles);
    const clubViz = new window.GolfGame.ClubVisualizer(scene);
    clubViz.setClubSkin(skinManager.equippedClubSkin);
    const gliderManager = new window.GolfGame.GliderManager(scene, particles);
    const trailManager = new window.GolfGame.TrailManager(scene, particles);
    const eyeManager = new window.GolfGame.EyeManager(window.GolfGame.CONFIG.physics.ballRadius);
    const orbitCam = new window.GolfGame.OrbitCamera(camera, renderer.domElement);
    const gamepad = new window.GolfGame.GamepadController();
    const player = new window.GolfGame.GolfBallPlayer(scene, world, particles, clubViz, orbitCam, skinManager, gliderManager, trailManager, eyeManager);
    const ui = new window.GolfGame.GameUI(player, orbitCam, skinManager, world, gliderManager, clubViz, trailManager, enemyManager, eyeManager);

    window.GolfGame.skinManager = skinManager;
    window.GolfGame.gliderManager = gliderManager;
    window.GolfGame.trailManager = trailManager;
    window.GolfGame.eyeManager = eyeManager;
    window.GolfGame.clubViz = clubViz;
    window.GolfGame.gamepad = gamepad;
    window.GolfGame.enemyManager = enemyManager;
    window.GolfGame.world = world;
    window.GolfGame.player = player;
    window.GolfGame.orbitCam = orbitCam;
    window.GolfGame.ui = ui;

    // État du clavier (basé sur e.code => fonctionne identiquement en AZERTY ZQSD et QWERTY WASD !)
    const keys = {};

    function getMoveInputVector(padMoveX = 0, padMoveY = 0) {
      const fwd = orbitCam.getForwardXZ();
      const right = orbitCam.getRightXZ();
      const v = new THREE.Vector3();

      if (keys['KeyW'] || keys['ArrowUp']) v.add(fwd);
      if (keys['KeyS'] || keys['ArrowDown']) v.sub(fwd);
      if (keys['KeyD'] || keys['ArrowRight']) v.add(right);
      if (keys['KeyA'] || keys['ArrowLeft']) v.sub(right);

      if (v.lengthSq() > 0.001) {
        v.normalize();
      } else if (Math.hypot(padMoveX, padMoveY) > 0.001) {
        // Stick analogique : conserve l'amplitude (0..1) pour doser la vitesse !
        v.addScaledVector(right, padMoveX);
        v.addScaledVector(fwd, -padMoveY);
        if (v.length() > 1) v.normalize();
      }
      return v;
    }

    function getAimDir() {
      const move = getMoveInputVector();
      return move.lengthSq() > 0.01 ? move : orbitCam.getForwardXZ();
    }

    // Clic sur le canvas : verrouille la souris ou déclenche le club sélectionné si déjà verrouillé
    renderer.domElement.addEventListener('mousedown', (e) => {
      window.GolfGame.sound.init();
      if (e.button === 0 && !ui.isAnyMenuOpen()) {
        if (orbitCam.isPointerLocked) {
          player.triggerClub(player.selectedClub, getAimDir());
        }
      }
    });

    renderer.domElement.addEventListener('dblclick', () => {
      if (!ui.isAnyMenuOpen() && !orbitCam.isPointerLocked) {
        orbitCam.requestLock();
      }
    });

    window.addEventListener('keydown', (e) => {
      // Éviter de déclencher si l'utilisateur édite un slider/input
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        if (e.code === 'Tab' || e.code === 'Escape') {
          e.preventDefault();
          ui.toggleDrawer(false);
        }
        return;
      }

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }

      const firstPress = !keys[e.code];
      keys[e.code] = true;
      if (!firstPress) return;

      window.GolfGame.sound.init();
      if (gamepad.activeGamepadMode) {
        gamepad.activeGamepadMode = false;
        gamepad.clearMenuFocus();
        ui.setInputMode('keyboard');
      }

      // Ouverture / fermeture du panneau de réglages mécaniques
      if (e.code === 'Tab') {
        ui.toggleDrawer();
        return;
      }

      // Ouverture / fermeture du vestiaire Skins (ou Boutique Quille si proche d'elle)
      if (e.code === 'KeyK') {
        if (!ui.skinsOpen && player.nearShopNpc) {
          ui.openShopAtQuille();
        } else {
          ui.toggleSkinsModal();
        }
        return;
      }

      // Parler à la Quille Marchande devant son stand
      if ((e.code === 'Enter' || e.code === 'KeyI') && player.nearShopNpc && !ui.isAnyMenuOpen()) {
        ui.openShopAtQuille();
        return;
      }

      if (e.code === 'Escape') {
        if (ui.skinsOpen) ui.toggleSkinsModal(false);
        if (ui.levelCompleteOpen) ui.hideLevelCompleteModal();
        return;
      }

      if (ui.skinsOpen || ui.levelCompleteOpen) return;

      // Respawn au dernier Point de Passage actif
      if (e.code === 'Backspace') {
        player.respawn(false);
        const cp = world.getActiveCheckpoint();
        ui.showCallout(`↺ Retour : ${cp ? cp.label : 'Checkpoint'}`, '#2ee68a');
        return;
      }

      // Saut / Double Saut (Wedge Aérien) / Super Rebond Rodéo
      if (e.code === 'Space') {
        player.onJumpPress();
        return;
      }

      const aim = getAimDir();

      // Raccourcis directs des 5 clubs ! (Shift est désormais dédié au Sprint)
      if (e.code === 'Digit1' || e.code === 'KeyF') {
        player.triggerClub('hydro', aim);
      } else if (e.code === 'Digit2' || e.code === 'KeyE' || e.code === 'KeyR') {
        player.triggerClub('sand', aim);
      } else if (e.code === 'Digit3') {
        player.triggerClub('lob', aim);
      } else if (e.code === 'Digit4' || e.code === 'KeyX') {
        player.triggerClub('driver', aim);
      } else if (e.code === 'Digit5' || e.code === 'KeyC' || e.code === 'ControlLeft') {
        player.triggerClub('rodeo', aim);
      }
    });

    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
      if (e.code === 'Space') {
        player.onJumpRelease();
      }
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Boucle principale
    const clock = new THREE.Clock();
    let elapsed = 0;

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      const gpState = gamepad.update(dt, player, orbitCam, ui, world);
      const menuBlocked = ui.skinsOpen || ui.levelCompleteOpen;
      const moveVec = menuBlocked ? new THREE.Vector3() : getMoveInputVector(gpState.moveX, gpState.moveY);
      const glideKeyHeld = !menuBlocked && (!!keys['KeyG'] || !!keys['KeyV'] || gpState.glideHeld);
      const sprintHeld = !menuBlocked && (!!keys['ShiftLeft'] || !!keys['ShiftRight'] || gpState.sprintHeld);
      const ballSpeed = Math.hypot(player.vel.x, player.vel.z);
      skinManager.update(dt, elapsed, ballSpeed);
      player.update(dt, moveVec, elapsed, glideKeyHeld, sprintHeld);
      enemyManager.update(dt, elapsed, player);
      world.update(dt, elapsed);
      particles.update(dt);
      orbitCam.update(dt, player.pos, player.vel);
      ui.update(dt);

      renderer.render(scene, camera);
    }

    ui.showCallout('Bienvenue sur le Parcours Test ! Testez les 5 clubs [1–5]', '#6ce048');
    animate();
  }

  window.addEventListener('DOMContentLoaded', initGame);
})();
