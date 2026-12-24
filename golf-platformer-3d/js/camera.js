// Caméra 3e personne orbitale fluide (Pointer Lock + glisser souris + zoom + FOV dynamique + shake)
(function () {
  window.GolfGame = window.GolfGame || {};

  class OrbitCamera {
    constructor(camera, domElement) {
      this.camera = camera;
      this.domElement = domElement;

      this.yaw = 0;         // 0 regarde vers -Z (les pistes de terrains)
      this.pitch = 0.34;    // léger plongée agréable
      this.distance = window.GolfGame.CONFIG.controls.cameraDistance;
      this.targetPos = new THREE.Vector3(0, 1.5, 0);
      this.currentPos = new THREE.Vector3(0, 5, 11);

      this.baseFov = 60;
      this.targetFov = 60;
      this.shakeTime = 0;
      this.shakeIntensity = 0;

      this.isDragging = false;
      this.lastMouseX = 0;
      this.lastMouseY = 0;
      this.isPointerLocked = false;

      this._bindEvents();
    }

    _bindEvents() {
      const el = this.domElement;

      el.addEventListener('mousedown', (e) => {
        if (e.button === 2 || e.button === 0) {
          this.isDragging = true;
          this.lastMouseX = e.clientX;
          this.lastMouseY = e.clientY;
        }
      });

      window.addEventListener('mouseup', () => {
        this.isDragging = false;
      });

      window.addEventListener('mousemove', (e) => {
        const sens = window.GolfGame.CONFIG.controls.mouseSensitivity;
        if (this.isPointerLocked) {
          this.yaw -= e.movementX * sens;
          this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * sens, -0.15, 1.22);
        } else if (this.isDragging) {
          const dx = e.clientX - this.lastMouseX;
          const dy = e.clientY - this.lastMouseY;
          this.lastMouseX = e.clientX;
          this.lastMouseY = e.clientY;
          this.yaw -= dx * sens * 1.35;
          this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sens * 1.35, -0.15, 1.22);
        }
      });

      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.distance = THREE.MathUtils.clamp(this.distance + e.deltaY * 0.008, 5.0, 22.0);
        window.GolfGame.CONFIG.controls.cameraDistance = this.distance;
      }, { passive: false });

      el.addEventListener('contextmenu', (e) => e.preventDefault());

      document.addEventListener('pointerlockchange', () => {
        this.isPointerLocked = document.pointerLockElement === el;
        if (window.GolfGame.ui) {
          window.GolfGame.ui.setPointerLockState(this.isPointerLocked);
        }
      });
    }

    requestLock() {
      if (this.domElement.requestPointerLock) {
        this.domElement.requestPointerLock();
      }
    }

    exitLock() {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    }

    addShake(intensity, duration = 0.25) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    pulseFov(fovBoost) {
      this.targetFov = this.baseFov + fovBoost;
    }

    applyStickInput(rx, ry, dt) {
      const yawSpeed = 2.6;
      const pitchSpeed = 1.9;
      this.yaw -= rx * yawSpeed * dt;
      this.pitch = THREE.MathUtils.clamp(this.pitch + ry * pitchSpeed * dt, -0.15, 1.22);
    }

    recenterBehind(forwardDir) {
      if (!forwardDir || forwardDir.lengthSq() < 0.001) return;
      this.yaw = Math.atan2(-forwardDir.x, -forwardDir.z);
    }

    getForwardXZ() {
      return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    }

    getRightXZ() {
      return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
    }

    update(dt, ballPos, ballVel) {
      const cfg = window.GolfGame.CONFIG.controls;
      this.distance = cfg.cameraDistance;

      // Retour doux du FOV vers la base + léger élargissement à haute vitesse
      const horizSpeed = Math.hypot(ballVel.x, ballVel.z);
      const speedFov = Math.min(12, Math.max(0, (horizSpeed - 15) * 0.7));
      const desiredFov = Math.max(this.baseFov + speedFov, this.targetFov);
      this.targetFov = THREE.MathUtils.lerp(this.targetFov, this.baseFov, Math.min(1, dt * 4.5));
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, Math.min(1, dt * 8));
      this.camera.updateProjectionMatrix();

      // Cible de caméra légèrement au-dessus de la balle avec un léger look-ahead
      const desiredTarget = new THREE.Vector3(
        ballPos.x + ballVel.x * 0.05,
        ballPos.y + 1.05,
        ballPos.z + ballVel.z * 0.05
      );
      this.targetPos.lerp(desiredTarget, Math.min(1, dt * 14));

      // Position sphérique autour de la cible
      const horizDist = Math.cos(this.pitch) * this.distance;
      const vertOffset = Math.sin(this.pitch) * this.distance + cfg.cameraHeight * 0.28;

      const desiredPos = new THREE.Vector3(
        this.targetPos.x + Math.sin(this.yaw) * horizDist,
        this.targetPos.y + vertOffset,
        this.targetPos.z + Math.cos(this.yaw) * horizDist
      );

      // Empêcher la caméra de passer sous le niveau d'eau / sol bas
      if (desiredPos.y < -0.1) desiredPos.y = -0.1;

      this.currentPos.lerp(desiredPos, Math.min(1, dt * 16));

      // Tremblement caméra (Rodéo / Sand Blast / Driver)
      const finalPos = this.currentPos.clone();
      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        const mag = this.shakeIntensity * Math.max(0, this.shakeTime * 3.5);
        finalPos.x += (Math.random() - 0.5) * mag;
        finalPos.y += (Math.random() - 0.5) * mag;
        finalPos.z += (Math.random() - 0.5) * mag;
        if (this.shakeTime <= 0) this.shakeIntensity = 0;
      }

      this.camera.position.copy(finalPos);
      this.camera.lookAt(this.targetPos);
    }
  }

  window.GolfGame.OrbitCamera = OrbitCamera;
})();
