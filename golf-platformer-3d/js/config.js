// Configuration centrale — toutes les valeurs sont modifiables en direct via le panneau Réglages
(function () {
  const DEFAULT_CONFIG = {
    physics: {
      gravity: 30.0,
      ballRadius: 0.42,
      baseMaxSpeed: 10.2,
      sprintMult: 1.43,
      baseAccel: 34.0,
      airAccel: 19.0,
      baseFriction: 7.5,
      airDrag: 0.35,
      jumpVelocity: 12.8,
      jumpCutMultiplier: 0.55,
      coyoteTime: 0.14,
      jumpBuffer: 0.14,
      maxFallSpeed: 42.0,
      slopeLimit: 0.65,
      singleClubPerAir: true
    },
    glider: {
      maxDuration: 3.0,
      glideFallSpeed: 2.6,
      glideForwardSpeed: 13.0,
      steerAccel: 26.0,
      deployUpDamp: 0.35
    },
    controls: {
      numberKeysDirectTrigger: true,
      mouseSensitivity: 0.0026,
      cameraDistance: 10.5,
      cameraHeight: 4.2
    },
    terrains: {
      fairway: {
        name: 'Fairway',
        color: '#4ea832',
        speedMult: 1.0,
        accelMult: 1.0,
        frictionMult: 1.0,
        jumpMult: 1.0,
        bounce: 0.22,
        sinkDepth: 0.0,
        desc: 'Équilibré et précis'
      },
      green: {
        name: 'Green',
        color: '#6ce048',
        speedMult: 1.4,
        accelMult: 1.15,
        frictionMult: 0.34,
        jumpMult: 1.05,
        bounce: 0.3,
        sinkDepth: 0.0,
        desc: 'Très rapide, glisse fluide'
      },
      rough: {
        name: 'Rough',
        color: '#2b6120',
        speedMult: 0.56,
        accelMult: 0.62,
        frictionMult: 2.5,
        jumpMult: 0.84,
        bounce: 0.06,
        sinkDepth: 0.04,
        desc: 'Herbe haute, freine fort'
      },
      sand: {
        name: 'Sable',
        color: '#e8c87a',
        speedMult: 0.42,
        accelMult: 0.52,
        frictionMult: 3.8,
        jumpMult: 0.52,
        bounce: 0.02,
        sinkDepth: 0.12,
        desc: 'Enlisement — utilisez le Sand Wedge !'
      },
      water: {
        name: 'Eau',
        color: '#1ca3ec',
        speedMult: 0.9,
        accelMult: 0.6,
        frictionMult: 1.2,
        jumpMult: 1.0,
        bounce: 0.0,
        sinkDepth: 0.0,
        desc: 'Danger — ricochez avec le Fer Hydro !'
      }
    },
    clubs: {
      hydro: {
        id: 'hydro',
        slot: 1,
        name: 'Fer Hydro',
        shortName: 'Hydro',
        keyHint: '1 / F',
        color: '#00d4ff',
        desc: 'Ricoche sur l\'eau jusqu\'à 4 fois',
        launchSpeed: 19.5,
        launchUp: 6.2,
        skipBounceUp: 9.8,
        skipSpeedRetention: 0.94,
        skipSuperJumpMult: 1.38,
        maxSkips: 4,
        activeDuration: 2.8,
        cooldown: 0.9
      },
      sand: {
        id: 'sand',
        slot: 2,
        name: 'Sand Wedge',
        shortName: 'Sable',
        keyHint: '2 / E',
        color: '#ffb703',
        desc: 'Éjection puissante hors du sable',
        sandJumpUp: 18.8,
        sandForward: 9.5,
        normalJumpUp: 13.2,
        normalForward: 6.0,
        cooldown: 0.75
      },
      lob: {
        id: 'lob',
        slot: 3,
        name: 'Wedge Aérien',
        shortName: '2× Saut',
        keyHint: '3 / Espace×2',
        color: '#2ec4b6',
        desc: 'Double saut aérien précis',
        jumpUp: 13.4,
        forwardBoost: 2.2,
        maxAirCharges: 1,
        cooldown: 0.15
      },
      driver: {
        id: 'driver',
        slot: 4,
        name: 'Driver Turbo',
        shortName: 'Driver',
        keyHint: '4 / X',
        color: '#ff4d29',
        desc: 'Propulsion fulgurante vers l\'avant',
        dashSpeed: 31.0,
        upLift: 4.5,
        airGravityHold: 0.22,
        autoWaterSkipSpeed: 24.0,
        cooldown: 1.15
      },
      rodeo: {
        id: 'rodeo',
        slot: 5,
        name: 'Maillet Rodéo',
        shortName: 'Rodéo',
        keyHint: '5 / C',
        color: '#9b5de5',
        desc: 'Écrasement au sol + Super Rebond',
        stallTime: 0.16,
        slamSpeed: 36.0,
        superBounceMult: 1.42,
        superBounceWindow: 0.24,
        shockwaveRadius: 4.2,
        cooldown: 0.45
      }
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  window.GolfGame = window.GolfGame || {};
  window.GolfGame.DEFAULT_CONFIG = DEFAULT_CONFIG;
  window.GolfGame.CONFIG = deepClone(DEFAULT_CONFIG);
  window.GolfGame.resetConfig = function () {
    const fresh = deepClone(DEFAULT_CONFIG);
    Object.keys(fresh).forEach((k) => {
      window.GolfGame.CONFIG[k] = fresh[k];
    });
  };
})();
