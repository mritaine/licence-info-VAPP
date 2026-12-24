// HUD temps réel + Panneau de réglages mécaniques en direct + Téléportation rapide de test
(function () {
  window.GolfGame = window.GolfGame || {};

  const CLUB_ORDER = ['hydro', 'sand', 'lob', 'driver', 'rodeo'];
  const CLUB_ICONS = {
    hydro: '🌊',
    sand: '🏜️',
    lob: '🪶',
    driver: '⚡',
    rodeo: '🔨'
  };

  const CLUB_SHORT_KEYS = {
    hydro: '1/F',
    sand: '2/E',
    lob: '3',
    driver: '4/X',
    rodeo: '5/C'
  };

  const CLUB_GAMEPAD_KEYS = {
    hydro: 'R1',
    sand: 'Y/△',
    lob: 'A×2',
    driver: 'X/□',
    rodeo: 'B/○'
  };

  const WARP_ZONES = [
    { label: '⛳ Hub Central', pos: [0, 1.0, 0], yaw: 0 },
    { label: '🏁 Pistes Terrains', pos: [0, 1.0, -14], yaw: 0 },
    { label: '🌊 Lac Ricochets', pos: [12, 1.0, 0], yaw: -Math.PI / 2 },
    { label: '🏜️ Fosse Sable', pos: [0, -1.2, 27], yaw: Math.PI },
    { label: '⚡ Rampe Driver', pos: [-20, 1.0, -6], yaw: Math.PI / 2 },
    { label: '🪶 Tour 2×Saut', pos: [-22, 1.0, 8], yaw: Math.PI },
    { label: '🪂 Zone Planeur', pos: [26, 11.4, -35], yaw: -Math.PI / 3 },
    { label: '🔨 Arène Rodéo', pos: [-23, 1.0, -29], yaw: Math.PI / 2 }
  ];

  class GameUI {
    constructor(player, orbitCam, skinManager, world, gliderManager, clubViz, trailManager, enemyManager, eyeManager) {
      this.player = player;
      this.orbitCam = orbitCam;
      this.skinManager = skinManager;
      this.world = world;
      this.gliderManager = gliderManager;
      this.clubViz = clubViz;
      this.trailManager = trailManager;
      this.enemyManager = enemyManager;
      this.eyeManager = eyeManager;

      this.terrainPill = document.getElementById('terrain-pill');
      this.terrainNameEl = document.getElementById('terrain-name');
      this.terrainMultEl = document.getElementById('terrain-mult');
      this.speedValueEl = document.getElementById('speed-value');
      this.statusEl = document.getElementById('ball-status');
      this.checkpointNameEl = document.getElementById('checkpoint-name');
      this.npcsPillEl = document.getElementById('npcs-pill');
      this.npcsCountEl = document.getElementById('npcs-count');
      this.goldTeesCountEl = document.getElementById('gold-tees-count');
      this.teesPillEl = document.getElementById('tees-pill');
      this.teesCountEl = document.getElementById('tees-count');
      this.enemiesPillEl = document.getElementById('enemies-pill');
      this.enemiesCountEl = document.getElementById('enemies-count');
      this.shopPromptEl = document.getElementById('shop-prompt');
      this.shopPromptTextEl = document.getElementById('shop-prompt-text');
      this.gamepadPillEl = document.getElementById('gamepad-pill');
      this.controlsMiniEl = document.getElementById('controls-mini');
      this.gliderKeyPillEl = document.getElementById('glider-key-pill');
      this.inputMode = 'keyboard';
      this.levelCompleteModal = document.getElementById('level-complete-modal');
      this.lcStatsEl = document.getElementById('lc-stats');
      this.levelCompleteOpen = false;
      this.calloutEl = document.getElementById('callout-banner');
      this.zoneHelpEl = document.getElementById('zone-help-banner');
      this.zoneHelpIconEl = document.getElementById('zone-help-icon');
      this.zoneHelpTitleEl = document.getElementById('zone-help-title');
      this.zoneHelpTextEl = document.getElementById('zone-help-text');
      this.lastHelpZoneId = null;
      this.clubBarEl = document.getElementById('club-bar');
      this.lockHintEl = document.getElementById('lock-hint');

      this.gliderHudEl = document.getElementById('glider-hud');
      this.gliderIconEl = document.getElementById('glider-hud-icon');
      this.gliderLabelEl = document.getElementById('glider-hud-label');
      this.gliderFillEl = document.getElementById('glider-bar-fill');
      this.gliderTimeEl = document.getElementById('glider-time-text');

      this.tuningDrawer = document.getElementById('tuning-drawer');
      this.tuningBody = document.getElementById('tuning-body');
      this.btnTuning = document.getElementById('btn-tuning');
      this.btnRespawn = document.getElementById('btn-respawn');
      this.btnSound = document.getElementById('btn-sound');

      this.btnSkins = document.getElementById('btn-skins');
      this.skinsCountEl = document.getElementById('skins-count');
      this.skinsModal = document.getElementById('skins-modal');
      this.skinsGrid = document.getElementById('skins-grid');
      this.skinsProgressEl = document.getElementById('skins-progress-text');
      this.eqPreviewCanvas = null;

      this.drawerOpen = false;
      this.skinsOpen = false;
      this.activeTab = 'physics';
      this.activeSkinTab = 'balls'; // 'balls' | 'gliders'
      this.calloutTimer = 0;
      this.clubCards = {};

      this._buildClubBar();
      this._buildTuningControls();
      this._bindButtons();

      if (this.skinManager) {
        this.skinManager.onChange(() => {
          this.renderSkinsMenu();
          this.updateSkinsBadge();
        });
        this.updateSkinsBadge();
      }
      if (this.gliderManager) {
        this.gliderManager.onChange(() => {
          this.renderSkinsMenu();
        });
      }
      if (this.trailManager) {
        this.trailManager.onChange(() => {
          this.renderSkinsMenu();
        });
      }
      if (this.eyeManager) {
        this.eyeManager.onChange(() => {
          this.renderSkinsMenu();
          this.updateSkinsBadge();
        });
      }
      this.renderSkinsMenu();
    }

    _buildClubBar() {
      this.clubBarEl.innerHTML = '';
      const clubs = window.GolfGame.CONFIG.clubs;

      CLUB_ORDER.forEach((id) => {
        const c = clubs[id];
        const card = document.createElement('button');
        card.className = 'club-card';
        card.title = `${c.name} [${c.keyHint}] — ${c.desc}`;
        card.style.setProperty('--club-color', c.color);
        card.innerHTML = `
          <div class="club-cooldown"></div>
          <span class="club-icon">${CLUB_ICONS[id]}</span>
          <span class="club-key">${CLUB_SHORT_KEYS[id]}</span>
        `;
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          this.player.triggerClub(id);
        });
        this.clubBarEl.appendChild(card);
        this.clubCards[id] = {
          el: card,
          cdOverlay: card.querySelector('.club-cooldown'),
          keyEl: card.querySelector('.club-key')
        };
      });
    }

    _bindButtons() {
      this.btnTuning.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleDrawer();
      });

      this.btnRespawn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.player.respawn(false);
        const cp = this.world ? this.world.getActiveCheckpoint() : null;
        this.showCallout(`↺ Retour : ${cp ? cp.label : 'Checkpoint'}`, '#2ee68a');
      });

      this.btnSound.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = !window.GolfGame.sound.enabled;
        window.GolfGame.sound.setEnabled(next);
        this.btnSound.textContent = next ? '🔊 Son' : '🔇 Muet';
      });

      document.querySelectorAll('.tuning-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tuning-tab').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.activeTab = btn.dataset.tab;
          this._renderTuningTab();
        });
      });

      document.getElementById('btn-reset-config').addEventListener('click', () => {
        window.GolfGame.resetConfig();
        this._renderTuningTab();
        this.showCallout('Réglages réinitialisés par défaut', '#2ec4b6');
      });

      document.getElementById('btn-export-config').addEventListener('click', () => {
        const json = JSON.stringify(window.GolfGame.CONFIG, null, 2);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(json).then(() => {
            this.showCallout('Config JSON copiée dans le presse-papiers !', '#6ce048');
          });
        } else {
          console.log(json);
          this.showCallout('Config affichée dans la console (F12)', '#6ce048');
        }
      });

      document.getElementById('btn-close-drawer').addEventListener('click', () => {
        this.toggleDrawer(false);
      });

      // Boutons du menu Skins
      if (this.btnSkins) {
        this.btnSkins.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleSkinsModal();
        });
      }

      document.getElementById('btn-close-skins').addEventListener('click', () => {
        this.toggleSkinsModal(false);
      });

      this.skinsModal.addEventListener('click', (e) => {
        if (e.target === this.skinsModal) this.toggleSkinsModal(false);
      });

      document.getElementById('btn-reset-skins').addEventListener('click', () => {
        if (!this.skinManager) return;
        this.skinManager.resetCollection();
        if (this.gliderManager) this.gliderManager.resetUnlocked();
        if (this.eyeManager) this.eyeManager.resetCollection();
        this.player.applyEquippedSkin(false);
        if (this.clubViz) this.clubViz.setClubSkin('steel');
        if (this.world) {
          this.world.syncNpcBalls();
          this.world.syncGoldTees();
          this.world.syncIronTees();
        }
        this.showCallout('PNJ, Tees, planeurs et points de compétence réinitialisés !', '#ffd166');
      });

      const closeLcBtn = document.getElementById('btn-close-lc');
      if (closeLcBtn) {
        closeLcBtn.addEventListener('click', () => this.hideLevelCompleteModal());
      }
      if (this.levelCompleteModal) {
        this.levelCompleteModal.addEventListener('click', (e) => {
          if (e.target === this.levelCompleteModal) this.hideLevelCompleteModal();
        });
      }

      if (this.shopPromptEl) {
        this.shopPromptEl.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openShopAtQuille();
        });
      }

      document.querySelectorAll('.skins-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.skins-tab').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.activeSkinTab = btn.dataset.skintab;
          this.renderSkinsMenu();
        });
      });
    }

    isAnyMenuOpen() {
      return this.drawerOpen || this.skinsOpen || this.levelCompleteOpen;
    }

    showLevelCompleteModal() {
      if (!this.levelCompleteModal || !this.skinManager) return;
      this.levelCompleteOpen = true;
      if (this.drawerOpen) this.toggleDrawer(false);
      if (this.skinsOpen) this.toggleSkinsModal(false);
      this.orbitCam.exitLock();
      const sm = this.skinManager;
      if (this.lcStatsEl) {
        this.lcStatsEl.innerHTML = `
          <div class="lc-stat-box"><div class="lc-stat-val">😊 ${sm.getRescuedNpcCount()}/${sm.totalNpcs}</div><div class="lc-stat-lbl">Balles sauvées</div></div>
          <div class="lc-stat-box"><div class="lc-stat-val">🌟 ${sm.getCollectedGoldTeeCount()}/${sm.totalGoldTees}</div><div class="lc-stat-lbl">Tees en Or</div></div>
          <div class="lc-stat-box"><div class="lc-stat-val">📍 ${sm.getCollectedTeeCount()}/${sm.totalTees}</div><div class="lc-stat-lbl">Tees en Fer</div></div>
        `;
      }
      this.levelCompleteModal.classList.add('open');
    }

    hideLevelCompleteModal() {
      this.levelCompleteOpen = false;
      if (this.levelCompleteModal) this.levelCompleteModal.classList.remove('open');
    }

    toggleDrawer(force) {
      this.drawerOpen = typeof force === 'boolean' ? force : !this.drawerOpen;
      if (this.drawerOpen && this.skinsOpen) this.toggleSkinsModal(false);
      this.tuningDrawer.classList.toggle('open', this.drawerOpen);
      if (this.drawerOpen) {
        this.orbitCam.exitLock();
        this._renderTuningTab();
      }
    }

    toggleSkinsModal(force) {
      this.skinsOpen = typeof force === 'boolean' ? force : !this.skinsOpen;
      if (this.skinsOpen && this.drawerOpen) this.toggleDrawer(false);
      this.skinsModal.classList.toggle('open', this.skinsOpen);
      if (this.skinsOpen) {
        this.orbitCam.exitLock();
        this.renderSkinsMenu();
      }
    }

    openShopAtQuille() {
      this.activeSkinTab = 'gliders';
      document.querySelectorAll('.skins-tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.skintab === 'gliders');
      });
      window.GolfGame.sound.playShopGreet();
      this.toggleSkinsModal(true);
    }

    flashSkinsButton() {
      if (!this.btnSkins) return;
      this.btnSkins.classList.remove('flash');
      void this.btnSkins.offsetWidth;
      this.btnSkins.classList.add('flash');
    }

    updateSkinsBadge() {
      if (!this.skinManager || !this.skinsCountEl) return;
      const gotBalls = this.skinManager.getUnlockedCollectibleCount();
      const totalBalls = this.skinManager.getTotalCollectibleCount();
      const gotTees = this.skinManager.getCollectedTeeCount();
      const totalTees = this.skinManager.totalTees || 24;
      const gotGoldTees = this.skinManager.getCollectedGoldTeeCount();
      const totalGoldTees = this.skinManager.totalGoldTees || 5;
      const goldBalance = this.skinManager.getGoldTeeBalance();
      const gotNpcs = this.skinManager.getRescuedNpcCount();
      const totalNpcs = this.skinManager.totalNpcs || 8;
      const gotGoldClub = this.skinManager.isClubSkinUnlocked('gold') ? 1 : 0;
      const unlockableEyes = this.eyeManager ? this.eyeManager.catalog.filter((e) => !!e.skillPointId) : [];
      const gotEyes = unlockableEyes.filter((e) => this.eyeManager.isUnlocked(e.id)).length;

      this.skinsCountEl.textContent = `${gotBalls + gotGoldClub + gotEyes}/${totalBalls + 1 + unlockableEyes.length}`;

      if (this.npcsCountEl) {
        this.npcsCountEl.textContent = `${gotNpcs} / ${totalNpcs}`;
      }
      if (this.npcsPillEl) {
        this.npcsPillEl.classList.toggle('all-rescued', totalNpcs > 0 && gotNpcs >= totalNpcs);
      }
      if (this.goldTeesCountEl) {
        this.goldTeesCountEl.textContent = `${goldBalance} (${gotGoldTees}/${totalGoldTees})`;
      }
      if (this.teesCountEl) {
        this.teesCountEl.textContent = `${gotTees} / ${totalTees}`;
      }
      if (this.teesPillEl) {
        this.teesPillEl.classList.toggle('all-collected', totalTees > 0 && gotTees >= totalTees);
      }
      if (this.skinsProgressEl) {
        this.skinsProgressEl.textContent = `Balles : ${gotNpcs}/${totalNpcs} · Or : ${goldBalance} dispo (${gotGoldTees}/${totalGoldTees}) · Fer : ${gotTees}/${totalTees}`;
      }
    }

    renderSkinsMenu() {
      if (!this.skinsGrid) return;
      this.skinsGrid.innerHTML = '';
      this.eqPreviewCanvas = null;

      if (this.activeSkinTab === 'eyes') {
        this._renderEyesTab();
        return;
      }

      if (this.activeSkinTab === 'clubs') {
        this._renderClubsTab();
        return;
      }

      if (this.activeSkinTab === 'gliders') {
        this._renderGlidersTab();
        return;
      }

      if (this.activeSkinTab === 'trails') {
        this._renderTrailsTab();
        return;
      }

      if (!this.skinManager) return;

      this.skinManager.catalog.forEach((skin) => {
        const unlocked = this.skinManager.isUnlocked(skin.id);
        const equipped = this.skinManager.equippedId === skin.id;

        const card = document.createElement('div');
        card.className = `skin-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}`;
        card.style.setProperty('--skin-accent', skin.accent);

        // Aperçu visuel de la balle
        const previewWrap = document.createElement('div');
        previewWrap.className = 'skin-preview-wrap';

        if (skin.id === 'classic') {
          const orb = document.createElement('div');
          orb.className = 'skin-orb-classic';
          previewWrap.appendChild(orb);
        } else if (skin.id === 'obsidian') {
          const orb = document.createElement('div');
          orb.className = 'skin-orb-obsidian';
          previewWrap.appendChild(orb);
        } else if (skin.id === 'equalizer') {
          const cv = document.createElement('canvas');
          cv.width = 96;
          cv.height = 96;
          previewWrap.appendChild(cv);
          this.eqPreviewCanvas = cv;
        }

        if (!unlocked) {
          const lock = document.createElement('div');
          lock.className = 'skin-lock-overlay';
          lock.textContent = '🔒';
          previewWrap.appendChild(lock);
        }

        card.appendChild(previewWrap);

        const title = document.createElement('div');
        title.className = 'skin-title';
        title.textContent = skin.name;
        card.appendChild(title);

        const sub = document.createElement('div');
        sub.className = 'skin-sub';
        sub.textContent = skin.subtitle;
        card.appendChild(sub);

        const desc = document.createElement('div');
        desc.className = 'skin-desc';
        desc.textContent = skin.description;
        card.appendChild(desc);

        if (!unlocked) {
          const hint = document.createElement('div');
          hint.className = 'skin-hint';
          hint.textContent = `📍 ${skin.hint}`;
          card.appendChild(hint);
        }

        const btn = document.createElement('button');
        btn.className = `skin-action-btn ${equipped ? 'is-equipped' : ''}`;
        if (!unlocked) {
          btn.textContent = 'Verrouillé';
          btn.disabled = true;
        } else if (equipped) {
          btn.textContent = '✓ Équipé';
        } else {
          btn.textContent = 'Équiper';
        }

        const doEquip = () => {
          if (!unlocked || equipped) return;
          this.skinManager.equip(skin.id);
          this.player.applyEquippedSkin(true);
          this.showCallout(`Skin équipé : ${skin.name}`, skin.accent);
        };

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          doEquip();
        });
        card.addEventListener('click', doEquip);

        card.appendChild(btn);
        this.skinsGrid.appendChild(card);
      });

      this._drawEqualizerPreview();
    }

    _renderEyesTab() {
      if (!this.eyeManager) return;
      const pts = this.eyeManager.getSkillPoints();
      const totalPts = this.eyeManager.getTotalSkillPoints();

      const bar = document.createElement('div');
      bar.className = 'skill-points-bar';
      bar.innerHTML = `
        <span>⭐ Points de Compétence : <b>${pts} / ${totalPts}</b></span>
        <span>Morts enregistrées : ${this.eyeManager.deathCount}</span>
      `;
      this.skinsGrid.appendChild(bar);

      this.eyeManager.catalog.forEach((eye) => {
        const unlocked = this.eyeManager.isUnlocked(eye.id);
        const equipped = this.eyeManager.equippedId === eye.id;

        const card = document.createElement('div');
        card.className = `skin-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}`;
        card.style.setProperty('--skin-accent', eye.accent);

        const previewWrap = document.createElement('div');
        previewWrap.className = 'skin-preview-wrap';
        const face = document.createElement('div');
        face.className =
          eye.id === 'googly'
            ? 'eye-preview-googly'
            : eye.id === 'bloodshot'
              ? 'eye-preview-bloodshot'
              : 'eye-preview-classic';
        face.innerHTML = '<span class="eye-dot"></span><span class="eye-dot"></span>';
        previewWrap.appendChild(face);

        if (!unlocked) {
          const lock = document.createElement('div');
          lock.className = 'skin-lock-overlay';
          lock.textContent = '🔒';
          previewWrap.appendChild(lock);
        }
        card.appendChild(previewWrap);

        const title = document.createElement('div');
        title.className = 'skin-title';
        title.textContent = eye.name;
        card.appendChild(title);

        const sub = document.createElement('div');
        sub.className = 'skin-sub';
        sub.textContent = eye.subtitle;
        card.appendChild(sub);

        const desc = document.createElement('div');
        desc.className = 'skin-desc';
        desc.textContent = eye.description;
        card.appendChild(desc);

        if (!unlocked) {
          const hint = document.createElement('div');
          hint.className = 'skin-hint';
          hint.textContent = `⭐ ${eye.hint}`;
          card.appendChild(hint);
        }

        const btn = document.createElement('button');
        btn.className = `skin-action-btn ${equipped ? 'is-equipped' : ''}`;
        if (!unlocked) {
          btn.textContent = 'Verrouillé (Point de Compétence)';
          btn.disabled = true;
        } else if (equipped) {
          btn.textContent = '✓ Équipé';
        } else {
          btn.textContent = 'Équiper';
        }

        const doEquip = () => {
          if (!unlocked || equipped) return;
          this.eyeManager.equip(eye.id);
          window.GolfGame.sound.playChime();
          this.showCallout(`Yeux équipés : ${eye.name}`, eye.accent);
        };

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          doEquip();
        });
        card.addEventListener('click', doEquip);

        card.appendChild(btn);
        this.skinsGrid.appendChild(card);
      });
    }

    _renderClubsTab() {
      if (!this.skinManager) return;
      const gotTees = this.skinManager.getCollectedTeeCount();
      const totalTees = this.skinManager.totalTees || 24;

      this.skinManager.clubCatalog.forEach((clubSkin) => {
        const unlocked = this.skinManager.isClubSkinUnlocked(clubSkin.id);
        const equipped = this.skinManager.equippedClubSkin === clubSkin.id;

        const card = document.createElement('div');
        card.className = `skin-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}`;
        card.style.setProperty('--skin-accent', clubSkin.accent);

        const previewWrap = document.createElement('div');
        previewWrap.className = 'skin-preview-wrap';
        const badge = document.createElement('div');
        badge.className = clubSkin.id === 'gold' ? 'club-preview-gold' : 'club-preview-steel';
        badge.textContent = '🏌️';
        previewWrap.appendChild(badge);

        if (!unlocked) {
          const lock = document.createElement('div');
          lock.className = 'skin-lock-overlay';
          lock.textContent = '🔒';
          previewWrap.appendChild(lock);
        }
        card.appendChild(previewWrap);

        const title = document.createElement('div');
        title.className = 'skin-title';
        title.textContent = clubSkin.name;
        card.appendChild(title);

        const sub = document.createElement('div');
        sub.className = 'skin-sub';
        sub.textContent = clubSkin.subtitle;
        card.appendChild(sub);

        const desc = document.createElement('div');
        desc.className = 'skin-desc';
        desc.textContent = clubSkin.description;
        card.appendChild(desc);

        if (!unlocked) {
          const hint = document.createElement('div');
          hint.className = 'skin-hint';
          hint.textContent = `📍 Tees en fer : ${gotTees} / ${totalTees} — ${clubSkin.hint}`;
          card.appendChild(hint);
        }

        const btn = document.createElement('button');
        btn.className = `skin-action-btn ${equipped ? 'is-equipped' : ''}`;
        if (!unlocked) {
          btn.textContent = `Verrouillé (${gotTees}/${totalTees})`;
          btn.disabled = true;
        } else if (equipped) {
          btn.textContent = '✓ Équipé';
        } else {
          btn.textContent = 'Équiper';
        }

        const doEquip = () => {
          if (!unlocked || equipped) return;
          this.skinManager.equipClubSkin(clubSkin.id);
          if (this.clubViz) this.clubViz.setClubSkin(clubSkin.id);
          window.GolfGame.sound.playChime();
          this.showCallout(`Skin de clubs équipé : ${clubSkin.name}`, clubSkin.accent);
        };

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          doEquip();
        });
        card.addEventListener('click', doEquip);

        card.appendChild(btn);
        this.skinsGrid.appendChild(card);
      });
    }

    _renderGlidersTab() {
      if (!this.gliderManager) return;

      const balance = this.skinManager ? this.skinManager.getGoldTeeBalance() : 0;
      const foundGold = this.skinManager ? this.skinManager.getCollectedGoldTeeCount() : 0;
      const totalGold = this.skinManager ? this.skinManager.totalGoldTees : 5;
      const atQuille = !!(this.player && this.player.nearShopNpc);

      // Barre de solde en Tees en Or + statut de la Quille Marchande
      const bar = document.createElement('div');
      bar.className = 'shop-balance-bar';
      bar.innerHTML = atQuille
        ? `<span>🎳 <b>Quille Marchande</b> : « Choisis ton nouveau planeur ! »</span><span>🌟 Solde : <b>${balance}</b> (${foundGold}/${totalGold})</span>`
        : `<span>🎳 Va voir la <b>Quille Marchande</b> au Hub pour acheter de nouveaux planeurs</span><span>🌟 Solde : <b>${balance}</b> (${foundGold}/${totalGold})</span>`;
      this.skinsGrid.appendChild(bar);

      this.gliderManager.catalog.forEach((glider) => {
        const unlocked = this.gliderManager.isUnlocked(glider.id);
        const equipped = this.gliderManager.equippedId === glider.id;
        const canAfford = balance >= glider.cost;
        const canBuyHere = atQuille && canAfford;

        const card = document.createElement('div');
        card.className = `skin-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}`;
        card.style.setProperty('--skin-accent', glider.accent);

        const previewWrap = document.createElement('div');
        previewWrap.className = 'skin-preview-wrap';
        const badge = document.createElement('div');
        badge.className = 'glider-preview-badge';
        badge.textContent = glider.icon;
        previewWrap.appendChild(badge);
        if (!unlocked) {
          const lock = document.createElement('div');
          lock.className = 'skin-lock-overlay';
          lock.textContent = '🔒';
          previewWrap.appendChild(lock);
        }
        card.appendChild(previewWrap);

        const title = document.createElement('div');
        title.className = 'skin-title';
        title.textContent = glider.name;
        card.appendChild(title);

        const sub = document.createElement('div');
        sub.className = 'skin-sub';
        sub.textContent = glider.subtitle;
        card.appendChild(sub);

        const desc = document.createElement('div');
        desc.className = 'skin-desc';
        desc.textContent = glider.description;
        card.appendChild(desc);

        const btn = document.createElement('button');
        if (unlocked) {
          btn.className = `skin-action-btn ${equipped ? 'is-equipped' : ''}`;
          btn.textContent = equipped ? '✓ Équipé' : 'Équiper';
        } else if (!atQuille) {
          btn.className = 'skin-action-btn';
          btn.textContent = `🎳 Boutique Quille (${glider.cost} 🌟)`;
          btn.disabled = true;
        } else {
          btn.className = `skin-action-btn ${canBuyHere ? 'buy-btn' : ''}`;
          btn.textContent = canBuyHere
            ? `Acheter (${glider.cost} 🌟)`
            : `Coût : ${glider.cost} Tee${glider.cost > 1 ? 's' : ''} en Or 🌟`;
          btn.disabled = !canBuyHere;
        }

        const onAction = () => {
          if (unlocked) {
            if (equipped) return;
            this.gliderManager.equip(glider.id);
            window.GolfGame.sound.playGliderOpen(glider.id);
            this.showCallout(`Planeur équipé : ${glider.name}`, glider.accent);
          } else if (!atQuille) {
            this.showCallout('🎳 Va voir la Quille de Bowling au Hub pour acheter ce planeur !', '#ffd166');
          } else if (canBuyHere) {
            if (this.gliderManager.buyAndEquip(glider.id, this.skinManager)) {
              window.GolfGame.sound.playPurchase();
              this.showCallout(`🎳 Quille : « Merci ! » Planeur ${glider.name} équipé !`, glider.accent);
            }
          }
        };

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          onAction();
        });
        card.addEventListener('click', onAction);

        card.appendChild(btn);
        this.skinsGrid.appendChild(card);
      });
    }

    _renderTrailsTab() {
      if (!this.trailManager) return;

      this.trailManager.catalog.forEach((trail) => {
        const equipped = this.trailManager.equippedId === trail.id;

        const card = document.createElement('div');
        card.className = `skin-card unlocked ${equipped ? 'equipped' : ''}`;
        card.style.setProperty('--skin-accent', trail.accent);

        const previewWrap = document.createElement('div');
        previewWrap.className = 'skin-preview-wrap';
        const badge = document.createElement('div');
        badge.className = 'trail-preview-badge';
        badge.style.setProperty('--trail-grad', trail.previewGradient);
        badge.textContent = trail.icon;
        previewWrap.appendChild(badge);
        card.appendChild(previewWrap);

        const title = document.createElement('div');
        title.className = 'skin-title';
        title.textContent = trail.name;
        card.appendChild(title);

        const sub = document.createElement('div');
        sub.className = 'skin-sub';
        sub.textContent = trail.subtitle;
        card.appendChild(sub);

        const desc = document.createElement('div');
        desc.className = 'skin-desc';
        desc.textContent = trail.description;
        card.appendChild(desc);

        const btn = document.createElement('button');
        btn.className = `skin-action-btn ${equipped ? 'is-equipped' : ''}`;
        btn.textContent = equipped ? '✓ Équipé' : 'Équiper';

        const doEquip = () => {
          if (equipped) return;
          this.trailManager.equip(trail.id);
          window.GolfGame.sound.playChime();
          this.showCallout(`Traînée équipée : ${trail.name}`, trail.accent);
        };

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          doEquip();
        });
        card.addEventListener('click', doEquip);

        card.appendChild(btn);
        this.skinsGrid.appendChild(card);
      });
    }

    _drawEqualizerPreview() {
      if (!this.eqPreviewCanvas || !this.skinManager || !this.skinManager.equalizerAnim) return;
      const ctx = this.eqPreviewCanvas.getContext('2d');
      const src = this.skinManager.equalizerAnim.canvas;
      ctx.clearRect(0, 0, 96, 96);
      // Dessine une fenêtre centrale de la texture animée dans le cercle de la balle
      ctx.drawImage(src, 96, 16, 256, 224, 0, 0, 96, 96);
      // Effet sphère 3D par-dessus
      const shade = ctx.createRadialGradient(32, 28, 6, 48, 48, 48);
      shade.addColorStop(0, 'rgba(255,255,255,0.28)');
      shade.addColorStop(0.55, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,0.58)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 96, 96);
    }

    setPointerLockState(locked) {
      if (!this.lockHintEl) return;
      if (this.inputMode === 'gamepad') {
        this.lockHintEl.textContent = '🎮 Stick D: Caméra · L1: Recentrer · Select: Skins · Start: Réglages · R3: Checkpoint';
        return;
      }
      this.lockHintEl.textContent = locked
        ? 'Caméra verrouillée · [Échap] libérer · [Tab] réglages · [K] skins'
        : 'Glissez la souris (ou double-cliquez) pour tourner la caméra · [Tab] réglages · [K] skins';
    }

    setGamepadConnected(connected, name = '') {
      if (!this.gamepadPillEl) return;
      this.gamepadPillEl.style.display = connected ? 'flex' : 'none';
      if (name) this.gamepadPillEl.title = `Manette connectée : ${name}`;
    }

    setInputMode(mode) {
      if (this.inputMode === mode) return;
      this.inputMode = mode;
      const isPad = mode === 'gamepad';

      // Met à jour les pastilles de touches sur les 5 mini-icônes de clubs
      CLUB_ORDER.forEach((id) => {
        if (this.clubCards[id] && this.clubCards[id].keyEl) {
          this.clubCards[id].keyEl.textContent = isPad ? CLUB_GAMEPAD_KEYS[id] : CLUB_SHORT_KEYS[id];
        }
      });

      if (this.gliderKeyPillEl) {
        this.gliderKeyPillEl.textContent = isPad ? 'R2' : 'G';
      }

      if (this.controlsMiniEl) {
        this.controlsMiniEl.innerHTML = isPad
          ? '<kbd>Stick G</kbd> Rouler · <kbd>L2</kbd> Sprint · <kbd>A</kbd> Saut/2× · <kbd>R2</kbd> Planeur · <kbd>R1/Y/X/B</kbd> Clubs'
          : '<kbd>ZQSD</kbd> Rouler · <kbd>Shift</kbd> Sprint · <kbd>Espace</kbd> Saut · <kbd>G</kbd> Planeur · <kbd>1–5</kbd> Clubs';
      }

      this.setPointerLockState(this.orbitCam ? this.orbitCam.isPointerLocked : false);
    }

    _buildTuningControls() {
      // Boutons de téléportation rapide en haut du panneau
      const warpWrap = document.getElementById('warp-buttons');
      warpWrap.innerHTML = '';
      WARP_ZONES.forEach((z) => {
        const b = document.createElement('button');
        b.className = 'warp-btn';
        b.textContent = z.label;
        b.addEventListener('click', () => {
          this.player.pos.set(z.pos[0], z.pos[1], z.pos[2]);
          this.player.vel.set(0, 0, 0);
          this.player.rodeoState = 'none';
          this.player.waterSinkTimer = 0;
          this.player.isGliding = false;
          this.player.clubChargeAvailable = true;
          this.player.gliderFuel = window.GolfGame.CONFIG.glider.maxDuration;
          if (this.trailManager) this.trailManager.clear();
          if (this.world) this.world.activateNearestCheckpoint(z.pos[0], z.pos[1], z.pos[2]);
          this.orbitCam.yaw = z.yaw;
          this.showCallout(`Téléporté : ${z.label}`, '#6ce048');
        });
        warpWrap.appendChild(b);
      });

      // Bouton pour reconstruire les caisses en bois détruites
      const rebuildBtn = document.createElement('button');
      rebuildBtn.className = 'warp-btn';
      rebuildBtn.style.gridColumn = 'span 2';
      rebuildBtn.style.textAlign = 'center';
      rebuildBtn.textContent = '🪵 Reconstruire toutes les caisses en bois';
      rebuildBtn.addEventListener('click', () => {
        if (this.world) this.world.respawnWoodCrates();
        this.showCallout('Caisses en bois reconstruites !', '#dfb27c');
      });
      warpWrap.appendChild(rebuildBtn);

      // Bouton pour faire réapparaître tous les ennemis (Curling & Billard)
      const respawnEnBtn = document.createElement('button');
      respawnEnBtn.className = 'warp-btn';
      respawnEnBtn.style.gridColumn = 'span 2';
      respawnEnBtn.style.textAlign = 'center';
      respawnEnBtn.textContent = '🥌🎱 Faire réapparaître les ennemis';
      respawnEnBtn.addEventListener('click', () => {
        if (this.enemyManager) this.enemyManager.respawnAll();
        this.showCallout('Palets de curling et boules de billard réapparus !', '#fca5a5');
      });
      warpWrap.appendChild(respawnEnBtn);

      this._renderTuningTab();
    }

    _makeSlider(label, obj, key, min, max, step, suffix = '') {
      const row = document.createElement('div');
      row.className = 'slider-row';
      const val = obj[key];
      const valSpan = document.createElement('span');
      valSpan.className = 'slider-val';
      valSpan.textContent = Number(val).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0) + suffix;

      const head = document.createElement('div');
      head.className = 'slider-head';
      const lbl = document.createElement('label');
      lbl.textContent = label;
      head.appendChild(lbl);
      head.appendChild(valSpan);

      const input = document.createElement('input');
      input.type = 'range';
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = val;
      input.addEventListener('input', () => {
        const num = parseFloat(input.value);
        obj[key] = num;
        valSpan.textContent = num.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0) + suffix;
      });

      row.appendChild(head);
      row.appendChild(input);
      return row;
    }

    _renderTuningTab() {
      const cfg = window.GolfGame.CONFIG;
      this.tuningBody.innerHTML = '';

      if (this.activeTab === 'physics') {
        const p = cfg.physics;
        const toggleRow = document.createElement('label');
        toggleRow.className = 'toggle-row';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !!p.singleClubPerAir;
        cb.addEventListener('change', () => {
          p.singleClubPerAir = cb.checked;
          if (!cb.checked) this.player.clubChargeAvailable = true;
        });
        toggleRow.appendChild(document.createTextNode('1 seul club par saut (anti-enchaînement)'));
        toggleRow.appendChild(cb);
        this.tuningBody.appendChild(toggleRow);

        this.tuningBody.appendChild(this._makeSlider('Gravité', p, 'gravity', 12, 55, 0.5, ' m/s²'));
        this.tuningBody.appendChild(this._makeSlider('Vitesse de base (70%)', p, 'baseMaxSpeed', 5, 24, 0.2, ' m/s'));
        this.tuningBody.appendChild(this._makeSlider('Multiplicateur Sprint [Shift]', p, 'sprintMult', 1.0, 2.0, 0.02, '×'));
        this.tuningBody.appendChild(this._makeSlider('Accélération sol', p, 'baseAccel', 12, 75, 1));
        this.tuningBody.appendChild(this._makeSlider('Contrôle aérien', p, 'airAccel', 4, 45, 1));
        this.tuningBody.appendChild(this._makeSlider('Friction de base', p, 'baseFriction', 1, 20, 0.5));
        this.tuningBody.appendChild(this._makeSlider('Force saut de base', p, 'jumpVelocity', 6, 24, 0.2));
        this.tuningBody.appendChild(this._makeSlider('Coyote Time', p, 'coyoteTime', 0, 0.35, 0.01, ' s'));
        this.tuningBody.appendChild(this._makeSlider('Distance caméra', cfg.controls, 'cameraDistance', 5, 22, 0.5, ' m'));
      } else if (this.activeTab === 'glider') {
        const g = cfg.glider;
        const box = document.createElement('div');
        box.className = 'tuning-section';
        box.style.borderLeftColor = '#00d4ff';
        const h = document.createElement('h4');
        h.textContent = '🪂 Bonus Planeur (Maintenir G ou Espace en l\'air)';
        box.appendChild(h);
        box.appendChild(this._makeSlider('Durée maximale de vol', g, 'maxDuration', 1.0, 10.0, 0.2, ' s'));
        box.appendChild(this._makeSlider('Vitesse de descente', g, 'glideFallSpeed', 0.8, 7.0, 0.2, ' m/s'));
        box.appendChild(this._makeSlider('Vitesse horizontale', g, 'glideForwardSpeed', 6, 24, 0.5, ' m/s'));
        box.appendChild(this._makeSlider('Maniabilité virage', g, 'steerAccel', 8, 50, 1));
        this.tuningBody.appendChild(box);
      } else if (this.activeTab === 'clubs') {
        const c = cfg.clubs;
        const sections = [
          {
            title: '🌊 1. Fer Hydro (Eau)',
            color: c.hydro.color,
            sliders: [
              ['Vitesse lancer', c.hydro, 'launchSpeed', 10, 36, 0.5],
              ['Hauteur ricochet', c.hydro, 'skipBounceUp', 4, 18, 0.2],
              ['Ricochets max', c.hydro, 'maxSkips', 1, 8, 1],
              ['Rétention vitesse', c.hydro, 'skipSpeedRetention', 0.65, 1.05, 0.01],
              ['Cooldown', c.hydro, 'cooldown', 0.1, 3.0, 0.05, ' s']
            ]
          },
          {
            title: '🏜️ 2. Sand Wedge (Sable)',
            color: c.sand.color,
            sliders: [
              ['Hauteur dans le sable', c.sand, 'sandJumpUp', 10, 30, 0.4],
              ['Avancée dans le sable', c.sand, 'sandForward', 2, 20, 0.5],
              ['Hauteur hors sable', c.sand, 'normalJumpUp', 6, 22, 0.4],
              ['Cooldown', c.sand, 'cooldown', 0.1, 3.0, 0.05, ' s']
            ]
          },
          {
            title: '🪶 3. Wedge Aérien (Double Saut)',
            color: c.lob.color,
            sliders: [
              ['Hauteur double saut', c.lob, 'jumpUp', 6, 24, 0.2],
              ['Boost avant', c.lob, 'forwardBoost', 0, 10, 0.2],
              ['Charges en l\'air', c.lob, 'maxAirCharges', 1, 3, 1]
            ]
          },
          {
            title: '⚡ 4. Driver Turbo (Vitesse)',
            color: c.driver.color,
            sliders: [
              ['Vitesse propulsion', c.driver, 'dashSpeed', 16, 52, 0.5],
              ['Portance verticale', c.driver, 'upLift', 0, 12, 0.2],
              ['Maintien air (anti-gravité)', c.driver, 'airGravityHold', 0, 0.6, 0.02, ' s'],
              ['Seuil auto-ricochet eau', c.driver, 'autoWaterSkipSpeed', 14, 45, 0.5],
              ['Cooldown', c.driver, 'cooldown', 0.2, 3.5, 0.05, ' s']
            ]
          },
          {
            title: '🔨 5. Maillet Rodéo (Écrasement)',
            color: c.rodeo.color,
            sliders: [
              ['Temps suspension air', c.rodeo, 'stallTime', 0.04, 0.4, 0.01, ' s'],
              ['Vitesse écrasement', c.rodeo, 'slamSpeed', 18, 60, 1],
              ['Multiplicateur Super Rebond', c.rodeo, 'superBounceMult', 1.0, 2.0, 0.04, '×'],
              ['Cooldown', c.rodeo, 'cooldown', 0.1, 2.5, 0.05, ' s']
            ]
          }
        ];

        sections.forEach((sec) => {
          const box = document.createElement('div');
          box.className = 'tuning-section';
          box.style.borderLeftColor = sec.color;
          const h = document.createElement('h4');
          h.textContent = sec.title;
          box.appendChild(h);
          sec.sliders.forEach((args) => box.appendChild(this._makeSlider(...args)));
          this.tuningBody.appendChild(box);
        });
      } else if (this.activeTab === 'terrains') {
        const order = ['green', 'fairway', 'rough', 'sand'];
        order.forEach((key) => {
          const t = cfg.terrains[key];
          const box = document.createElement('div');
          box.className = 'tuning-section';
          box.style.borderLeftColor = t.color;
          const h = document.createElement('h4');
          h.textContent = `${t.name} — ${t.desc}`;
          box.appendChild(h);
          box.appendChild(this._makeSlider('Multiplicateur vitesse', t, 'speedMult', 0.2, 2.2, 0.02, '×'));
          box.appendChild(this._makeSlider('Multiplicateur friction', t, 'frictionMult', 0.1, 6.0, 0.05, '×'));
          box.appendChild(this._makeSlider('Multiplicateur saut', t, 'jumpMult', 0.25, 1.5, 0.02, '×'));
          box.appendChild(this._makeSlider('Rebond naturel', t, 'bounce', 0.0, 0.8, 0.02));
          this.tuningBody.appendChild(box);
        });
      }
    }

    showCallout(text, color = '#ffffff') {
      this.calloutEl.textContent = text;
      this.calloutEl.style.borderColor = color;
      this.calloutEl.style.color = color;
      this.calloutEl.classList.add('visible');
      this.calloutTimer = 1.9;
    }

    update(dt) {
      const cfg = window.GolfGame.CONFIG;
      const tKey = this.player.currentTerrain || 'fairway';
      const tCfg = cfg.terrains[tKey] || cfg.terrains.fairway;

      // Badge Terrain
      this.terrainPill.style.setProperty('--terrain-color', tCfg.color);
      this.terrainNameEl.textContent = tCfg.name;
      this.terrainMultEl.textContent = tKey === 'water'
        ? (this.player.hydroTimer > 0 ? 'Ricochet !' : 'Danger')
        : `Vitesse ×${tCfg.speedMult.toFixed(2)}`;

      // Vitesse horizontale & Point de passage actif
      const hSpd = Math.hypot(this.player.vel.x, this.player.vel.z);
      this.speedValueEl.textContent = hSpd.toFixed(1);
      this.statusEl.textContent = this.player.statusLabel;

      if (this.checkpointNameEl && this.world) {
        const cp = this.world.getActiveCheckpoint();
        this.checkpointNameEl.textContent = cp ? cp.label : 'Hub Central';
      }

      // Compteur d'ennemis vaincus
      if (this.enemyManager && this.enemiesCountEl) {
        const def = this.enemyManager.getDefeatedCount();
        const tot = this.enemyManager.getTotalCount();
        this.enemiesCountEl.textContent = `${def} / ${tot}`;
        if (this.enemiesPillEl) {
          this.enemiesPillEl.classList.toggle('all-cleared', tot > 0 && def >= tot);
        }
      }

      // Invite d'interaction Quille Marchande
      if (this.shopPromptEl) {
        const showShop = !!(this.player.nearShopNpc && !this.isAnyMenuOpen());
        this.shopPromptEl.classList.toggle('visible', showShop);
        if (showShop && this.shopPromptTextEl) {
          const hint = this.inputMode === 'gamepad' ? '[Select]' : '[Entrée]';
          this.shopPromptTextEl.textContent = `Quille Marchande · Ouvrir la Boutique Planeurs ${hint}`;
        }
      }

      // Jauge Planeur (3.0s)
      if (this.gliderHudEl && this.gliderManager) {
        const meta = this.gliderManager.getMeta();
        const maxDur = Math.max(0.1, cfg.glider.maxDuration);
        const fuel = Math.min(maxDur, Math.max(0, this.player.gliderFuel));
        const pct = (fuel / maxDur) * 100;
        this.gliderIconEl.textContent = meta.icon;
        this.gliderLabelEl.textContent = `Planeur · ${meta.name}`;
        this.gliderFillEl.style.width = `${pct}%`;
        this.gliderTimeEl.textContent = `${fuel.toFixed(1)}s`;
        this.gliderHudEl.style.setProperty('--glider-accent', meta.accent);
        this.gliderHudEl.classList.toggle('gliding', this.player.isGliding);
        this.gliderHudEl.classList.toggle('low-fuel', fuel < 0.85);
      }

      // Bannière d'aide contextuelle selon la zone d'apprentissage
      if (this.zoneHelpEl) {
        const hz = this.player.currentHelpZone;
        if (hz && !this.skinsOpen) {
          if (this.lastHelpZoneId !== hz.id) {
            this.lastHelpZoneId = hz.id;
            this.zoneHelpEl.style.setProperty('--help-color', hz.color);
            this.zoneHelpIconEl.textContent = hz.icon;
            this.zoneHelpTitleEl.textContent = hz.title;
            this.zoneHelpTextEl.textContent = hz.text;
          }
          this.zoneHelpEl.classList.add('visible');
        } else {
          this.zoneHelpEl.classList.remove('visible');
        }
      }

      // Callout fade
      if (this.calloutTimer > 0) {
        this.calloutTimer -= dt;
        if (this.calloutTimer <= 0) {
          this.calloutEl.classList.remove('visible');
        }
      }

      // Mise à jour des 5 cartes clubs (cooldown, actif & verrouillage 1-club-par-saut)
      const airLocked = cfg.physics.singleClubPerAir && !this.player.clubChargeAvailable;
      CLUB_ORDER.forEach((id) => {
        const cardObj = this.clubCards[id];
        const maxCd = Math.max(0.01, cfg.clubs[id].cooldown);
        const cd = this.player.cooldowns[id] || 0;
        const pct = Math.min(100, (cd / maxCd) * 100);
        cardObj.cdOverlay.style.height = `${pct}%`;

        const isSelected = this.player.selectedClub === id;
        const isSpecialActive =
          (id === 'hydro' && this.player.hydroTimer > 0) ||
          (id === 'rodeo' && this.player.rodeoState !== 'none') ||
          (id === 'driver' && this.player.driverTrailTimer > 0);
        const isContextHighlight =
          !airLocked &&
          ((id === 'sand' && this.player.grounded && this.player.currentTerrain === 'sand') ||
            (id === 'lob' && !this.player.grounded && this.player.airJumpsLeft > 0));
        const isLockedOther = airLocked && this.player.lastUsedClubThisAir !== id;

        cardObj.el.classList.toggle('selected', isSelected);
        cardObj.el.classList.toggle('active-glow', isSpecialActive || isContextHighlight);
        cardObj.el.classList.toggle('on-cooldown', cd > 0.02);
        cardObj.el.classList.toggle('club-locked-air', isLockedOther);
      });

      // Met à jour l'aperçu animé de l'Égaliseur si le menu Skins est ouvert
      if (this.skinsOpen && this.activeSkinTab === 'balls') {
        this._drawEqualizerPreview();
      }
    }
  }

  window.GolfGame.GameUI = GameUI;
})();
