// Support complet Manette (Web Gamepad API : Xbox, PlayStation, Switch Pro) — Jeu + Caméra + Menus + Vibration
(function () {
  window.GolfGame = window.GolfGame || {};

  function applyRadialDeadzone(x, y, deadzone = 0.16) {
    const mag = Math.hypot(x, y);
    if (mag < deadzone) return { x: 0, y: 0, mag: 0 };
    const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
    const factor = scaled / mag;
    return { x: x * factor, y: y * factor, mag: scaled };
  }

  class GamepadController {
    constructor() {
      this.connected = false;
      this.gamepadIndex = null;
      this.gamepadName = '';
      this.prevButtons = [];
      this.activeGamepadMode = false;

      // Navigation fluide dans les menus (auto-répétition directionnelle)
      this.navCooldownX = 0;
      this.navCooldownY = 0;
      this.focusedEl = null;

      window.addEventListener('gamepadconnected', (e) => {
        this.connected = true;
        this.gamepadIndex = e.gamepad.index;
        this.gamepadName = e.gamepad.id || 'Manette';
        this.activeGamepadMode = true;
        if (window.GolfGame.ui) {
          window.GolfGame.ui.setGamepadConnected(true, this.gamepadName);
          window.GolfGame.ui.setInputMode('gamepad');
          window.GolfGame.ui.showCallout(
            '🎮 Manette connectée ! Stick G: Rouler · Stick D: Caméra · Select: Skins · Start: Réglages',
            '#2ec4b6'
          );
        }
      });

      window.addEventListener('gamepaddisconnected', (e) => {
        if (e.gamepad.index === this.gamepadIndex) {
          this.connected = false;
          this.gamepadIndex = null;
          this.clearMenuFocus();
          if (window.GolfGame.ui) {
            window.GolfGame.ui.setGamepadConnected(false);
            window.GolfGame.ui.setInputMode('keyboard');
            window.GolfGame.ui.showCallout('Manette déconnectée — retour Clavier/Souris', '#ffd166');
          }
        }
      });
    }

    _getGamepad() {
      if (!navigator.getGamepads) return null;
      const pads = navigator.getGamepads();
      if (!pads) return null;

      if (this.gamepadIndex !== null && pads[this.gamepadIndex]) {
        return pads[this.gamepadIndex];
      }

      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) {
          this.gamepadIndex = pads[i].index;
          if (!this.connected) {
            this.connected = true;
            this.gamepadName = pads[i].id || 'Manette';
            if (window.GolfGame.ui) {
              window.GolfGame.ui.setGamepadConnected(true, this.gamepadName);
            }
          }
          return pads[i];
        }
      }
      return null;
    }

    _btnVal(gp, idx) {
      const b = gp.buttons && gp.buttons[idx];
      if (!b) return 0;
      return typeof b === 'number' ? b : b.value || (b.pressed ? 1 : 0);
    }

    _btnPressed(gp, idx, threshold = 0.4) {
      const b = gp.buttons && gp.buttons[idx];
      if (!b) return false;
      return typeof b === 'number' ? b > threshold : b.pressed || b.value > threshold;
    }

    _justPressed(gp, idx) {
      return this._btnPressed(gp, idx) && !this.prevButtons[idx];
    }

    _justReleased(gp, idx) {
      return !this._btnPressed(gp, idx) && !!this.prevButtons[idx];
    }

    rumble(strong = 0.4, weak = 0.25, duration = 120) {
      const gp = this._getGamepad();
      if (!gp || !this.activeGamepadMode) return;
      try {
        const act = gp.vibrationActuator || (gp.hapticActuators && gp.hapticActuators[0]);
        if (act && act.playEffect) {
          act.playEffect('dual-rumble', {
            startDelay: 0,
            duration,
            weakMagnitude: Math.min(1, weak),
            strongMagnitude: Math.min(1, strong)
          });
        }
      } catch (e) {
        // Certains navigateurs / manettes ne supportent pas dual-rumble
      }
    }

    clearMenuFocus() {
      if (this.focusedEl) {
        this.focusedEl.classList.remove('gp-focus');
        this.focusedEl = null;
      }
    }

    _setFocus(el) {
      if (this.focusedEl && this.focusedEl !== el) {
        this.focusedEl.classList.remove('gp-focus');
      }
      this.focusedEl = el || null;
      if (this.focusedEl) {
        this.focusedEl.classList.add('gp-focus');
        if (this.focusedEl.scrollIntoView) {
          this.focusedEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    }

    _getMenuFocusables(ui) {
      if (ui.levelCompleteOpen) {
        const btn = document.getElementById('btn-close-lc');
        return btn ? [btn] : [];
      }
      if (ui.skinsOpen) {
        const items = Array.from(document.querySelectorAll('#skins-grid .skin-card, #btn-reset-skins'));
        return items;
      }
      if (ui.drawerOpen) {
        const items = Array.from(
          document.querySelectorAll(
            '#warp-buttons .warp-btn, #tuning-body input[type="checkbox"], #tuning-body input[type="range"], #btn-reset-config, #btn-export-config'
          )
        );
        return items;
      }
      return [];
    }

    _cycleTabs(selector, delta) {
      const tabs = Array.from(document.querySelectorAll(selector));
      if (tabs.length === 0) return;
      let idx = tabs.findIndex((t) => t.classList.contains('active'));
      if (idx < 0) idx = 0;
      const next = (idx + delta + tabs.length) % tabs.length;
      tabs[next].click();
      this.clearMenuFocus();
    }

    _handleMenuNavigation(gp, dt, ui) {
      const lx = gp.axes[0] || 0;
      const ly = gp.axes[1] || 0;
      const dUp = this._btnPressed(gp, 12) || ly < -0.55;
      const dDown = this._btnPressed(gp, 13) || ly > 0.55;
      const dLeft = this._btnPressed(gp, 14) || lx < -0.55;
      const dRight = this._btnPressed(gp, 15) || lx > 0.55;

      // Fermer avec B (1), Select (8) ou Start (9)
      if (this._justPressed(gp, 1)) {
        if (ui.levelCompleteOpen) ui.hideLevelCompleteModal();
        else if (ui.skinsOpen) ui.toggleSkinsModal(false);
        else if (ui.drawerOpen) ui.toggleDrawer(false);
        this.clearMenuFocus();
        return;
      }
      if (this._justPressed(gp, 8)) {
        if (ui.levelCompleteOpen) ui.hideLevelCompleteModal();
        else ui.toggleSkinsModal();
        this.clearMenuFocus();
        return;
      }
      if (this._justPressed(gp, 9)) {
        if (ui.levelCompleteOpen) ui.hideLevelCompleteModal();
        else ui.toggleDrawer();
        this.clearMenuFocus();
        return;
      }

      // Changer d'onglet avec LB (4) / RB (5)
      if (this._justPressed(gp, 4)) {
        if (ui.skinsOpen) this._cycleTabs('.skins-tab', -1);
        else if (ui.drawerOpen) this._cycleTabs('.tuning-tab', -1);
        window.GolfGame.sound.playJump('green');
      } else if (this._justPressed(gp, 5)) {
        if (ui.skinsOpen) this._cycleTabs('.skins-tab', 1);
        else if (ui.drawerOpen) this._cycleTabs('.tuning-tab', 1);
        window.GolfGame.sound.playJump('green');
      }

      const items = this._getMenuFocusables(ui);
      if (items.length === 0) {
        this.clearMenuFocus();
        return;
      }

      let curIdx = items.indexOf(this.focusedEl);
      if (curIdx < 0) {
        curIdx = 0;
        this._setFocus(items[0]);
      }

      // Navigation verticale (Haut/Bas)
      this.navCooldownY = Math.max(0, this.navCooldownY - dt);
      if ((dUp || dDown) && this.navCooldownY <= 0) {
        const step = ui.skinsOpen ? (dDown ? 1 : -1) : (dDown ? 1 : -1);
        // Dans la grille Skins (3 colonnes), Haut/Bas saute 3 cartes si possible
        let nextIdx = curIdx + step;
        if (ui.skinsOpen && items[curIdx].classList.contains('skin-card')) {
          const jump = dDown ? 3 : -3;
          if (curIdx + jump >= 0 && curIdx + jump < items.length) {
            nextIdx = curIdx + jump;
          }
        }
        nextIdx = (nextIdx + items.length) % items.length;
        this._setFocus(items[nextIdx]);
        this.navCooldownY = 0.19;
      } else if (!dUp && !dDown) {
        this.navCooldownY = 0;
      }

      // Navigation horizontale (Gauche/Droite) : ajuste les sliders OU déplace la sélection !
      this.navCooldownX = Math.max(0, this.navCooldownX - dt);
      const activeEl = this.focusedEl;
      if ((dLeft || dRight) && this.navCooldownX <= 0) {
        if (activeEl && activeEl.tagName === 'INPUT' && activeEl.type === 'range') {
          const step = parseFloat(activeEl.step) || 0.1;
          const min = parseFloat(activeEl.min);
          const max = parseFloat(activeEl.max);
          const cur = parseFloat(activeEl.value);
          const next = THREE.MathUtils.clamp(cur + (dRight ? step : -step), min, max);
          activeEl.value = next;
          activeEl.dispatchEvent(new Event('input', { bubbles: true }));
          this.navCooldownX = 0.08;
        } else {
          const nextIdx = (curIdx + (dRight ? 1 : -1) + items.length) % items.length;
          this._setFocus(items[nextIdx]);
          this.navCooldownX = 0.18;
        }
      } else if (!dLeft && !dRight) {
        this.navCooldownX = 0;
      }

      // Valider / Équiper / Acheter / Cocher avec A (0)
      if (this._justPressed(gp, 0) && activeEl) {
        if (activeEl.tagName === 'INPUT' && activeEl.type === 'checkbox') {
          activeEl.checked = !activeEl.checked;
          activeEl.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
          activeEl.click();
          // Re-rafraîchit le focus si le DOM de la grille a été reconstruit
          setTimeout(() => {
            const refreshed = this._getMenuFocusables(ui);
            if (refreshed.length > 0) {
              this._setFocus(refreshed[Math.min(curIdx, refreshed.length - 1)]);
            }
          }, 0);
        }
      }
    }

    // Retourne l'état analogique de déplacement + sprint + planeur pour ce frame
    update(dt, player, orbitCam, ui, world) {
      const result = {
        moveX: 0,
        moveY: 0,
        sprintHeld: false,
        glideHeld: false
      };

      const gp = this._getGamepad();
      if (!gp) return result;

      // Détecte une interaction manette pour basculer automatiquement les icônes HUD en mode Manette
      const ls = applyRadialDeadzone(gp.axes[0] || 0, gp.axes[1] || 0, 0.16);
      const rs = applyRadialDeadzone(gp.axes[2] || 0, gp.axes[3] || 0, 0.16);
      const anyBtn = gp.buttons && gp.buttons.some((b) => (typeof b === 'number' ? b > 0.4 : b.pressed || b.value > 0.4));

      if (ls.mag > 0 || rs.mag > 0 || anyBtn) {
        window.GolfGame.sound.init();
        if (!this.activeGamepadMode) {
          this.activeGamepadMode = true;
          if (ui) ui.setInputMode('gamepad');
        }
      }

      // Si un menu est ouvert : la manette pilote entièrement le menu !
      if (ui && ui.isAnyMenuOpen()) {
        this._handleMenuNavigation(gp, dt, ui);
        this._snapshotButtons(gp);
        return result;
      } else if (this.focusedEl) {
        this.clearMenuFocus();
      }

      // --- Menus accessibles à la volée ---
      if (this._justPressed(gp, 8)) {
        // Select / Back / View -> Boutique Quille si devant elle, sinon Menu Skins
        if (player.nearShopNpc) {
          ui.openShopAtQuille();
        } else {
          ui.toggleSkinsModal();
        }
        this._snapshotButtons(gp);
        return result;
      }
      if (this._justPressed(gp, 9)) {
        // Start / Options / Menu -> Labo Réglages
        ui.toggleDrawer();
        this._snapshotButtons(gp);
        return result;
      }

      // --- Caméra Stick Droit & Recentrage LB (4) ---
      if (rs.mag > 0 && orbitCam) {
        orbitCam.applyStickInput(rs.x, rs.y, dt);
      }
      if (this._justPressed(gp, 4) && orbitCam) {
        orbitCam.recenterBehind(player.facingDir);
      }

      // --- Respawn Checkpoint sur R3 (11) ---
      if (this._justPressed(gp, 11)) {
        player.respawn(false);
        const cp = world ? world.getActiveCheckpoint() : null;
        ui.showCallout(`↺ Retour : ${cp ? cp.label : 'Checkpoint'}`, '#2ee68a');
      }

      // --- Déplacement analogique Stick Gauche ---
      result.moveX = ls.x;
      result.moveY = ls.y;

      // --- Sprint : LT / L2 (6) ou L3 (10) ---
      result.sprintHeld = this._btnVal(gp, 6) > 0.25 || this._btnPressed(gp, 10);

      // --- Planeur : RT / R2 (7) ---
      result.glideHeld = this._btnVal(gp, 7) > 0.25;

      // --- Saut / Double Saut (Wedge Aérien) / Super Rebond Rodéo : A / Croix (0) ---
      if (this._justPressed(gp, 0)) {
        player.onJumpPress();
      } else if (this._justReleased(gp, 0)) {
        player.onJumpRelease();
      }

      // Calcul de la direction de visée pour les clubs
      const fwd = orbitCam.getForwardXZ();
      const right = orbitCam.getRightXZ();
      const aim = new THREE.Vector3();
      if (ls.mag > 0.05) {
        aim.addScaledVector(right, ls.x).addScaledVector(fwd, -ls.y).normalize();
      } else {
        aim.copy(fwd);
      }

      // --- Les 5 Clubs directement accessibles sur la manette ! ---
      // 1. Fer Hydro : RB / R1 (5) ou D-Pad Haut (12)
      if (this._justPressed(gp, 5) || this._justPressed(gp, 12)) {
        player.triggerClub('hydro', aim);
      }
      // 2. Sand Wedge : Y / Triangle (3) ou D-Pad Gauche (14)
      if (this._justPressed(gp, 3) || this._justPressed(gp, 14)) {
        player.triggerClub('sand', aim);
      }
      // 4. Driver Turbo : X / Carré (2) ou D-Pad Droite (15)
      if (this._justPressed(gp, 2) || this._justPressed(gp, 15)) {
        player.triggerClub('driver', aim);
      }
      // 5. Maillet Rodéo : B / Rond (1) ou D-Pad Bas (13)
      if (this._justPressed(gp, 1) || this._justPressed(gp, 13)) {
        player.triggerClub('rodeo', aim);
      }

      this._snapshotButtons(gp);
      return result;
    }

    _snapshotButtons(gp) {
      if (!gp || !gp.buttons) return;
      for (let i = 0; i < gp.buttons.length; i++) {
        this.prevButtons[i] = this._btnPressed(gp, i);
      }
    }
  }

  window.GolfGame.GamepadController = GamepadController;
})();
