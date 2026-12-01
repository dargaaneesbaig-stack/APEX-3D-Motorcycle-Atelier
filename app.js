/**
 * ============================================================================
 * APEX 3D MOTORCYCLE ATELIER &mdash; ADVANCED V6.0 STUDIO ENGINE
 * High-Performance Three.js Procedural Vehicle Studio & Audio Physics Simulator
 * Precision Mechanical 3D Geometry, Axle Alignment & Rolling Wheel Physics
 * ============================================================================
 */

(function () {
  'use strict';

  // --- AUDIO SYNTHESIZER & ACOUSTICS ENGINE (Web Audio API) ---
  class ApexAudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.isStarted = false;
      this.volume = 0.75;

      // Master audio nodes
      this.masterGain = null;
      this.engineGain = null;
      this.exhaustFilter = null;
      this.distortion = null;

      // Multi-oscillator engine synthesis
      this.oscPrimary = null;
      this.oscSub = null;
      this.oscHarmonic = null;
      this.oscMechanical = null;
      this.inductionNoise = null;
      this.inductionGain = null;
      this.inductionFilter = null;

      // Acoustic Profile Characteristics
      this.currentProfile = 'v4_hyper'; // v4_hyper, twin_thump, gp_straight, deep_baffle
      this.hornProfile = 'sharp'; // deep, sharp, racing

      // Live Telemetry
      this.currentRPM = 1200;
      this.targetRPM = 1200;
      this.idleRPM = 1200;
      this.maxRPM = 14500;
      this.throttle = 0.0;
      this.currentGear = 1; // 0 = Neutral, 1-6
      this.speed = 0.0; // km/h
      this.lastThrottle = 0.0;
      this.isBraking = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        return;
      }

      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();

      // Master output chain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Waveshaper Overdrive for raw superbike exhaust growl
      this.distortion = this.ctx.createWaveShaper();
      this.distortion.curve = this.makeDistortionCurve(20);
      this.distortion.oversample = '2x';

      // Resonant Lowpass Filter tracking RPM
      this.exhaustFilter = this.ctx.createBiquadFilter();
      this.exhaustFilter.type = 'lowpass';
      this.exhaustFilter.frequency.value = 460;
      this.exhaustFilter.Q.value = 3.6;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      // Connect engine bus
      this.distortion.connect(this.exhaustFilter);
      this.exhaustFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      // Setup Continuous Engine Synthesizer Oscillators
      this.setupOscillators();
      this.setupInductionNoise();
    }

    makeDistortionCurve(amount) {
      const k = typeof amount === 'number' ? amount : 20;
      const n_samples = 44100;
      const curve = new Float32Array(n_samples);
      const deg = Math.PI / 180;
      for (let i = 0; i < n_samples; ++i) {
        const x = (i * 2) / n_samples - 1;
        curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
      }
      return curve;
    }

    setupOscillators() {
      const now = this.ctx.currentTime;

      // Primary Cylinder Firing Pulse (Sawtooth)
      this.oscPrimary = this.ctx.createOscillator();
      this.oscPrimary.type = 'sawtooth';
      this.oscPrimary.frequency.setValueAtTime(42, now);

      // Sub-Bass Displacement Thud (Triangle)
      this.oscSub = this.ctx.createOscillator();
      this.oscSub.type = 'triangle';
      this.oscSub.frequency.setValueAtTime(21, now);

      // High Harmonic Titanium Resonance (Square/Sawtooth mix)
      this.oscHarmonic = this.ctx.createOscillator();
      this.oscHarmonic.type = 'square';
      this.oscHarmonic.frequency.setValueAtTime(84, now);

      // Mechanical Valve & Cam Whine (Sine)
      this.oscMechanical = this.ctx.createOscillator();
      this.oscMechanical.type = 'sine';
      this.oscMechanical.frequency.setValueAtTime(168, now);

      const gainP = this.ctx.createGain(); gainP.gain.value = 0.55;
      const gainS = this.ctx.createGain(); gainS.gain.value = 0.45;
      const gainH = this.ctx.createGain(); gainH.gain.value = 0.25;
      const gainM = this.ctx.createGain(); gainM.gain.value = 0.15;

      this.oscPrimary.connect(gainP);
      this.oscSub.connect(gainS);
      this.oscHarmonic.connect(gainH);
      this.oscMechanical.connect(gainM);

      gainP.connect(this.distortion);
      gainS.connect(this.distortion);
      gainH.connect(this.distortion);
      gainM.connect(this.distortion);

      this.oscPrimary.start(now);
      this.oscSub.start(now);
      this.oscHarmonic.start(now);
      this.oscMechanical.start(now);
    }

    setupInductionNoise() {
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      this.inductionNoise = this.ctx.createBufferSource();
      this.inductionNoise.buffer = noiseBuffer;
      this.inductionNoise.loop = true;

      this.inductionFilter = this.ctx.createBiquadFilter();
      this.inductionFilter.type = 'bandpass';
      this.inductionFilter.frequency.value = 850;
      this.inductionFilter.Q.value = 2.0;

      this.inductionGain = this.ctx.createGain();
      this.inductionGain.gain.value = 0.0;

      this.inductionNoise.connect(this.inductionFilter);
      this.inductionFilter.connect(this.inductionGain);
      this.inductionGain.connect(this.masterGain);

      this.inductionNoise.start();
    }

    setSoundProfile(profile) {
      this.currentProfile = profile;
      if (!this.ctx) return;
      if (profile === 'twin_thump') {
        this.distortion.curve = this.makeDistortionCurve(35);
        this.exhaustFilter.Q.value = 2.2;
      } else if (profile === 'gp_straight') {
        this.distortion.curve = this.makeDistortionCurve(45);
        this.exhaustFilter.Q.value = 4.2;
      } else if (profile === 'deep_baffle') {
        this.distortion.curve = this.makeDistortionCurve(12);
        this.exhaustFilter.Q.value = 2.0;
      } else {
        // v4_hyper
        this.distortion.curve = this.makeDistortionCurve(20);
        this.exhaustFilter.Q.value = 3.6;
      }
    }

    startEngine() {
      this.init();
      if (!this.ctx || this.isStarted) return;
      this.isStarted = true;

      const now = this.ctx.currentTime;

      // Realistic Starter Motor Crank: "chk-chk-chk"
      for (let i = 0; i < 3; i++) {
        const crankT = now + i * 0.11;
        const cOsc = this.ctx.createOscillator();
        const cGain = this.ctx.createGain();
        cOsc.type = 'sawtooth';
        cOsc.frequency.setValueAtTime(90, crankT);
        cGain.gain.setValueAtTime(0.32, crankT);
        cGain.gain.exponentialRampToValueAtTime(0.01, crankT + 0.08);
        cOsc.connect(cGain);
        cGain.connect(this.masterGain);
        cOsc.start(crankT);
        cOsc.stop(crankT + 0.09);
      }

      // Engine Fires to Life and settles to idle
      const fireT = now + 0.35;
      this.targetRPM = 3000;
      this.engineGain.gain.setValueAtTime(0.01, fireT);
      this.engineGain.gain.linearRampToValueAtTime(0.38, fireT + 0.15);

      setTimeout(() => {
        this.targetRPM = this.idleRPM;
      }, 480);
    }

    stopEngine() {
      if (!this.isStarted || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.engineGain.gain.linearRampToValueAtTime(0.001, now + 0.3);
      this.isStarted = false;
      this.targetRPM = 0;
      this.currentRPM = 0;
      this.speed = 0;
    }

    setThrottle(val) {
      this.lastThrottle = this.throttle;
      this.throttle = Math.max(0.0, Math.min(1.0, val));

      if (!this.isStarted) return;

      const modeCeilings = {
        rain: 8500,
        street: 11000,
        sport: 13000,
        race: 14500
      };
      const activeCeiling = modeCeilings[state.rideMode] || this.maxRPM;

      if (this.currentGear === 0) {
        // Neutral rev
        this.targetRPM = this.idleRPM + this.throttle * (activeCeiling - this.idleRPM);
      } else {
        const gearRatios = [0, 2.8, 2.1, 1.6, 1.3, 1.1, 0.95];
        const ratio = gearRatios[this.currentGear] || 1.0;
        const targetSpeed = this.throttle * (340 / ratio);
        this.targetRPM = Math.max(
          this.idleRPM,
          Math.min(activeCeiling, (targetSpeed * 41 * ratio) + (this.throttle * 2600))
        );
      }

      // Check for deceleration backfire exhaust pops
      if (this.lastThrottle > 0.45 && this.throttle < 0.15 && this.currentRPM > 4200) {
        this.triggerExhaustPopSequence();
      }
    }

    triggerExhaustPopSequence() {
      if (this.muted || !this.ctx) return;
      const count = 1 + Math.floor(Math.random() * 4);
      for (let p = 0; p < count; p++) {
        setTimeout(() => {
          this.playSingleExhaustPop();
        }, p * (70 + Math.random() * 95));
      }
    }

    playSingleExhaustPop() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;

      const popOsc = this.ctx.createOscillator();
      const popGain = this.ctx.createGain();
      popOsc.type = 'triangle';
      popOsc.frequency.setValueAtTime(140 + Math.random() * 70, now);
      popOsc.frequency.exponentialRampToValueAtTime(30, now + 0.08);

      popGain.gain.setValueAtTime(0.48, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      popOsc.connect(popGain);
      popGain.connect(this.masterGain);
      popOsc.start(now);
      popOsc.stop(now + 0.09);

      // Crackle noise burst
      const bufSize = Math.floor(this.ctx.sampleRate * 0.04);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const nSource = this.ctx.createBufferSource();
      nSource.buffer = buf;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.value = 1700 + Math.random() * 900;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.36, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      nSource.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(this.masterGain);
      nSource.start(now);

      if (window.triggerExhaustFlash) {
        window.triggerExhaustFlash();
      }
    }

    shiftGear(newGear) {
      if (newGear < 0 || newGear > 6 || newGear === this.currentGear) return;
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      this.currentGear = newGear;

      // Quickshifter Ignition Cut
      if (this.isStarted) {
        this.engineGain.gain.setValueAtTime(0.02, now);
        this.engineGain.gain.setValueAtTime(0.38, now + 0.065);
      }

      // Mechanical Dog Shift Clunk
      const clunkOsc = this.ctx.createOscillator();
      const clunkGain = this.ctx.createGain();
      clunkOsc.type = 'triangle';
      clunkOsc.frequency.setValueAtTime(180, now);
      clunkOsc.frequency.exponentialRampToValueAtTime(45, now + 0.07);
      clunkGain.gain.setValueAtTime(0.42, now);
      clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      clunkOsc.connect(clunkGain);
      clunkGain.connect(this.masterGain);
      clunkOsc.start(now);
      clunkOsc.stop(now + 0.08);

      showToast(`⚙️ Gear Shifted: ${newGear === 0 ? 'N (Neutral)' : `Gear ${newGear}`}`);
    }

    setBraking(active) {
      this.isBraking = active;
      if (active && this.speed > 5 && this.ctx && !this.muted) {
        const now = this.ctx.currentTime;
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'sawtooth';
        bOsc.frequency.setValueAtTime(2600 + Math.random() * 400, now);
        bGain.gain.setValueAtTime(0.05, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        bOsc.connect(bGain);
        bGain.connect(this.masterGain);
        bOsc.start(now);
        bOsc.stop(now + 0.26);
      }
    }

    // --- AGGRESSIVE SYNTHESIZED HORN SYSTEM (Section 7) ---
    playHorn() {
      this.init();
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;

      if (this.hornProfile === 'deep') {
        [310, 380].forEach(f => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.28, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.52);
        });
      } else if (this.hornProfile === 'sharp') {
        [440, 550].forEach(f => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.22, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.45);
        });
      } else if (this.hornProfile === 'racing') {
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.11;
          [620, 780].forEach(f => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f, t);
            gain.gain.setValueAtTime(0.24, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(t);
            osc.stop(t + 0.09);
          });
        }
      }
    }

    update(delta) {
      if (!this.ctx || !this.isStarted) return;

      const rpmLerpRate = this.targetRPM > this.currentRPM ? 7.5 : 4.8;
      this.currentRPM += (this.targetRPM - this.currentRPM) * Math.min(1.0, delta * rpmLerpRate);

      const baseFreq = this.currentProfile === 'twin_thump'
        ? (this.currentRPM / 60) * 1.0
        : (this.currentRPM / 60) * 1.5;

      const now = this.ctx.currentTime;
      if (this.oscPrimary) this.oscPrimary.frequency.setTargetAtTime(Math.max(15, baseFreq), now, 0.04);
      if (this.oscSub) this.oscSub.frequency.setTargetAtTime(Math.max(10, baseFreq * 0.5), now, 0.04);
      if (this.oscHarmonic) this.oscHarmonic.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.04);
      if (this.oscMechanical) this.oscMechanical.frequency.setTargetAtTime(baseFreq * 4.0, now, 0.04);

      if (this.exhaustFilter) {
        const filterCutoff = 320 + (this.currentRPM / this.maxRPM) * 3600;
        this.exhaustFilter.frequency.setTargetAtTime(filterCutoff, now, 0.05);
      }

      if (this.inductionGain) {
        const indVol = (this.throttle * 0.22) * (this.currentRPM / this.maxRPM);
        this.inductionGain.gain.setTargetAtTime(indVol, now, 0.05);
      }

      // Live Speed Calculation
      if (this.currentGear > 0) {
        const gearRatios = [0, 2.8, 2.1, 1.6, 1.3, 1.1, 0.95];
        const ratio = gearRatios[this.currentGear] || 1.0;
        const maxGearSpeed = 340 / ratio;
        const targetSpd = (this.currentRPM / this.maxRPM) * maxGearSpeed;
        const accelRate = this.isBraking ? 12.0 : 3.8;
        if (this.isBraking) {
          this.speed = Math.max(0, this.speed - delta * 65);
        } else {
          this.speed += (targetSpd - this.speed) * Math.min(1.0, delta * accelRate);
        }
      } else {
        this.speed *= Math.max(0.0, 1.0 - delta * 1.5);
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : this.volume, this.ctx.currentTime, 0.05);
      }
      return this.muted;
    }

    playSnap() {
      this.init();
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain || this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playClick() {
      this.init();
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(850, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.05);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(this.masterGain || this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  const audio = new ApexAudioEngine();

  // --- COMPREHENSIVE V6.0 CONFIGURATION STATE ---
  const state = {
    currentModel: 'superbike', // classic, racing, adventure, superbike

    // 35 Independently Configurable Parts (Section 3)
    parts: {
      frontFairing: { visible: true, style: 'supersport' },
      sideFairings: { visible: true, style: 'full' },
      rearFairing: { visible: true, style: 'monoposto' },
      fuelTank: { visible: true, shape: 'superbike', bulge: 1.0, kneePads: true },
      frontMudguard: { visible: true, style: 'sport' },
      rearMudguard: { visible: true, style: 'hugger' },
      riderSeat: { visible: true, style: 'split_sport', color: '#14161a' },
      pillionSeat: { visible: true, style: 'hard_cowl' },
      handlebar: { visible: true, style: 'clipons' },
      mirrors: { visible: true, style: 'stealth_winglet' },
      headlights: { visible: true, style: 'twin_eye' },
      tailLights: { visible: true, style: 'razor_led' },
      indicators: { visible: true, style: 'smoked_darts' },
      frontWheel: { visible: true, style: 'forged_y' },
      rearWheel: { visible: true, style: 'forged_y' },
      frontTyre: { visible: true, profile: 'track' },
      rearTyre: { visible: true, profile: 'track' },
      frontBrakeDisc: { visible: true, style: 'wave' },
      rearBrakeDisc: { visible: true, style: 'wave' },
      frontSuspension: { visible: true, style: 'gold_usd' },
      rearSuspension: { visible: true, style: 'ttx_monoshock' },
      frame: { visible: true, style: 'trellis' },
      swingarm: { visible: true, style: 'banana' },
      engine: { visible: true, style: 'v_twin' },
      radiator: { visible: true, style: 'curved_racing' },
      exhaustHeader: { visible: true, style: 'titanium_blue' },
      silencer: { visible: true, style: 'akrapovic', length: 1.0, finish: 'titanium_blue' },
      footPegs: { visible: true, style: 'cnc_rearsets' },
      chainSprocket: { visible: true, style: 'gold_racing' },
      windshield: { visible: true, style: 'double_bubble', height: 1.0 },
      winglets: { visible: true, style: 'motogp_dual' },
      sideStand: { visible: true, style: 'billet_sport' },
      rearLuggageRack: { visible: false, style: 'adventure_rack' },
      engineGuard: { visible: false, style: 'adventure_cage' },
      numberPlateHolder: { visible: true, style: 'tail_tidy' }
    },

    // Paint & Finishes (Section 8)
    paintTarget: 'body',
    bodyColor: '#ff1e27',
    tankColor: '#ff1e27',
    frameColor: '#d40000',
    wheelsColor: '#111418',
    seatColor: '#14161a',
    calipersColor: '#ff1e27',
    finishType: 'gloss',
    decalStyle: 'stripes',

    // Performance Simulator & Electronics
    rideMode: 'race',
    absMode: 'track',
    tcsLevel: 2,
    quickshifterActive: true,
    launchControlActive: false,
    isEngineRunning: false,

    // Studio & Camera
    cameraAngle: 'threequarter',
    environmentTheme: 'cyberpunk',
    autoRotate360: false,
    rotationSpeed: 1.5,
    headlightOn: true,
    underglowOn: true,
    underglowColor: '#00f0ff',
    isXRayMode: false,

    // Auto-Assembly & Exploded View
    isAssembling: false,
    assemblyStep: 12,
    explodedFactor: 0.0
  };

  // --- PROCEDURAL TEXTURES FACTORY ---
  const TextureFactory = {
    createCarbonFiber() {
      const cvs = document.createElement('canvas');
      cvs.width = 128; cvs.height = 128;
      const ctx = cvs.getContext('2d');
      ctx.fillStyle = '#0e1014'; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#1c2027';
      for (let y = 0; y < 128; y += 8) {
        for (let x = 0; x < 128; x += 8) {
          if ((x / 8 + y / 8) % 2 === 0) ctx.fillRect(x, y, 8, 8);
        }
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 128; i += 4) { ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); }
      ctx.stroke();

      const tex = new THREE.CanvasTexture(cvs);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(8, 8);
      return tex;
    },

    createTreadTexture(profile) {
      const cvs = document.createElement('canvas');
      cvs.width = 256; cvs.height = 1024;
      const ctx = cvs.getContext('2d');
      ctx.fillStyle = '#14161a'; ctx.fillRect(0, 0, 256, 1024);

      if (profile === 'slick') {
        ctx.fillStyle = '#1b1e24';
        ctx.fillRect(0, 0, 256, 1024);
      } else if (profile === 'offroad' || profile === 'adventure') {
        ctx.fillStyle = '#0a0b0d';
        for (let y = 0; y < 1024; y += 64) {
          ctx.fillRect(30, y + 8, 80, 44);
          ctx.fillRect(146, y + 8, 80, 44);
          ctx.fillRect(90, y + 36, 76, 44);
        }
      } else if (profile === 'classic') {
        ctx.strokeStyle = '#08090b'; ctx.lineWidth = 8;
        for (let x = 40; x <= 220; x += 35) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1024); ctx.stroke();
        }
      } else {
        ctx.strokeStyle = '#08090b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        for (let y = 0; y < 1024; y += 36) {
          ctx.beginPath(); ctx.moveTo(25, y); ctx.lineTo(105, y + 26); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(231, y); ctx.lineTo(151, y + 26); ctx.stroke();
        }
      }

      const tex = new THREE.CanvasTexture(cvs);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 4);
      return tex;
    },

    createRadiatorMesh() {
      const cvs = document.createElement('canvas');
      cvs.width = 128; cvs.height = 128;
      const ctx = cvs.getContext('2d');
      ctx.fillStyle = '#12151b'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#2b3340'; ctx.lineWidth = 1.5;
      for (let y = 0; y < 128; y += 6) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(cvs);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 4);
      return tex;
    }
  };

  // --- THREE.JS SCENE, CAMERAS, MATERIALS ---
  let scene, camera, renderer, controls;
  let motorcycleRoot;
  let materials = {};
  let partGroups = {}; // 35 individual part groups
  let spotLightKey, spotLightRim, fillLight;
  let turntableRing, platformMesh, underglowLight, headlightLight;
  
  // Dedicated rotating groups for physically accurate rolling wheel rotation
  let frontWheelRotatingGroup = null;
  let rearWheelRotatingGroup = null;
  let exhaustFlameLight = null, exhaustFlameMesh = null;
  let engineVibrationGroup = null;

  function initThree() {
    const container = document.getElementById('canvas-container');
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07090d);
    scene.fog = new THREE.FogExp2(0x07090d, 0.045);

    // Standard motorcycle camera perspective, centered on motorcycle center of mass
    camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(3.6, 1.55, 3.6);

    const canvas = document.getElementById('webgl-canvas');
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.4;
    controls.maxDistance = 10.0;
    controls.maxPolarAngle = Math.PI / 2 + 0.02;
    controls.target.set(0, 0.58, 0); // Exact center of motorcycle mass

    setupLighting();
    setupShowroomFloor();
    initMaterials();
    buildMotorcycleAssembly();

    window.addEventListener('resize', onWindowResize);
    animate();
  }

  function setupLighting() {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambientLight);

    spotLightKey = new THREE.SpotLight(0xffffff, 2.6, 30, Math.PI / 4, 0.35, 1.2);
    spotLightKey.position.set(3.5, 6, 4.5);
    spotLightKey.castShadow = true;
    spotLightKey.shadow.mapSize.width = 2048;
    spotLightKey.shadow.mapSize.height = 2048;
    scene.add(spotLightKey);

    spotLightRim = new THREE.SpotLight(0x00f0ff, 3.4, 28, Math.PI / 4, 0.4, 1.0);
    spotLightRim.position.set(-4.5, 4.0, -3.5);
    scene.add(spotLightRim);

    fillLight = new THREE.DirectionalLight(0xffaa66, 0.85);
    fillLight.position.set(0, 3, -5);
    scene.add(fillLight);
  }

  function setupShowroomFloor() {
    const geo = new THREE.CylinderGeometry(4.8, 4.8, 0.08, 64);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x101319,
      roughness: 0.25,
      metalness: 0.85
    });
    platformMesh = new THREE.Mesh(geo, mat);
    platformMesh.position.y = -0.04;
    platformMesh.receiveShadow = true;
    scene.add(platformMesh);

    const ringGeo = new THREE.RingGeometry(4.65, 4.78, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });
    turntableRing = new THREE.Mesh(ringGeo, ringMat);
    turntableRing.rotation.x = -Math.PI / 2;
    turntableRing.position.y = 0.002;
    scene.add(turntableRing);

    underglowLight = new THREE.PointLight(0x00f0ff, 2.5, 5.5);
    underglowLight.position.set(0, 0.18, 0);
    scene.add(underglowLight);
  }

  function initMaterials() {
    materials.carbonFiber = new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      roughness: 0.35,
      metalness: 0.65,
      map: TextureFactory.createCarbonFiber()
    });

    materials.body = new THREE.MeshStandardMaterial({
      color: state.bodyColor,
      roughness: 0.12,
      metalness: 0.88,
      clearcoat: 0.95,
      clearcoatRoughness: 0.05
    });

    materials.tank = new THREE.MeshStandardMaterial({
      color: state.tankColor,
      roughness: 0.12,
      metalness: 0.88,
      clearcoat: 0.95
    });

    materials.frame = new THREE.MeshStandardMaterial({
      color: state.frameColor,
      roughness: 0.32,
      metalness: 0.85
    });

    materials.chrome = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.98
    });

    materials.titaniumBlue = new THREE.MeshStandardMaterial({
      color: 0x3d64a0,
      roughness: 0.18,
      metalness: 0.92
    });

    materials.goldAnodized = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.15,
      metalness: 0.92
    });

    materials.tyre = new THREE.MeshStandardMaterial({
      color: 0x14161a,
      roughness: 0.85,
      metalness: 0.05,
      map: TextureFactory.createTreadTexture('track')
    });

    materials.disc = new THREE.MeshStandardMaterial({
      color: 0xd4d8df,
      roughness: 0.22,
      metalness: 0.95
    });

    materials.caliper = new THREE.MeshStandardMaterial({
      color: 0xff1e27,
      roughness: 0.25,
      metalness: 0.8
    });

    materials.seat = new THREE.MeshStandardMaterial({
      color: state.seatColor,
      roughness: 0.88,
      metalness: 0.05
    });

    materials.glass = new THREE.MeshPhysicalMaterial({
      color: 0x05080c,
      transparent: true,
      opacity: 0.45,
      roughness: 0.04,
      transmission: 0.9,
      ior: 1.52
    });

    materials.ledEmissive = new THREE.MeshBasicMaterial({
      color: 0xffffff
    });

    materials.tailLed = new THREE.MeshStandardMaterial({
      color: 0xff1e27,
      emissive: 0xff1e27,
      emissiveIntensity: 2.2
    });
  }

  // --- PROCEDURAL 35-PART 3D MOTORCYCLE BUILDER (REALISTIC PROPORTIONS) ---
  function buildMotorcycleAssembly() {
    if (motorcycleRoot) scene.remove(motorcycleRoot);

    motorcycleRoot = new THREE.Group();
    motorcycleRoot.name = 'MotorcycleRoot';
    scene.add(motorcycleRoot);

    partGroups = {};

    function reg(partKey, meshOrGroup, assembledPos, explodeDelta) {
      const g = new THREE.Group();
      g.name = `Part_${partKey}`;
      g.position.copy(assembledPos);
      g.add(meshOrGroup);
      motorcycleRoot.add(g);

      partGroups[partKey] = {
        group: g,
        basePos: assembledPos.clone(),
        explodeDelta: explodeDelta.clone(),
        visible: state.parts[partKey] ? state.parts[partKey].visible : true
      };
      g.visible = partGroups[partKey].visible;
    }

    // REALISTIC MOTORCYCLE SPECIFICATION CONSTANTS
    // Wheelbase = 1.44m (Front axle at Z = +0.72m, Rear axle at Z = -0.72m)
    // Tyre Outer Radius R = 0.32m -> Axle Height Y = 0.32m
    // Bottom of both wheels sits precisely on the ground floor at Y = 0.00m!
    const AXLE_Y = 0.32;
    const FRONT_Z = 0.72;
    const REAR_Z = -0.72;

    // 1. FRAME & CHASSIS (Part 22) - Centered at center of mass
    const frameG = build3DFrame(state.currentModel);
    reg('frame', frameG, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0));

    // 2. ENGINE & MOTOR (Part 24) - Positioned low in frame
    engineVibrationGroup = new THREE.Group();
    const engineG = build3DEngine(state.currentModel);
    engineVibrationGroup.add(engineG);
    reg('engine', engineVibrationGroup, new THREE.Vector3(0, 0.36, 0.05), new THREE.Vector3(0, -0.45, 0));

    // 3. FRONT SUSPENSION / FORKS (Part 20) - Connects triple clamps to front axle
    const forkG = build3DFrontFork(state.currentModel);
    reg('frontSuspension', forkG, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.4, 0.6));

    // 4. FRONT WHEEL & TYRE (Parts 14, 16, 18) - Centered exactly on front axle
    const fWheelObj = build3DWheel(state.parts.frontWheel.style, state.parts.frontTyre.profile, true);
    frontWheelRotatingGroup = fWheelObj.rotatingGroup;
    reg('frontWheel', fWheelObj.wheelGroup, new THREE.Vector3(0, AXLE_Y, FRONT_Z), new THREE.Vector3(0, 0, 0.9));

    // 5. REAR SWINGARM (Part 23) - Pivots from frame to rear axle
    const swingG = build3DSwingarm(state.currentModel);
    reg('swingarm', swingG, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.3, -0.5));

    // 6. REAR WHEEL & TYRE (Parts 15, 17, 19, 29) - Centered exactly on rear axle
    const rWheelObj = build3DWheel(state.parts.rearWheel.style, state.parts.rearTyre.profile, false);
    rearWheelRotatingGroup = rWheelObj.rotatingGroup;
    reg('rearWheel', rWheelObj.wheelGroup, new THREE.Vector3(0, AXLE_Y, REAR_Z), new THREE.Vector3(0, 0, -0.9));

    // 7. REAR SUSPENSION / MONOSHOCK (Part 21)
    const shockG = build3DShock(state.currentModel);
    reg('rearSuspension', shockG, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.4, -0.2));

    // 8. FUEL TANK (Part 4) - Sits on frame backbone
    const tankG = build3DFuelTank(state.parts.fuelTank.shape);
    reg('fuelTank', tankG, new THREE.Vector3(0, 0.84, 0.18), new THREE.Vector3(0, 0.6, 0.1));

    // 9. RIDER SEAT (Part 7) & PILLION (Part 8) - Realistic 830mm seat height
    const seatG = build3DSeat(state.parts.riderSeat.style, state.currentModel);
    reg('riderSeat', seatG, new THREE.Vector3(0, 0.82, -0.25), new THREE.Vector3(0, 0.5, -0.2));

    // 10. HANDLEBARS & CONTROLS (Part 9) - Clamped to top triple clamp
    const barG = build3DHandlebar(state.parts.handlebar.style, state.currentModel);
    reg('handlebar', barG, new THREE.Vector3(0, 0.94, 0.44), new THREE.Vector3(0, 0.5, 0.4));

    // 11. HEADLIGHT & NOSE COWL (Part 11)
    const headG = build3DHeadlight(state.parts.headlights.style, state.currentModel);
    reg('headlights', headG, new THREE.Vector3(0, 0.88, 0.76), new THREE.Vector3(0, 0.4, 0.8));

    // 12. TAIL LIGHT & REAR (Part 12)
    const tailG = build3DTailLight(state.currentModel);
    reg('tailLights', tailG, new THREE.Vector3(0, 0.86, -0.74), new THREE.Vector3(0, 0.4, -0.8));

    // 13. EXHAUST SYSTEM (Header & Silencer - Parts 26, 27)
    const exhaustG = build3DExhaust(state.parts.silencer.style, state.currentModel);
    reg('silencer', exhaustG, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.5, -0.2, -0.4));

    // 14. FRONT MUDGUARD (Part 5) - Hugs front tyre
    const fMudG = build3DFrontMudguard(state.parts.frontMudguard.style, state.currentModel);
    reg('frontMudguard', fMudG, new THREE.Vector3(0, AXLE_Y, FRONT_Z), new THREE.Vector3(0, 0.3, 0.6));

    // 15. REAR MUDGUARD & HUGGER (Part 6) - Hugs rear tyre
    const rMudG = build3DRearMudguard(state.currentModel);
    reg('rearMudguard', rMudG, new THREE.Vector3(0, AXLE_Y, REAR_Z), new THREE.Vector3(0, 0.3, -0.6));

    // 16. AERODYNAMIC FAIRINGS (Front & Side - Parts 1, 2, 3)
    const fairingG = build3DFairings(state.currentModel);
    reg('frontFairing', fairingG, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.3, 0.5));

    // 17. RADIATOR & COOLING (Part 25)
    const radG = build3DRadiator(state.currentModel);
    reg('radiator', radG, new THREE.Vector3(0, 0.55, 0.42), new THREE.Vector3(0, -0.2, 0.4));

    // 18. FOOT PEGS & REARSETS (Part 28)
    const pegsG = build3DFootPegs(state.currentModel);
    reg('footPegs', pegsG, new THREE.Vector3(0, 0.38, -0.16), new THREE.Vector3(0.4, -0.3, 0));

    // 19. ADVENTURE CRASH CAGE & PANNIERS (Parts 33, 34)
    const cageG = build3DAdventureAccessories(state.currentModel);
    reg('engineGuard', cageG, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0));

    // 20. NUMBER PLATE & TAIL TIDY (Part 35)
    const tidyG = build3DTailTidy(state.currentModel);
    reg('numberPlateHolder', tidyG, new THREE.Vector3(0, 0.68, -0.84), new THREE.Vector3(0, -0.2, -0.5));

    updateExplodedTransformations();
    updatePerformanceSpecs();
    populate35PartsListUI();
  }

  // --- MECHANICALLY ACCURATE WHEEL BUILDER (ALIGNED AXLE & ROLLING ROTATION) ---
  function build3DWheel(wheelStyle, tyreProfile, isFront) {
    const wheelGroup = new THREE.Group();
    const radius = 0.32; // Standard 17-inch superbike tyre outer radius
    const width = isFront ? 0.12 : (tyreProfile === 'wide_rear' ? 0.24 : 0.19);
    const rimRadius = 0.216; // 17-inch rim radius (432mm diameter)

    // 1. ROTATING ASSEMBLY (Everything that spins with the axle)
    const rotatingGroup = new THREE.Group();
    rotatingGroup.name = isFront ? 'FrontWheelRotatingAssembly' : 'RearWheelRotatingAssembly';
    wheelGroup.add(rotatingGroup);

    // TYRE MESH: Rotated into YZ plane so its rolling circumference is in YZ and its axle is along X!
    const tyreMat = materials.tyre.clone();
    tyreMat.map = TextureFactory.createTreadTexture(tyreProfile);
    tyreMat.needsUpdate = true;

    const tyreGeo = new THREE.TorusGeometry(radius - (width * 0.42), width * 0.42, 24, 64);
    tyreGeo.rotateY(Math.PI / 2); // Rotate geometry natively into YZ plane!
    const tyre = new THREE.Mesh(tyreGeo, tyreMat);
    tyre.castShadow = true;
    rotatingGroup.add(tyre);

    const rimMat = (wheelStyle === 'spoke' || state.currentModel === 'classic') ? materials.chrome : materials.frame;

    // RIM OUTER BARREL: Cylinder oriented along the X-axis
    const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.85, 36, 1, true);
    rimGeo.rotateZ(Math.PI / 2); // Natively align cylinder length along the X-axis!
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rotatingGroup.add(rim);

    // RIM EDGES / FLANGES (Left and Right)
    [-width * 0.42, width * 0.42].forEach(x => {
      const flangeGeo = new THREE.TorusGeometry(rimRadius + 0.008, 0.007, 12, 36);
      flangeGeo.rotateY(Math.PI / 2);
      const flange = new THREE.Mesh(flangeGeo, rimMat);
      flange.position.x = x;
      rotatingGroup.add(flange);
    });

    // CENTRAL WHEEL HUB: Oriented along the X-axis
    const hubGeo = new THREE.CylinderGeometry(0.062, 0.062, width * 1.05, 24);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    rotatingGroup.add(hub);

    // SPOKES / RIM CENTERS (Rotate cleanly in YZ plane around X-axis)
    if (wheelStyle === 'spoke' || state.currentModel === 'classic') {
      // 36 Procedural Crossed Wire Spokes (True 3D Wire Spokes from Hub to Rim)
      const spokeMat = materials.chrome;
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2;
        const side = (i % 2 === 0 ? 1 : -1);
        const hubX = side * (width * 0.4);
        const rimX = side * (width * 0.15);
        const hubP = new THREE.Vector3(hubX, Math.cos(ang) * 0.058, Math.sin(ang) * 0.058);
        const crossOffset = (i % 4 < 2 ? 0.35 : -0.35);
        const rimP = new THREE.Vector3(rimX, Math.cos(ang + crossOffset) * (rimRadius - 0.005), Math.sin(ang + crossOffset) * (rimRadius - 0.005));

        const dist = hubP.distanceTo(rimP);
        const spkGeo = new THREE.CylinderGeometry(0.003, 0.003, dist, 6);
        const spk = new THREE.Mesh(spkGeo, spokeMat);
        spk.position.copy(hubP.clone().add(rimP).multiplyScalar(0.5));
        spk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rimP.clone().sub(hubP).normalize());
        rotatingGroup.add(spk);
      }
    } else if (wheelStyle === 'disc_solid') {
      // Solid Aerodynamic Carbon / Alloy Disc
      const discGeo = new THREE.CylinderGeometry(rimRadius * 0.98, rimRadius * 0.98, width * 0.18, 36);
      discGeo.rotateZ(Math.PI / 2);
      const disc = new THREE.Mesh(discGeo, rimMat);
      rotatingGroup.add(disc);
    } else {
      // 5-Spoke Star or 10-Spoke Forged Racing (Radiating in YZ plane)
      const count = wheelStyle === 'alloy_star' ? 5 : 10;
      for (let s = 0; s < count; s++) {
        const a = (s / count) * Math.PI * 2;
        const spkGeo = new THREE.BoxGeometry(width * 0.22, rimRadius * 0.88, 0.022);
        const spk = new THREE.Mesh(spkGeo, rimMat);
        spk.position.set(0, Math.cos(a) * (rimRadius * 0.45), Math.sin(a) * (rimRadius * 0.45));
        spk.rotation.x = -a; // Rotates in YZ plane around X!
        rotatingGroup.add(spk);
      }
    }

    // BRAKE ROTORS (Rotate with wheel in YZ plane)
    const discSides = isFront ? [-0.075, 0.075] : [-0.075];
    discSides.forEach(dx => {
      const discGeo = new THREE.RingGeometry(0.11, 0.165, 36);
      discGeo.rotateY(Math.PI / 2); // Natively in YZ plane!
      const disc = new THREE.Mesh(discGeo, materials.disc);
      disc.position.x = dx;
      rotatingGroup.add(disc);
    });

    // REAR DRIVE SPROCKET (Rotates with rear wheel on left side)
    if (!isFront) {
      const spktGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.012, 36);
      spktGeo.rotateZ(Math.PI / 2);
      const spkt = new THREE.Mesh(spktGeo, materials.goldAnodized);
      spkt.position.x = -0.092;
      rotatingGroup.add(spkt);
    }

    // 2. STATIC ASSEMBLY (Non-rotating hardware: Brembo calipers & axle bolts)
    const staticGroup = new THREE.Group();
    staticGroup.name = isFront ? 'FrontWheelStaticHardware' : 'RearWheelStaticHardware';
    wheelGroup.add(staticGroup);

    // Stationary Brake Calipers (Fixed to fork slider or swingarm)
    discSides.forEach(dx => {
      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.10, 0.06), materials.caliper);
      // Positioned to grip the rotor edge at radius 0.14m
      cal.position.set(dx, 0.09, -0.10);
      cal.rotation.x = -0.85;
      staticGroup.add(cal);
    });

    // Axle Spindle End Caps
    [-width * 0.58, width * 0.58].forEach(ax => {
      const boltGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.025, 12);
      boltGeo.rotateZ(Math.PI / 2);
      const bolt = new THREE.Mesh(boltGeo, materials.chrome);
      bolt.position.x = ax;
      staticGroup.add(bolt);
    });

    return { wheelGroup, rotatingGroup, staticGroup };
  }

  // --- COMPONENT GEOMETRIES (PROPORTIONALLY BALANCED) ---
  function build3DFrame(model) {
    const group = new THREE.Group();
    const mat = materials.frame;

    function addTube(p1, p2, r = 0.028) {
      const v1 = new THREE.Vector3(...p1);
      const v2 = new THREE.Vector3(...p2);
      const dist = v1.distanceTo(v2);
      const geo = new THREE.CylinderGeometry(r, r, dist, 12);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.position.copy(v1.clone().add(v2).multiplyScalar(0.5));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
      group.add(m);
    }

    // Steering Headstock (Z = 0.46, Y = 0.92) angled at ~23.5 degrees
    const headstock = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 16), mat);
    headstock.position.set(0, 0.92, 0.46);
    headstock.rotation.x = 0.41;
    group.add(headstock);

    if (model === 'classic') {
      // Vintage Double-Cradle Steel Tube Frame
      addTube([0, 0.90, 0.45], [0, 0.72, 0.15], 0.038); // Backbone
      addTube([0, 0.72, 0.15], [0, 0.55, -0.15], 0.038);
      // Down tubes
      addTube([0, 0.88, 0.46], [-0.14, 0.45, 0.28], 0.028);
      addTube([0, 0.88, 0.46], [0.14, 0.45, 0.28], 0.028);
      addTube([-0.14, 0.45, 0.28], [-0.14, 0.22, 0.15], 0.026);
      addTube([0.14, 0.45, 0.28], [0.14, 0.22, 0.15], 0.026);
      addTube([-0.14, 0.22, 0.15], [-0.14, 0.22, -0.12], 0.026);
      addTube([0.14, 0.22, 0.15], [0.14, 0.22, -0.12], 0.026);
      addTube([-0.14, 0.22, -0.12], [0, 0.42, -0.15], 0.028);
      addTube([0.14, 0.22, -0.12], [0, 0.42, -0.15], 0.028);
    } else {
      // Modern Trellis / Twin-Spar Beam Frame
      [-0.14, 0.14].forEach(s => {
        addTube([0, 0.92, 0.46], [s, 0.75, 0.25], 0.032);
        addTube([s, 0.75, 0.25], [s, 0.52, 0.02], 0.028);
        addTube([s, 0.52, 0.02], [s, 0.42, -0.15], 0.032);
        addTube([0, 0.84, 0.46], [s * 1.15, 0.48, 0.26], 0.026);
        addTube([s * 1.15, 0.48, 0.26], [s, 0.42, -0.15], 0.026);
      });
    }

    // Rear Subframe (Supports seat & tail)
    [-0.10, 0.10].forEach(s => {
      addTube([s, 0.75, -0.15], [s * 0.75, 0.82, -0.65], 0.022);
      addTube([s, 0.55, -0.15], [s * 0.75, 0.82, -0.65], 0.020);
    });

    return group;
  }

  function build3DEngine(model) {
    const group = new THREE.Group();
    const caseMat = model === 'classic' ? materials.chrome : materials.frame;

    if (model === 'classic') {
      // Vintage Air-Cooled Finned Single Cylinder with Pushrod Tubes
      const crank = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.30), caseMat);
      group.add(crank);

      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.24, 18), caseMat);
      cyl.position.set(0, 0.20, 0.02);
      group.add(cyl);

      // Cooling fins
      for (let i = 0; i < 6; i++) {
        const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.14 - i * 0.004, 0.14 - i * 0.004, 0.012, 18), materials.chrome);
        fin.position.set(0, 0.11 + i * 0.038, 0.02);
        group.add(fin);
      }

      // Chrome kickstarter lever
      const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), materials.chrome);
      kick.position.set(0.17, 0.02, -0.08);
      kick.rotation.z = 0.35;
      group.add(kick);
    } else {
      // 90° V-Twin Superbike Engine with Slipper Clutch & Sight Glass
      const crank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.36), caseMat);
      group.add(crank);

      // Front & Rear Cylinders
      const cylF = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.22, 16), materials.frame);
      cylF.position.set(0, 0.18, 0.12);
      cylF.rotation.x = 0.55;
      group.add(cylF);

      const cylR = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.22, 16), materials.frame);
      cylR.position.set(0, 0.18, -0.10);
      cylR.rotation.x = -0.55;
      group.add(cylR);

      // Dry Clutch with Carbon Cover
      const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24), materials.caliper);
      clutch.rotation.z = Math.PI / 2;
      clutch.position.set(0.175, 0.02, -0.04);
      group.add(clutch);

      const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24), materials.carbonFiber);
      cover.rotation.z = Math.PI / 2;
      cover.position.set(0.195, 0.02, -0.04);
      group.add(cover);
    }

    return group;
  }

  function build3DFrontFork(model) {
    const group = new THREE.Group();
    const stanchionMat = model === 'classic' ? materials.chrome : materials.goldAnodized;

    // Headstock at (0, 0.92, 0.46) connecting to front axle at (0, 0.32, 0.72)
    const topClamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.035, 0.10), materials.frame);
    topClamp.position.set(0, 0.96, 0.44);
    topClamp.rotation.x = 0.41;
    group.add(topClamp);

    const botClamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.035, 0.10), materials.frame);
    botClamp.position.set(0, 0.82, 0.495);
    botClamp.rotation.x = 0.41;
    group.add(botClamp);

    const sides = [-0.11, 0.11];
    sides.forEach(s => {
      // Inverted USD Fork or Telescopic
      const pTop = new THREE.Vector3(s, 0.96, 0.44);
      const pMid = new THREE.Vector3(s, 0.62, 0.585);
      const pBot = new THREE.Vector3(s, 0.32, 0.72);

      // Upper Stanchion
      const d1 = pTop.distanceTo(pMid);
      const up = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, d1, 16), stanchionMat);
      up.position.copy(pTop.clone().add(pMid).multiplyScalar(0.5));
      up.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pMid.clone().sub(pTop).normalize());
      group.add(up);

      // Lower Slider (reaches axle clamp at front axle)
      const d2 = pMid.distanceTo(pBot);
      const low = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, d2, 16), materials.frame);
      low.position.copy(pMid.clone().add(pBot).multiplyScalar(0.5));
      low.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pBot.clone().sub(pMid).normalize());
      group.add(low);

      if (model === 'classic') {
        // Classic Rubber Fork Gaiters
        for (let b = 0; b < 6; b++) {
          const boot = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.010, 8, 16), materials.seat);
          boot.position.copy(pMid.clone().lerp(pTop, 0.12 + b * 0.12));
          boot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pMid.clone().sub(pTop).normalize());
          group.add(boot);
        }
      }
    });

    return group;
  }

  function build3DSwingarm(model) {
    const group = new THREE.Group();
    const mat = model === 'classic' ? materials.chrome : materials.frame;

    // Swingarm pivot at (0, 0.40, -0.15) connecting to rear axle at (0, 0.32, -0.72)
    const sides = [-0.11, 0.11];
    sides.forEach(s => {
      const p1 = new THREE.Vector3(s, 0.40, -0.15);
      const p2 = new THREE.Vector3(s, 0.32, -0.72);
      const dist = p1.distanceTo(p2);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.075, dist), mat);
      arm.position.copy(p1.clone().add(p2).multiplyScalar(0.5));
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), p2.clone().sub(p1).normalize());
      group.add(arm);
    });

    // Cross-brace at pivot
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), mat);
    brace.rotation.z = Math.PI / 2;
    brace.position.set(0, 0.40, -0.18);
    group.add(brace);

    return group;
  }

  function build3DShock(model) {
    const group = new THREE.Group();
    if (model === 'classic') {
      // Twin Chrome Coilovers
      [-0.14, 0.14].forEach(x => {
        const p1 = new THREE.Vector3(x, 0.72, -0.38);
        const p2 = new THREE.Vector3(x, 0.34, -0.66);
        const dist = p1.distanceTo(p2);
        const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, dist, 12), materials.chrome);
        shock.position.copy(p1.clone().add(p2).multiplyScalar(0.5));
        shock.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        group.add(shock);
      });
    } else {
      // Central TTX Monoshock (Connecting swingarm upper link to frame)
      const p1 = new THREE.Vector3(0, 0.68, -0.20);
      const p2 = new THREE.Vector3(0, 0.44, -0.36);
      const dist = p1.distanceTo(p2);
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, dist, 16), materials.goldAnodized);
      shock.position.copy(p1.clone().add(p2).multiplyScalar(0.5));
      shock.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
      group.add(shock);

      const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, dist * 0.65, 16, 1, true), materials.caliper);
      spring.position.copy(shock.position);
      spring.quaternion.copy(shock.quaternion);
      group.add(spring);
    }
    return group;
  }

  // --- 15 FUEL TANK SHAPES (PROPORTIONALLY SCALED & SCULPTED) ---
  function build3DFuelTank(shape) {
    const group = new THREE.Group();
    const mat = materials.tank;

    let tankMesh;
    if (shape === 'teardrop' || shape === 'classic_round') {
      const geo = new THREE.SphereGeometry(0.24, 32, 20);
      geo.scale(0.85, 0.65, 1.45);
      tankMesh = new THREE.Mesh(geo, mat);
      tankMesh.position.set(0, 0.05, 0);
    } else if (shape === 'adventure' || shape === 'touring') {
      // Large 30L Adventure Tank with side shoulders
      const geo = new THREE.BoxGeometry(0.44, 0.32, 0.58);
      tankMesh = new THREE.Mesh(geo, mat);
    } else if (shape === 'cafe') {
      const geo = new THREE.BoxGeometry(0.34, 0.25, 0.54);
      tankMesh = new THREE.Mesh(geo, mat);
    } else {
      // Hyper Superbike / Track Racing Muscular Tank
      const geo = new THREE.BoxGeometry(0.36, 0.26, 0.52);
      tankMesh = new THREE.Mesh(geo, mat);
    }

    tankMesh.name = 'TankMesh';
    tankMesh.castShadow = true;
    group.add(tankMesh);

    // Fuel Cap
    const capGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.024, 24);
    const capMat = (shape === 'teardrop' || shape === 'classic_round') ? materials.chrome : materials.frame;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(0, 0.16, 0.06);
    group.add(cap);

    // Silicone Knee Pads
    if (state.parts.fuelTank.kneePads) {
      [-0.18, 0.18].forEach(x => {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12, 0.20), materials.seat);
        pad.position.set(x, 0.02, -0.05);
        group.add(pad);
      });
    }

    return group;
  }

  function build3DSeat(style, model) {
    const group = new THREE.Group();
    const mat = materials.seat;

    if (style === 'classic_single' || model === 'classic') {
      // Sprung Solo Saddle
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.065, 0.30), mat);
      group.add(saddle);

      // Springs under seat
      [-0.08, 0.08].forEach(x => {
        const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 10), materials.chrome);
        spr.position.set(x, -0.06, -0.10);
        group.add(spr);
      });
    } else if (style === 'dual_comfort' || model === 'adventure') {
      // Dual-Level Touring Seat
      const rider = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.32), mat);
      rider.position.set(0, 0, 0.08);
      group.add(rider);

      const pillion = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.13, 0.28), mat);
      pillion.position.set(0, 0.05, -0.18);
      group.add(pillion);
    } else {
      // Split Sport Alcantara with Bum-Stop
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.32), mat);
      group.add(seat);

      const bumStop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.10), mat);
      bumStop.position.set(0, 0.08, -0.15);
      group.add(bumStop);
    }

    return group;
  }

  function build3DHandlebar(style, model) {
    const group = new THREE.Group();
    const mat = model === 'classic' ? materials.chrome : materials.frame;

    if (style === 'classic_upright' || model === 'classic') {
      // Classic Chrome Upright Bars
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 16), mat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.12, 0);
      group.add(bar);

      // Round Classic Mirrors
      [-0.32, 0.32].forEach(x => {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), materials.chrome);
        stem.position.set(x, 0.18, 0);
        group.add(stem);
        const mirr = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), materials.chrome);
        mirr.position.set(x, 0.25, -0.02);
        group.add(mirr);
      });
    } else if (style === 'adventure_tapered' || model === 'adventure') {
      // Wide Adventure Bars with Handguards
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.78, 16), mat);
      bar.rotation.z = Math.PI / 2;
      group.add(bar);

      [-0.38, 0.38].forEach(x => {
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.09, 0.14), materials.carbonFiber);
        guard.position.set(x, 0, 0.04);
        group.add(guard);
      });
    } else {
      // Clip-on Low Racing Bars & TFT Cockpit Screen
      [-0.20, 0.20].forEach(x => {
        const clip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 12), mat);
        clip.rotation.z = Math.PI / 2 + (x > 0 ? -0.15 : 0.15);
        clip.position.set(x, -0.02, 0.02);
        group.add(clip);
      });

      // Digital TFT Dashboard Display Screen
      const cvs = document.createElement('canvas');
      cvs.width = 512; cvs.height = 320;
      const dashTex = new THREE.CanvasTexture(cvs);
      const dashScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.15, 0.095),
        new THREE.MeshBasicMaterial({ map: dashTex })
      );
      dashScreen.position.set(0, 0.05, 0.05);
      dashScreen.rotation.x = -0.55;
      group.add(dashScreen);

      group.userData.dashCanvas = cvs;
      group.userData.dashTex = dashTex;
    }

    return group;
  }

  function build3DHeadlight(style, model) {
    const group = new THREE.Group();

    if (style === 'classic_round' || model === 'classic') {
      // Classic Round Chrome Halogen Bucket
      const bucket = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 20), materials.chrome);
      group.add(bucket);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), materials.ledEmissive);
      lens.position.set(0, 0, 0.115);
      group.add(lens);

      [-0.18, 0.18].forEach(x => {
        const ind = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 14), materials.chrome);
        ind.rotation.z = Math.PI / 2;
        ind.position.set(x, 0, 0);
        group.add(ind);
      });
    } else if (model === 'adventure') {
      // Dakar Rally Stacked Projectors
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.14), materials.frame);
      group.add(cowl);

      [0.05, -0.05].forEach(y => {
        const proj = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), materials.ledEmissive);
        proj.position.set(0, y, 0.075);
        group.add(proj);
      });
    } else {
      // Twin Projector / Aggressive Cyber Headlights
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.16), materials.body);
      group.add(nose);

      [-0.075, 0.075].forEach(x => {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.06), materials.ledEmissive);
        led.position.set(x, -0.02, 0.082);
        group.add(led);
      });
    }

    // Dynamic light beam
    headlightLight = new THREE.SpotLight(0xffffff, 4.0, 16, Math.PI / 6, 0.3, 1.0);
    headlightLight.position.set(0, 0, 0.15);
    headlightLight.target.position.set(0, -0.4, 7.0);
    group.add(headlightLight);
    group.add(headlightLight.target);

    return group;
  }

  function build3DTailLight(model) {
    const group = new THREE.Group();
    if (model === 'classic') {
      const light = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 16), materials.tailLed);
      light.rotation.x = Math.PI / 2;
      group.add(light);
    } else {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.03), materials.tailLed);
      group.add(bar);
    }
    return group;
  }

  // --- 10 EXHAUST SILENCER DESIGNS ---
  function build3DExhaust(style, model) {
    const group = new THREE.Group();
    const mat = (model === 'classic' || style === 'classic_peashooter') ? materials.chrome : materials.titaniumBlue;

    // Header Pipe (Under engine along belly)
    const header = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.65, 16), mat);
    header.position.set(0.10, 0.22, 0.05);
    header.rotation.x = 0.45;
    group.add(header);

    // Silencer Canister Variants
    let silencer;
    if (style === 'classic_peashooter' || model === 'classic') {
      // Classic Pea-Shooter
      silencer = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.75, 20), materials.chrome);
      silencer.rotation.x = Math.PI / 2 - 0.14;
      silencer.position.set(0.18, 0.28, -0.55);
    } else if (style === 'dual_shotgun') {
      // Twin Shotgun Stacked
      silencer = new THREE.Group();
      [-0.04, 0.04].forEach(y => {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.55, 16), materials.carbonFiber);
        can.rotation.x = Math.PI / 2 - 0.22;
        can.position.set(0.18, 0.35 + y, -0.52);
        silencer.add(can);
      });
    } else if (style === 'underseat') {
      // Under-Seat Twin
      silencer = new THREE.Group();
      [-0.06, 0.06].forEach(x => {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.58, 16), materials.titaniumBlue);
        can.position.set(x, 0.72, -0.58);
        can.rotation.x = Math.PI / 2;
        silencer.add(can);
      });
    } else {
      // Akrapovic Hex-Tip Canister
      silencer = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.56, 6), materials.carbonFiber);
      body.rotation.x = Math.PI / 2 - 0.26;
      body.position.set(0.18, 0.36, -0.52);
      silencer.add(body);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.10, 6), materials.carbonFiber);
      cap.rotation.x = -Math.PI / 2 - 0.26;
      cap.position.set(0.18, 0.44, -0.78);
      silencer.add(cap);
    }

    group.add(silencer);

    // Dynamic 3D Exhaust Flame Mesh for Backfire Pops
    const flameGeo = new THREE.ConeGeometry(0.05, 0.22, 12);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.0 });
    exhaustFlameMesh = new THREE.Mesh(flameGeo, flameMat);
    exhaustFlameMesh.rotation.x = -Math.PI / 2;
    exhaustFlameMesh.position.set(0.18, 0.44, -0.90);
    group.add(exhaustFlameMesh);

    exhaustFlameLight = new THREE.PointLight(0xff6600, 0, 3.5);
    exhaustFlameLight.position.set(0.18, 0.44, -0.92);
    group.add(exhaustFlameLight);

    return group;
  }

  function build3DFrontMudguard(style, model) {
    const group = new THREE.Group();
    if (model === 'classic') {
      const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 24, 1, true, 0, Math.PI * 0.75), materials.chrome);
      fender.rotation.z = Math.PI / 2;
      group.add(fender);
    } else if (model === 'adventure') {
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), materials.body);
      beak.rotation.x = Math.PI / 2 + 0.18;
      beak.position.set(0, 0.46, 0.12);
      group.add(beak);
    } else {
      const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.11, 20, 1, true, 0, Math.PI * 0.5), materials.carbonFiber);
      fender.rotation.z = Math.PI / 2;
      group.add(fender);
    }
    return group;
  }

  function build3DRearMudguard(model) {
    const group = new THREE.Group();
    if (model === 'classic') {
      const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 24, 1, true, 0, Math.PI * 0.65), materials.chrome);
      fender.rotation.z = Math.PI / 2;
      group.add(fender);
    } else {
      const hugger = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 18, 1, true, 0, Math.PI * 0.38), materials.carbonFiber);
      hugger.rotation.z = Math.PI / 2;
      group.add(hugger);
    }
    return group;
  }

  function build3DFairings(model) {
    const group = new THREE.Group();
    if (model === 'superbike' || model === 'racing') {
      // Side Fairings
      [-0.19, 0.19].forEach(x => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.40, 0.48), materials.body);
        side.position.set(x, 0.62, 0.22);
        group.add(side);
      });

      // Belly Pan
      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.52), materials.body);
      belly.position.set(0, 0.24, 0.05);
      group.add(belly);

      // Racing Windshield
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.28), materials.glass);
      screen.position.set(0, 1.02, 0.55);
      screen.rotation.x = -0.55;
      group.add(screen);

      // Downforce Winglets
      if (state.parts.winglets.visible) {
        [-0.26, 0.26].forEach(x => {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.12), materials.carbonFiber);
          wing.position.set(x, 0.78, 0.58);
          wing.rotation.y = (x > 0 ? -0.2 : 0.2);
          group.add(wing);
        });
      }
    } else if (model === 'adventure') {
      // Tall Adventure Touring Screen
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.42), materials.glass);
      screen.position.set(0, 1.12, 0.52);
      screen.rotation.x = -0.25;
      group.add(screen);
    }
    return group;
  }

  function build3DRadiator(model) {
    const group = new THREE.Group();
    const radMat = new THREE.MeshStandardMaterial({
      color: 0x1f242d,
      roughness: 0.5,
      metalness: 0.6,
      map: TextureFactory.createRadiatorMesh()
    });

    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.04), radMat);
    group.add(rad);
    return group;
  }

  function build3DFootPegs(model) {
    const group = new THREE.Group();
    const mat = model === 'classic' ? materials.chrome : materials.frame;

    [-0.19, 0.19].forEach(x => {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.10, 12), mat);
      peg.rotation.z = Math.PI / 2;
      peg.position.set(x, 0, 0);
      group.add(peg);
    });
    return group;
  }

  function build3DAdventureAccessories(model) {
    const group = new THREE.Group();
    if (model === 'adventure') {
      const mat = materials.frame;
      // Tubular Crash Cage
      [-0.22, 0.22].forEach(x => {
        const bar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 16, Math.PI), mat);
        bar.position.set(x, 0.48, 0.12);
        bar.rotation.y = Math.PI / 2;
        group.add(bar);

        // Auxiliary Fog Pods
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), materials.frame);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(x * 1.18, 0.58, 0.20);
        group.add(pod);

        const podLens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 14), materials.ledEmissive);
        podLens.position.set(x * 1.18, 0.58, 0.228);
        group.add(podLens);
      });

      // Aluminum Hard-Box Touring Panniers
      [-0.32, 0.32].forEach(x => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.38), materials.chrome);
        box.position.set(x, 0.68, -0.62);
        group.add(box);
      });

      // Rear Tubular Rack
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.24), materials.frame);
      rack.position.set(0, 0.86, -0.72);
      group.add(rack);
    }
    return group;
  }

  function build3DTailTidy(model) {
    const group = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.01), materials.chrome);
    plate.position.set(0, 0, 0);
    plate.rotation.x = -0.35;
    group.add(plate);
    return group;
  }

  // --- MODEL ARCHETYPE SWITCHER (Section 2) ---
  function setMotorcycleModel(modelKey) {
    state.currentModel = modelKey;

    document.querySelectorAll('.model-cat-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-model') === modelKey);
    });

    const badge = document.getElementById('current-model-badge');
    if (badge) badge.textContent = modelKey.toUpperCase();

    if (modelKey === 'classic') {
      state.parts.fuelTank.shape = 'teardrop';
      state.parts.frontWheel.style = 'spoke';
      state.parts.rearWheel.style = 'spoke';
      state.parts.frontTyre.profile = 'classic';
      state.parts.rearTyre.profile = 'classic';
      state.parts.handlebar.style = 'classic_upright';
      state.parts.riderSeat.style = 'classic_single';
      state.parts.riderSeat.color = '#6e3c1e';
      state.parts.headlights.style = 'classic_round';
      state.parts.silencer.style = 'classic_peashooter';
      state.parts.frontMudguard.style = 'classic';
      state.parts.rearMudguard.style = 'classic_chrome';
      state.parts.frontFairing.visible = false;
      state.parts.sideFairings.visible = false;
      state.parts.winglets.visible = false;
      state.bodyColor = '#111418';
      audio.setSoundProfile('twin_thump');
    } else if (modelKey === 'racing') {
      state.parts.fuelTank.shape = 'racing';
      state.parts.frontWheel.style = 'forged_y';
      state.parts.rearWheel.style = 'forged_y';
      state.parts.frontTyre.profile = 'slick';
      state.parts.rearTyre.profile = 'slick';
      state.parts.handlebar.style = 'clipons';
      state.parts.riderSeat.style = 'racing';
      state.parts.headlights.style = 'cyber_angular';
      state.parts.silencer.style = 'short_racing';
      state.parts.frontMudguard.style = 'racing_short';
      state.parts.frontFairing.visible = true;
      state.parts.sideFairings.visible = true;
      state.parts.winglets.visible = true;
      state.bodyColor = '#00f0ff';
      audio.setSoundProfile('gp_straight');
    } else if (modelKey === 'adventure') {
      state.parts.fuelTank.shape = 'adventure';
      state.parts.frontWheel.style = 'spoke';
      state.parts.rearWheel.style = 'spoke';
      state.parts.frontTyre.profile = 'offroad';
      state.parts.rearTyre.profile = 'offroad';
      state.parts.handlebar.style = 'adventure_tapered';
      state.parts.riderSeat.style = 'dual_comfort';
      state.parts.headlights.style = 'dakar_stack';
      state.parts.silencer.style = 'standard';
      state.parts.frontMudguard.style = 'adventure_beak';
      state.parts.frontFairing.visible = true;
      state.parts.sideFairings.visible = false;
      state.parts.winglets.visible = false;
      state.bodyColor = '#ffb700';
      audio.setSoundProfile('deep_baffle');
    } else {
      state.parts.fuelTank.shape = 'superbike';
      state.parts.frontWheel.style = 'forged_y';
      state.parts.rearWheel.style = 'forged_y';
      state.parts.frontTyre.profile = 'track';
      state.parts.rearTyre.profile = 'track';
      state.parts.handlebar.style = 'clipons';
      state.parts.riderSeat.style = 'split_sport';
      state.parts.headlights.style = 'twin_eye';
      state.parts.silencer.style = 'akrapovic';
      state.parts.frontMudguard.style = 'sport';
      state.parts.frontFairing.visible = true;
      state.parts.sideFairings.visible = true;
      state.parts.winglets.visible = true;
      state.bodyColor = '#ff1e27';
      audio.setSoundProfile('v4_hyper');
    }

    updateBodyMaterials();
    buildMotorcycleAssembly();

    showToast(`🏍️ Transformed to: ${modelKey.toUpperCase()} MODEL`);
    audio.playSnap();
  }

  // --- EXPLODED VIEW & AUTO-ASSEMBLY ANIMATOR ---
  function updateExplodedTransformations() {
    const f = state.explodedFactor;
    for (const key in partGroups) {
      const item = partGroups[key];
      if (item && item.group) {
        item.group.position.copy(item.basePos.clone().add(item.explodeDelta.clone().multiplyScalar(f * 1.5)));
      }
    }
  }

  const ASSEMBLY_STEPS = [
    { name: 'Chassis Frame', part: 'frame' },
    { name: 'Engine Block', part: 'engine' },
    { name: 'Front Suspension', part: 'frontSuspension' },
    { name: 'Swingarm', part: 'swingarm' },
    { name: 'Rear Suspension', part: 'rearSuspension' },
    { name: 'Front Wheel & Brakes', part: 'frontWheel' },
    { name: 'Rear Wheel & Drive', part: 'rearWheel' },
    { name: 'Exhaust System', part: 'silencer' },
    { name: 'Sculpted Fuel Tank', part: 'fuelTank' },
    { name: 'Ergonomic Seat', part: 'riderSeat' },
    { name: 'Cockpit & Lighting', part: 'headlights' },
    { name: 'Aero Fairings & Body', part: 'frontFairing' }
  ];

  function startAutoAssemble() {
    state.isAssembling = true;
    updateAutoBuildButtonUI(true);
    state.assemblyStep = 0;
    assembleNextStep();
  }

  function assembleNextStep() {
    if (!state.isAssembling) return;
    if (state.assemblyStep >= ASSEMBLY_STEPS.length) {
      stopAutoAssemble();
      showToast('🎉 Modular Auto-Assembly Complete!');
      if (window.confetti) {
        window.confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      }
      return;
    }

    state.assemblyStep++;
    const cur = ASSEMBLY_STEPS[state.assemblyStep - 1];
    document.getElementById('build-status-text').textContent = `Assembling: ${cur.name}`;
    const percent = Math.round((state.assemblyStep / ASSEMBLY_STEPS.length) * 100);
    document.getElementById('build-progress-bar').style.width = `${percent}%`;

    audio.playSnap();
    updateStepperUI();

    state.autoAssembleTimer = setTimeout(assembleNextStep, 680);
  }

  function stopAutoAssemble() {
    state.isAssembling = false;
    clearTimeout(state.autoAssembleTimer);
    updateAutoBuildButtonUI(false);
  }

  function assembleUpToStep(stepIdx) {
    state.assemblyStep = Math.max(1, Math.min(ASSEMBLY_STEPS.length, stepIdx));
    updateStepperUI();
    const percent = Math.round((state.assemblyStep / ASSEMBLY_STEPS.length) * 100);
    document.getElementById('build-progress-bar').style.width = `${percent}%`;
    const cur = ASSEMBLY_STEPS[state.assemblyStep - 1];
    document.getElementById('build-status-text').textContent = `Assembled to: ${cur.name}`;
    audio.playSnap();
  }

  // --- PERFORMANCE SPECS SIMULATOR (Section 11) ---
  function updatePerformanceSpecs() {
    let hp = 185;
    let torque = 124;
    let topSpeed = 312;
    let weight = 186;
    let cd = 0.31;

    if (state.currentModel === 'classic') {
      hp = 47; torque = 52; topSpeed = 168; weight = 195; cd = 0.44;
    } else if (modelIs('racing')) {
      hp = 215; torque = 132; topSpeed = 338; weight = 168; cd = 0.28;
    } else if (modelIs('adventure')) {
      hp = 145; torque = 128; topSpeed = 245; weight = 218; cd = 0.38;
    }

    if (state.rideMode === 'rain') {
      hp = Math.round(hp * 0.68);
      topSpeed = Math.round(topSpeed * 0.82);
    } else if (state.rideMode === 'street') {
      hp = Math.round(hp * 0.88);
    }

    const ptw = (hp / weight).toFixed(2);

    setEl('spec-hp', `${hp} HP`);
    setEl('spec-torque', `${torque} Nm`);
    setEl('spec-speed', `${topSpeed} KM/H`);
    setEl('spec-weight', `${weight} KG`);
    setEl('spec-cd', `${cd.toFixed(2)} Cd`);

    setEl('m-spec-hp', `${hp} HP`);
    setEl('m-spec-torque', `${torque} Nm`);
    setEl('m-spec-speed', `${topSpeed} KM/H`);
    setEl('m-spec-weight', `${weight} KG`);
    setEl('m-spec-cd', `${cd.toFixed(2)} Cd`);
    setEl('m-spec-ptw', `${ptw} HP/KG`);
    setEl('m-spec-mode', state.rideMode.toUpperCase());
    setEl('m-spec-abs', `${state.absMode.toUpperCase()} Mode`);
    setEl('m-spec-tcs', state.tcsLevel === 0 ? 'OFF' : `Level ${state.tcsLevel}`);
    setEl('m-spec-qs', state.quickshifterActive ? 'Bi-Directional Active' : 'Off');
    setEl('m-spec-lc', state.launchControlActive ? 'Armed' : 'Off');
  }

  function modelIs(key) {
    return state.currentModel === key;
  }

  function setEl(id, txt) {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  }

  // --- PAINT & COLOR STUDIO (30+ Colors, 7 Finishes) ---
  const COLOR_PALETTE_30 = [
    { name: 'Crimson Red', hex: '#ff1e27' },
    { name: 'Rosso Corsa', hex: '#d40000' },
    { name: 'Candy Apple', hex: '#a30000' },
    { name: 'Coral Fire', hex: '#ff3b30' },
    { name: 'Maroon Wine', hex: '#6b0f1a' },
    { name: 'Stealth Black', hex: '#111418' },
    { name: 'Carbon Black', hex: '#1a1d24' },
    { name: 'Midnight Slate', hex: '#222731' },
    { name: 'Gunmetal Gray', hex: '#4a5568' },
    { name: 'Obsidian Dark', hex: '#08090c' },
    { name: 'Electric Cyan', hex: '#00f0ff' },
    { name: 'Miami Blue', hex: '#00a8ff' },
    { name: 'Deep Navy', hex: '#002b66' },
    { name: 'Ultra Violet Blue', hex: '#3b4cca' },
    { name: 'Aqua Frost', hex: '#54a0ff' },
    { name: 'Pearl White', hex: '#f0f4f8' },
    { name: 'Liquid Silver', hex: '#bdc3c7' },
    { name: 'Titanium Ice', hex: '#d2dae2' },
    { name: 'Pure Chalk', hex: '#ffffff' },
    { name: 'Champagne Silver', hex: '#e2d9cc' },
    { name: 'Liquid Gold', hex: '#ffb700' },
    { name: 'Speed Yellow', hex: '#feca57' },
    { name: 'Acid Lime', hex: '#c8d6e5' },
    { name: 'Bumblebee Yellow', hex: '#ff9f43' },
    { name: 'Sunburst Gold', hex: '#e1b12c' },
    { name: 'Racing Green', hex: '#00552b' },
    { name: 'Acid Green', hex: '#00ff66' },
    { name: 'Olive Drab', hex: '#576574' },
    { name: 'Emerald Metallic', hex: '#10ac84' },
    { name: 'Mint Neon', hex: '#1dd1a1' },
    { name: 'Sunset Orange', hex: '#ff5500' },
    { name: 'Gulf Tangerine', hex: '#ee5253' },
    { name: 'Cyber Violet', hex: '#a800ff' },
    { name: 'Royal Purple', hex: '#5f27cd' },
    { name: 'Copper Bronze', hex: '#b33927' }
  ];

  function populateColorPaletteUI() {
    const container = document.getElementById('color-palette-30');
    if (!container) return;
    container.innerHTML = '';

    COLOR_PALETTE_30.forEach((item, idx) => {
      const sw = document.createElement('div');
      sw.className = `color-swatch-item ${idx === 0 ? 'active' : ''}`;
      sw.style.backgroundColor = item.hex;
      sw.title = item.name;
      sw.setAttribute('data-color', item.hex);
      sw.addEventListener('click', () => {
        document.querySelectorAll('.color-swatch-item').forEach(s => s.classList.remove('active'));
        sw.classList.add('active');
        applyColorToTarget(item.hex, item.name);
      });
      container.appendChild(sw);
    });
  }

  function applyColorToTarget(hex, name) {
    const target = state.paintTarget;
    if (target === 'body') {
      state.bodyColor = hex;
      state.tankColor = hex;
    } else if (target === 'tank') {
      state.tankColor = hex;
    } else if (target === 'frame') {
      state.frameColor = hex;
    } else if (target === 'wheels') {
      state.wheelsColor = hex;
    } else if (target === 'seat') {
      state.seatColor = hex;
    } else if (target === 'calipers') {
      state.calipersColor = hex;
    }

    const badge = document.getElementById('color-name-badge');
    if (badge) badge.textContent = name || hex;

    updateBodyMaterials();
    audio.playClick();
    showToast(`🎨 Color Applied: ${name || hex} to ${target.toUpperCase()}`);
  }

  function updateBodyMaterials() {
    if (materials.body) {
      materials.body.color.set(state.bodyColor);
      applyFinish(materials.body, state.finishType);
    }
    if (materials.tank) {
      materials.tank.color.set(state.tankColor);
      applyFinish(materials.tank, state.finishType);
    }
    if (materials.frame) {
      materials.frame.color.set(state.frameColor);
    }
    if (materials.seat) {
      materials.seat.color.set(state.seatColor);
    }
    if (materials.caliper) {
      materials.caliper.color.set(state.calipersColor);
    }
  }

  function applyFinish(mat, finish) {
    if (finish === 'gloss') {
      mat.roughness = 0.12; mat.metalness = 0.88; mat.clearcoat = 0.95;
    } else if (finish === 'matte') {
      mat.roughness = 0.82; mat.metalness = 0.15; mat.clearcoat = 0.0;
    } else if (finish === 'metallic') {
      mat.roughness = 0.28; mat.metalness = 0.95; mat.clearcoat = 0.85;
    } else if (finish === 'satin') {
      mat.roughness = 0.45; mat.metalness = 0.45; mat.clearcoat = 0.3;
    } else if (finish === 'chrome') {
      mat.roughness = 0.02; mat.metalness = 0.99; mat.clearcoat = 1.0;
    } else if (finish === 'carbon') {
      mat.roughness = 0.35; mat.metalness = 0.65; mat.map = TextureFactory.createCarbonFiber();
    } else if (finish === 'brushed') {
      mat.roughness = 0.38; mat.metalness = 0.92; mat.clearcoat = 0.1;
    }
    mat.needsUpdate = true;
  }

  // --- 35 PARTS LIST UI POPULATOR ---
  function populate35PartsListUI() {
    const container = document.getElementById('parts-list-container');
    if (!container) return;
    container.innerHTML = '';

    let idx = 1;
    for (const key in state.parts) {
      const part = state.parts[key];
      const card = document.createElement('div');
      card.className = `part-card ${part.visible ? 'active' : ''}`;
      card.setAttribute('data-part-key', key);

      const num = String(idx).padStart(2, '0');
      const title = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());

      card.innerHTML = `
        <div class="part-info">
          <div class="part-icon-box">${num}</div>
          <span class="part-name" title="${title}">${title}</span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" class="part-item-toggle" data-part="${key}" ${part.visible ? 'checked' : ''}>
          <span class="slider-round"></span>
        </label>
      `;

      card.querySelector('.part-item-toggle').addEventListener('change', (e) => {
        part.visible = e.target.checked;
        if (partGroups[key]) partGroups[key].group.visible = part.visible;
        card.classList.toggle('active', part.visible);
        audio.playClick();
        updateActivePartsBadge();
      });

      container.appendChild(card);
      idx++;
    }

    updateActivePartsBadge();
  }

  function updateActivePartsBadge() {
    let count = 0;
    let total = 0;
    for (const k in state.parts) {
      total++;
      if (state.parts[k].visible) count++;
    }
    setEl('parts-active-count', `${count}/${total} Active`);
  }

  // --- SAVE, LOAD, RESET & JSON EXPORT (Section 16) ---
  function saveCurrentConfig() {
    try {
      localStorage.setItem('apex_motorcycle_v6_config', JSON.stringify(state));
      showToast('💾 Configuration Saved to Local Storage!');
      audio.playSnap();
    } catch (e) {
      showToast('⚠️ Storage error');
    }
  }

  function loadSavedConfig() {
    try {
      const data = localStorage.getItem('apex_motorcycle_v6_config');
      if (!data) {
        showToast('ℹ️ No saved configuration found');
        return;
      }
      const loaded = JSON.parse(data);
      Object.assign(state, loaded);
      setMotorcycleModel(state.currentModel);
      showToast('📂 Saved Configuration Loaded!');
      audio.playSnap();
    } catch (e) {
      showToast('⚠️ Failed to load configuration');
    }
  }

  function resetToDefaults() {
    setMotorcycleModel('superbike');
    showToast('🔄 Studio Reset to Superbike Factory Default');
    audio.playClick();
  }

  function exportConfigAsJSON() {
    const exportData = {
      atelier: 'APEX 3D MOTORCYCLE ATELIER v6.0',
      timestamp: new Date().toISOString(),
      modelArchetype: state.currentModel,
      paint: {
        bodyColor: state.bodyColor,
        tankColor: state.tankColor,
        frameColor: state.frameColor,
        wheelsColor: state.wheelsColor,
        finishType: state.finishType,
        decalStyle: state.decalStyle
      },
      ridingSimulator: {
        rideMode: state.rideMode,
        absMode: state.absMode,
        tcsLevel: state.tcsLevel,
        quickshifter: state.quickshifterActive
      },
      partsConfig: state.parts
    };

    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Apex_Motorcycle_${state.currentModel}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📥 JSON Configuration Exported!');
  }

  function showSpecsModal() {
    const modal = document.getElementById('specs-modal');
    if (!modal) return;
    updatePerformanceSpecs();

    const table = document.getElementById('modal-parts-table');
    if (table) {
      table.innerHTML = '';
      for (const k in state.parts) {
        const p = state.parts[k];
        const row = document.createElement('div');
        row.className = 'breakdown-item';
        const pName = k.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
        const pStyle = p.style || p.shape || p.profile || (p.visible ? 'Installed' : 'Hidden');
        row.innerHTML = `<span class="p-name">${pName}</span><span class="p-style">${pStyle}</span>`;
        table.appendChild(row);
      }
    }

    setEl('modal-model-subtitle', `${state.currentModel.toUpperCase()} &bull; 35 Parts Configured`);
    modal.style.display = 'flex';
  }

  function hideSpecsModal() {
    const modal = document.getElementById('specs-modal');
    if (modal) modal.style.display = 'none';
  }

  // --- STUDIO AMBIENCE & CAMERAS ---
  function setEnvironmentTheme(theme) {
    state.environmentTheme = theme;
    document.querySelectorAll('[data-env]').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-env') === theme);
    });

    if (theme === 'cleanroom') {
      scene.background.set(0x1a1d24);
      scene.fog.color.set(0x1a1d24);
      if (spotLightKey) spotLightKey.color.set(0xffffff);
      if (spotLightRim) spotLightRim.color.set(0xffffff);
      if (platformMesh) platformMesh.material.color.set(0x282e3b);
      if (turntableRing) turntableRing.material.color.set(0xffffff);
    } else if (theme === 'sunset') {
      scene.background.set(0x150d12);
      scene.fog.color.set(0x150d12);
      if (spotLightKey) spotLightKey.color.set(0xffd5a0);
      if (spotLightRim) spotLightRim.color.set(0xff4422);
      if (platformMesh) platformMesh.material.color.set(0x1c1218);
      if (turntableRing) turntableRing.material.color.set(0xff6600);
    } else if (theme === 'midnight') {
      scene.background.set(0x020305);
      scene.fog.color.set(0x020305);
      if (spotLightKey) spotLightKey.color.set(0x88bbff);
      if (spotLightRim) spotLightRim.color.set(0xffffff);
      if (platformMesh) platformMesh.material.color.set(0x07090e);
      if (turntableRing) turntableRing.material.color.set(0x3366ff);
    } else {
      scene.background.set(0x07090d);
      scene.fog.color.set(0x07090d);
      if (spotLightKey) spotLightKey.color.set(0xffffff);
      if (spotLightRim) spotLightRim.color.set(0x00f0ff);
      if (platformMesh) platformMesh.material.color.set(0x101319);
      if (turntableRing) turntableRing.material.color.set(0x00f0ff);
    }
  }

  function setCameraAngle(angle) {
    state.cameraAngle = angle;
    document.querySelectorAll('.cam-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-cam') === angle);
    });

    // Calculated for Motorcycle Center at (0, 0.58, 0)
    const targets = {
      threequarter: { pos: new THREE.Vector3(3.6, 1.55, 3.6), look: new THREE.Vector3(0, 0.58, 0) },
      front: { pos: new THREE.Vector3(0, 0.72, 3.8), look: new THREE.Vector3(0, 0.58, 0) },
      rear: { pos: new THREE.Vector3(0, 0.76, -3.8), look: new THREE.Vector3(0, 0.58, 0) },
      left: { pos: new THREE.Vector3(-4.2, 0.65, 0), look: new THREE.Vector3(0, 0.58, 0) },
      right: { pos: new THREE.Vector3(4.2, 0.65, 0), look: new THREE.Vector3(0, 0.58, 0) },
      top: { pos: new THREE.Vector3(0.01, 5.5, 0.01), look: new THREE.Vector3(0, 0.58, 0) },
      cockpit: { pos: new THREE.Vector3(0, 1.15, -0.15), look: new THREE.Vector3(0, 0.85, 1.6) },
      engine: { pos: new THREE.Vector3(1.4, 0.50, 0.1), look: new THREE.Vector3(0, 0.40, 0.05) }
    };

    const target = targets[angle] || targets.threequarter;
    if (window.gsap) {
      gsap.to(camera.position, { x: target.pos.x, y: target.pos.y, z: target.pos.z, duration: 1.1, ease: 'power2.inOut' });
      gsap.to(controls.target, { x: target.look.x, y: target.look.y, z: target.look.z, duration: 1.1, ease: 'power2.inOut' });
    } else {
      camera.position.copy(target.pos);
      controls.target.copy(target.look);
    }
    audio.playClick();
  }

  // --- UI EVENT LISTENERS SETUP ---
  function setupUI() {
    // 1. Model Category Switcher Ribbon
    document.querySelectorAll('.model-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        setMotorcycleModel(btn.getAttribute('data-model'));
      });
    });

    // 2. Exploded View Slider
    const explodeSlider = document.getElementById('explode-slider');
    const explodeVal = document.getElementById('explode-val');
    if (explodeSlider) {
      explodeSlider.addEventListener('input', e => {
        stopAutoAssemble();
        state.explodedFactor = parseFloat(e.target.value) / 100;
        if (explodeVal) explodeVal.textContent = `${Math.round(state.explodedFactor * 100)}%`;
        updateExplodedTransformations();
      });
    }

    // 3. Auto-Assemble Button
    const autoBuildBtn = document.getElementById('btn-auto-build');
    if (autoBuildBtn) {
      autoBuildBtn.addEventListener('click', () => {
        if (state.isAssembling) stopAutoAssemble();
        else startAutoAssemble();
      });
    }

    // 4. Save / Load / Reset / Export Config
    const saveBtn = document.getElementById('save-config-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveCurrentConfig);

    const loadBtn = document.getElementById('load-config-btn');
    if (loadBtn) loadBtn.addEventListener('click', loadSavedConfig);

    const exportBtn = document.getElementById('export-json-btn');
    if (exportBtn) exportBtn.addEventListener('click', exportConfigAsJSON);

    const resetBtn = document.getElementById('reset-config-btn');
    if (resetBtn) resetBtn.addEventListener('click', resetToDefaults);

    // 5. Specs Sheet Modal
    const specsModalBtn = document.getElementById('specs-modal-btn');
    if (specsModalBtn) specsModalBtn.addEventListener('click', showSpecsModal);

    const modalCloseBtn = document.getElementById('modal-close-btn');
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', hideSpecsModal);

    const modalDoneBtn = document.getElementById('modal-done-btn');
    if (modalDoneBtn) modalDoneBtn.addEventListener('click', hideSpecsModal);

    const modalExportBtn = document.getElementById('modal-export-btn');
    if (modalExportBtn) modalExportBtn.addEventListener('click', exportConfigAsJSON);

    // 6. Right Panel Studio Tabs
    document.querySelectorAll('.panel-tabs-bar .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.panel-tabs-bar .tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.side-panel-right .tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        const target = document.getElementById(btn.getAttribute('data-tab'));
        if (target) target.classList.add('active');
        audio.playClick();
      });
    });

    // 7. Paint Target Selector & Finishes
    document.querySelectorAll('[data-paint-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-paint-target]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.paintTarget = btn.getAttribute('data-paint-target');
        audio.playClick();
      });
    });

    document.querySelectorAll('[data-finish]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-finish]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.finishType = btn.getAttribute('data-finish');
        updateBodyMaterials();
        audio.playClick();
      });
    });

    populateColorPaletteUI();

    const customColor = document.getElementById('custom-color-picker');
    if (customColor) {
      customColor.addEventListener('input', e => {
        applyColorToTarget(e.target.value, e.target.value);
      });
    }

    // 8. 15 Fuel Tank Shapes
    document.querySelectorAll('[data-tank-shape]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-tank-shape]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.parts.fuelTank.shape = btn.getAttribute('data-tank-shape');
        buildMotorcycleAssembly();
        showToast(`⛽ Tank Shape: ${btn.textContent}`);
        audio.playClick();
      });
    });

    // 9. Seats & Ergonomics
    document.querySelectorAll('[data-seat-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-seat-style]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.parts.riderSeat.style = btn.getAttribute('data-seat-style');
        buildMotorcycleAssembly();
        showToast(`💺 Seat: ${btn.textContent}`);
        audio.playClick();
      });
    });

    document.querySelectorAll('[data-seat-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-seat-color]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.seatColor = btn.getAttribute('data-seat-color');
        updateBodyMaterials();
        audio.playClick();
      });
    });

    document.querySelectorAll('[data-bar-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-bar-style]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.parts.handlebar.style = btn.getAttribute('data-bar-style');
        buildMotorcycleAssembly();
        showToast(`Handlebar: ${btn.textContent}`);
        audio.playClick();
      });
    });

    // 10. Exhausts & Silencers (10 Designs)
    document.querySelectorAll('[data-exhaust-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-exhaust-style]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.parts.silencer.style = btn.getAttribute('data-exhaust-style');
        buildMotorcycleAssembly();
        showToast(`💨 Exhaust: ${btn.textContent}`);
        audio.playClick();
      });
    });

    document.querySelectorAll('[data-sound-profile]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-sound-profile]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        audio.setSoundProfile(btn.getAttribute('data-sound-profile'));
        showToast(`🔊 Sound: ${btn.textContent}`);
        audio.playClick();
      });
    });

    // 11. Wheels & Tyres (5 Wheel Styles, 10 Tyre Profiles)
    document.querySelectorAll('[data-wheel-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-wheel-style]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.parts.frontWheel.style = btn.getAttribute('data-wheel-style');
        state.parts.rearWheel.style = btn.getAttribute('data-wheel-style');
        buildMotorcycleAssembly();
        showToast(`🛞 Wheels: ${btn.textContent}`);
        audio.playClick();
      });
    });

    document.querySelectorAll('[data-tyre-profile]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-tyre-profile]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.parts.frontTyre.profile = btn.getAttribute('data-tyre-profile');
        state.parts.rearTyre.profile = btn.getAttribute('data-tyre-profile');
        buildMotorcycleAssembly();
        showToast(`Tyre Tread: ${btn.textContent}`);
        audio.playClick();
      });
    });

    // 12. Riding Modes & Electronics
    document.querySelectorAll('[data-ride-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-ride-mode]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.rideMode = btn.getAttribute('data-ride-mode');
        setEl('hud-mode-text', state.rideMode.toUpperCase());
        updatePerformanceSpecs();
        showToast(`⚡ Power Mode: ${state.rideMode.toUpperCase()}`);
        audio.playClick();
      });
    });

    document.querySelectorAll('[data-abs]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-abs]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.absMode = btn.getAttribute('data-abs');
        const flag = document.getElementById('flag-abs');
        if (flag) flag.classList.toggle('active', state.absMode !== 'off');
        showToast(`ABS: ${state.absMode.toUpperCase()}`);
        audio.playClick();
      });
    });

    const tcsSlider = document.getElementById('tcs-slider');
    const tcsVal = document.getElementById('tcs-val');
    if (tcsSlider) {
      tcsSlider.addEventListener('input', e => {
        state.tcsLevel = parseInt(e.target.value);
        if (tcsVal) tcsVal.textContent = state.tcsLevel === 0 ? 'OFF' : `L${state.tcsLevel}`;
        const flag = document.getElementById('flag-tcs');
        if (flag) flag.classList.toggle('active', state.tcsLevel > 0);
      });
    }

    // 13. Throttle, Shifter & Cockpit Controls
    const startBtn = document.getElementById('engine-start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        state.isEngineRunning = !state.isEngineRunning;
        if (state.isEngineRunning) {
          audio.startEngine();
          startBtn.classList.add('running');
          setEl('engine-start-text', 'Kill Engine');
          showToast('⚡ Engine Started (1,200 RPM Idle)');
        } else {
          audio.stopEngine();
          startBtn.classList.remove('running');
          setEl('engine-start-text', 'Start Engine (Idle)');
          showToast('🛑 Engine Stopped');
        }
      });
    }

    const throttleSlider = document.getElementById('throttle-slider');
    const throttleVal = document.getElementById('throttle-val');
    if (throttleSlider) {
      throttleSlider.addEventListener('input', e => {
        if (!state.isEngineRunning && startBtn) startBtn.click();
        const t = parseFloat(e.target.value) / 100;
        audio.setThrottle(t);
        if (throttleVal) throttleVal.textContent = `${Math.round(t * 100)}%`;
      });
      throttleSlider.addEventListener('change', () => {
        throttleSlider.value = 0;
        audio.setThrottle(0.0);
        if (throttleVal) throttleVal.textContent = '0%';
      });
    }

    const holdRevBtn = document.getElementById('hold-rev-btn');
    function startRev() {
      if (!state.isEngineRunning && startBtn) startBtn.click();
      audio.setThrottle(0.9);
      if (throttleSlider) throttleSlider.value = 90;
      if (throttleVal) throttleVal.textContent = '90%';
      if (holdRevBtn) holdRevBtn.classList.add('active');
    }
    function stopRev() {
      audio.setThrottle(0.0);
      if (throttleSlider) throttleSlider.value = 0;
      if (throttleVal) throttleVal.textContent = '0%';
      if (holdRevBtn) holdRevBtn.classList.remove('active');
    }

    if (holdRevBtn) {
      holdRevBtn.addEventListener('mousedown', startRev);
      window.addEventListener('mouseup', stopRev);
      holdRevBtn.addEventListener('touchstart', (e) => { e.preventDefault(); startRev(); }, { passive: false });
      window.addEventListener('touchend', stopRev);
    }

    // Brake Button (Braking simulation)
    const brakeBtn = document.getElementById('brake-btn');
    function startBrake() {
      audio.setBraking(true);
      if (brakeBtn) brakeBtn.classList.add('active');
      if (materials.tailLed) materials.tailLed.emissiveIntensity = 5.0;
    }
    function stopBrake() {
      audio.setBraking(false);
      if (brakeBtn) brakeBtn.classList.remove('active');
      if (materials.tailLed) materials.tailLed.emissiveIntensity = 2.2;
    }
    if (brakeBtn) {
      brakeBtn.addEventListener('mousedown', startBrake);
      window.addEventListener('mouseup', stopBrake);
      brakeBtn.addEventListener('touchstart', (e) => { e.preventDefault(); startBrake(); }, { passive: false });
      window.addEventListener('touchend', stopBrake);
    }

    // Gear Shifter Buttons
    const shiftUp = document.getElementById('shift-up-btn');
    if (shiftUp) shiftUp.addEventListener('click', () => audio.shiftGear(Math.min(6, audio.currentGear + 1)));

    const shiftDown = document.getElementById('shift-down-btn');
    if (shiftDown) shiftDown.addEventListener('click', () => audio.shiftGear(Math.max(1, audio.currentGear - 1)));

    // Horn Profile Select & Button (Section 7)
    const hornSelect = document.getElementById('horn-profile-select');
    if (hornSelect) {
      hornSelect.addEventListener('change', e => {
        audio.hornProfile = e.target.value;
      });
    }

    const hornBtn = document.getElementById('horn-btn');
    if (hornBtn) {
      hornBtn.addEventListener('click', () => audio.playHorn());
    }

    // Keyboard controls
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') startRev();
      else if (e.code === 'KeyS' || e.code === 'ArrowDown') audio.setThrottle(0.0);
      else if (e.code === 'KeyB') startBrake();
      else if (e.code === 'KeyE' || e.code === 'BracketRight') audio.shiftGear(Math.min(6, audio.currentGear + 1));
      else if (e.code === 'KeyQ' || e.code === 'BracketLeft') audio.shiftGear(Math.max(1, audio.currentGear - 1));
      else if (e.code === 'KeyH') audio.playHorn();
    });

    window.addEventListener('keyup', e => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') stopRev();
      else if (e.code === 'KeyB') stopBrake();
    });

    // 14. 360 Showcase Turntable
    const autoSpinBtn = document.getElementById('auto-spin-btn');
    if (autoSpinBtn) {
      autoSpinBtn.addEventListener('click', () => {
        state.autoRotate360 = !state.autoRotate360;
        autoSpinBtn.classList.toggle('active', state.autoRotate360);
      });
    }

    const spinSpeed = document.getElementById('spin-speed-slider');
    if (spinSpeed) spinSpeed.addEventListener('input', e => { state.rotationSpeed = parseFloat(e.target.value); });

    document.querySelectorAll('.cam-btn').forEach(btn => {
      btn.addEventListener('click', () => setCameraAngle(btn.getAttribute('data-cam')));
    });

    document.querySelectorAll('[data-env]').forEach(btn => {
      btn.addEventListener('click', () => setEnvironmentTheme(btn.getAttribute('data-env')));
    });

    // Part search filter
    const partSearch = document.getElementById('part-search-input');
    if (partSearch) {
      partSearch.addEventListener('input', e => {
        const query = e.target.value.toLowerCase().trim();
        document.querySelectorAll('.part-card').forEach(card => {
          const name = card.querySelector('.part-name').textContent.toLowerCase();
          card.style.display = name.includes(query) ? 'flex' : 'none';
        });
      });
    }

    // Top action controls
    const snapBtn = document.getElementById('snapshot-btn');
    if (snapBtn) snapBtn.addEventListener('click', takeSnapshot);

    const muteBtn = document.getElementById('mute-btn');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        const isMuted = audio.toggleMute();
        muteBtn.classList.toggle('active', isMuted);
        showToast(isMuted ? '🔇 Audio Muted' : '🔊 Audio Active');
      });
    }

    const fsBtn = document.getElementById('fullscreen-btn');
    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
      });
    }

    const xrayBtn = document.getElementById('xray-mode-btn');
    if (xrayBtn) {
      xrayBtn.addEventListener('click', () => {
        state.isXRayMode = !state.isXRayMode;
        xrayBtn.classList.toggle('active', state.isXRayMode);
        for (const k in materials) {
          if (materials[k].wireframe !== undefined) materials[k].wireframe = state.isXRayMode;
        }
        showToast(state.isXRayMode ? '🔬 X-Ray Wireframe Mode Enabled' : '🏍️ Solid Surface Mode Enabled');
      });
    }

    setupStepperUI();
  }

  function setupStepperUI() {
    const container = document.getElementById('assembly-stepper');
    if (!container) return;
    container.innerHTML = '';
    ASSEMBLY_STEPS.forEach((item, idx) => {
      const node = document.createElement('div');
      node.className = `step-node ${idx < state.assemblyStep ? 'completed' : ''} ${idx === state.assemblyStep - 1 ? 'current' : ''}`;
      node.textContent = idx + 1;
      node.title = `${idx + 1}. ${item.name}`;
      node.addEventListener('click', () => assembleUpToStep(idx + 1));
      container.appendChild(node);
      if (idx < ASSEMBLY_STEPS.length - 1) {
        const conn = document.createElement('div');
        conn.className = `step-connector ${idx < state.assemblyStep - 1 ? 'completed' : ''}`;
        container.appendChild(conn);
      }
    });
  }

  function updateStepperUI() {
    setupStepperUI();
  }

  function updateAutoBuildButtonUI(building) {
    const btn = document.getElementById('btn-auto-build');
    if (!btn) return;
    btn.innerHTML = building
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg><span>Pause Self-Building</span>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg><span>Make By Itself (Auto-Assemble)</span>`;
  }

  function showToast(msg) {
    const toast = document.getElementById('toast-msg');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { toast.classList.remove('show'); }, 2600);
  }

  function takeSnapshot() {
    audio.playClick();
    renderer.render(scene, camera);
    const dataURL = renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `Apex_Motorcycle_${state.currentModel}_${Date.now()}.png`;
    link.href = dataURL;
    link.click();
    showToast('📸 Studio Snapshot PNG Saved!');
  }

  // --- LIVE COCKPIT HUD & 3D SCREEN RENDERING ---
  function updateTelemetryHUD() {
    setEl('hud-rpm-num', Math.round(audio.currentRPM));
    setEl('hud-speed-num', Math.round(audio.speed));
    setEl('hud-gear-num', audio.currentGear === 0 ? 'N' : `${audio.currentGear}`);

    const bar = document.getElementById('hud-rpm-bar');
    if (bar) {
      const p = Math.min(100, (audio.currentRPM / audio.maxRPM) * 100);
      bar.style.width = `${p}%`;
    }

    // Render 3D TFT Dashboard Canvas
    const hb = partGroups.handlebar;
    if (hb && hb.group && hb.group.children[0] && hb.group.children[0].userData.dashCanvas) {
      const cvs = hb.group.children[0].userData.dashCanvas;
      const tex = hb.group.children[0].userData.dashTex;
      const ctx = cvs.getContext('2d');

      ctx.fillStyle = '#05070a';
      ctx.fillRect(0, 0, 512, 320);

      const barLen = Math.min(430, (audio.currentRPM / audio.maxRPM) * 430);
      ctx.fillStyle = audio.currentRPM > 12000 ? '#ff1e27' : (audio.currentRPM > 9000 ? '#ffaa00' : '#00f0ff');
      ctx.fillRect(40, 40, barLen, 24);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 110px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(audio.speed)}`, 256, 185);

      ctx.font = 'bold 32px monospace';
      ctx.fillStyle = '#00ff88';
      ctx.fillText(audio.currentGear === 0 ? 'GEAR N' : `GEAR ${audio.currentGear}`, 130, 260);

      ctx.fillStyle = '#ff8800';
      ctx.fillText(state.rideMode.toUpperCase(), 380, 260);

      tex.needsUpdate = true;
    }
  }

  // --- ANIMATION LOOP (PHYSICALLY ACCURATE ROLLING WHEEL ROTATION) ---
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    audio.update(delta);

    // ROLLING WHEEL PHYSICS:
    // Radius R = 0.32m
    // v = omega * R -> omega = v / R
    // When speed > 0.05 km/h, wheels roll forward around local X-axis (in line with wheel axle)
    if (frontWheelRotatingGroup && rearWheelRotatingGroup && audio.speed > 0.05) {
      const speedMs = (audio.speed * 1000) / 3600;
      const wheelOmega = speedMs / 0.32; // rad/s
      const rotAngle = wheelOmega * delta;

      // Positive rotation around local X rolls the tyre forward along +Z direction
      frontWheelRotatingGroup.rotation.x += rotAngle;
      rearWheelRotatingGroup.rotation.x += rotAngle;
    }

    // Engine High-RPM Vibration Jitter
    if (engineVibrationGroup && audio.isStarted) {
      const jitter = (audio.currentRPM / audio.maxRPM) * 0.0035;
      engineVibrationGroup.position.x = (Math.random() - 0.5) * jitter;
      engineVibrationGroup.position.y = 0.36 + (Math.random() - 0.5) * jitter;
    }

    // 360 Turntable Showroom Spin
    if (state.autoRotate360 && motorcycleRoot) {
      motorcycleRoot.rotation.y += delta * 0.4 * state.rotationSpeed;
      if (turntableRing) turntableRing.rotation.z += delta * 0.4 * state.rotationSpeed;
    }

    if (turntableRing) {
      turntableRing.material.opacity = 0.7 + Math.sin(clock.getElapsedTime() * 2) * 0.25;
    }

    controls.update();
    updateTelemetryHUD();
    renderer.render(scene, camera);
  }

  // Exhaust flash callback
  window.triggerExhaustFlash = function () {
    if (exhaustFlameMesh && exhaustFlameLight) {
      exhaustFlameMesh.material.opacity = 0.95;
      exhaustFlameLight.intensity = 4.0;
      setTimeout(() => {
        if (exhaustFlameMesh) exhaustFlameMesh.material.opacity = 0.0;
        if (exhaustFlameLight) exhaustFlameLight.intensity = 0.0;
      }, 75);
    }
  };

  function onWindowResize() {
    const container = document.getElementById('canvas-container');
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  // --- BACKEND REST API & GARAGE UI INTEGRATION ---
  function setupBackendUI() {
    if (!window.ApexAPI) return;

    const userAuthSlot = document.getElementById('user-auth-slot');
    const loginNavBtn = document.getElementById('login-nav-btn');
    const saveBuildNavBtn = document.getElementById('save-build-nav-btn');
    const garageNavBtn = document.getElementById('garage-nav-btn');
    const garageCountBadge = document.getElementById('garage-count-badge');

    // Modals
    const authModal = document.getElementById('auth-modal');
    const authCloseBtn = document.getElementById('auth-close-btn');
    const authForm = document.getElementById('auth-form');
    const tabLoginBtn = document.getElementById('tab-login-btn');
    const tabRegisterBtn = document.getElementById('tab-register-btn');
    const groupName = document.getElementById('group-name');
    const authSubmitBtn = document.getElementById('auth-submit-btn');
    const authErrorBanner = document.getElementById('auth-error-banner');
    const authInputName = document.getElementById('auth-input-name');
    const authInputEmail = document.getElementById('auth-input-email');
    const authInputPassword = document.getElementById('auth-input-password');

    const saveBuildModal = document.getElementById('save-build-modal');
    const saveBuildCloseBtn = document.getElementById('save-build-close-btn');
    const saveBuildCancelBtn = document.getElementById('save-build-cancel-btn');
    const saveBuildConfirmBtn = document.getElementById('save-build-confirm-btn');
    const buildNameInput = document.getElementById('build-name-input');
    const buildNotesInput = document.getElementById('build-notes-input');
    const buildPreviewSummary = document.getElementById('build-preview-summary');

    const garageModal = document.getElementById('garage-modal');
    const garageCloseBtn = document.getElementById('garage-close-btn');
    const garageDoneBtn = document.getElementById('garage-done-btn');
    const garageRefreshBtn = document.getElementById('garage-refresh-btn');
    const garageGrid = document.getElementById('garage-grid');
    const filterAllBtn = document.getElementById('filter-all-btn');
    const filterFavBtn = document.getElementById('filter-fav-btn');
    const countAllBuilds = document.getElementById('count-all-builds');
    const countFavBuilds = document.getElementById('count-fav-builds');

    let currentGarageFilter = 'all';
    let cachedBuilds = [];
    let isRegisterMode = false;

    // Render Auth Slot Status in Navbar
    function updateAuthNavbar() {
      const user = ApexAPI.getUser();
      if (!userAuthSlot) return;

      if (user) {
        userAuthSlot.innerHTML = `
          <div class="user-pill-btn" id="user-profile-badge" title="${user.email} (${user.role})">
            <span class="user-avatar">${user.name.charAt(0).toUpperCase()}</span>
            <span>${user.name.split(' ')[0]}</span>
            <span class="logout-icon-btn" id="logout-action-btn" title="Sign Out">✕</span>
          </div>
        `;
        const logoutBtn = document.getElementById('logout-action-btn');
        if (logoutBtn) {
          logoutBtn.onclick = (e) => {
            e.stopPropagation();
            ApexAPI.logout();
            window.showApexToast('Signed out of APEX Atelier.', 'info');
          };
        }
        updateGarageCount();
      } else {
        userAuthSlot.innerHTML = `
          <button class="auth-btn" id="login-nav-btn">
            <span class="btn-icon">👤</span> <span>Sign In</span>
          </button>
        `;
        const lBtn = document.getElementById('login-nav-btn');
        if (lBtn) lBtn.onclick = () => openAuthModal(false);
        if (garageCountBadge) garageCountBadge.textContent = '0';
      }
    }

    async function updateGarageCount() {
      if (!ApexAPI.isAuthenticated() || !garageCountBadge) return;
      try {
        const res = await ApexAPI.getCustomizations();
        if (res && res.data) {
          garageCountBadge.textContent = res.data.length;
        }
      } catch (e) {
        // Silent
      }
    }

    window.addEventListener('apex:auth-change', () => {
      updateAuthNavbar();
    });

    // Check existing profile on startup
    ApexAPI.getProfile().then(updateAuthNavbar);

    // Auth Modal Controls
    function openAuthModal(registerMode = false) {
      isRegisterMode = registerMode;
      authErrorBanner.style.display = 'none';
      authErrorBanner.textContent = '';
      if (isRegisterMode) {
        tabRegisterBtn.classList.add('active');
        tabLoginBtn.classList.remove('active');
        groupName.style.display = 'block';
        authSubmitBtn.textContent = 'Create Atelier Account';
        document.getElementById('auth-modal-title').textContent = 'CREATE ATELIER ACCOUNT';
      } else {
        tabLoginBtn.classList.add('active');
        tabRegisterBtn.classList.remove('active');
        groupName.style.display = 'none';
        authSubmitBtn.textContent = 'Sign In to Atelier';
        document.getElementById('auth-modal-title').textContent = 'APEX ATELIER MEMBER ACCESS';
      }
      authModal.style.display = 'flex';
    }

    if (loginNavBtn) loginNavBtn.onclick = () => openAuthModal(false);
    if (authCloseBtn) authCloseBtn.onclick = () => { authModal.style.display = 'none'; };

    if (tabLoginBtn) tabLoginBtn.onclick = () => openAuthModal(false);
    if (tabRegisterBtn) tabRegisterBtn.onclick = () => openAuthModal(true);

    if (authForm) {
      authForm.onsubmit = async (e) => {
        e.preventDefault();
        authErrorBanner.style.display = 'none';
        const email = authInputEmail.value.trim();
        const password = authInputPassword.value;
        const name = authInputName.value.trim();

        try {
          if (isRegisterMode) {
            await ApexAPI.register(name, email, password);
            window.showApexToast(`Welcome to APEX Atelier, ${name}!`, 'success');
          } else {
            await ApexAPI.login(email, password);
            window.showApexToast('Signed in successfully!', 'success');
          }
          authModal.style.display = 'none';
        } catch (err) {
          authErrorBanner.textContent = err.message;
          authErrorBanner.style.display = 'block';
        }
      };
    }

    // Save Build Modal
    if (saveBuildNavBtn) {
      saveBuildNavBtn.onclick = () => {
        if (!ApexAPI.isAuthenticated()) {
          window.showApexToast('Please sign in or register to save your custom build.', 'info');
          openAuthModal(false);
          return;
        }

        // Populate preview summary
        const modelNames = {
          classic: 'Classic 650 (Retro)',
          racing: 'Corse GP-1 (Track)',
          adventure: 'Terra Dakar 1200 (Touring)',
          superbike: 'V4R Superleggera (Hyperbike)'
        };

        if (buildPreviewSummary) {
          buildPreviewSummary.innerHTML = `
            <div style="background:rgba(255,255,255,0.04);padding:10px;border-radius:4px;font-size:11px;font-family:var(--font-mono);display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <div>Model: <b style="color:var(--accent-cyan);">${modelNames[state.currentModel] || state.currentModel}</b></div>
              <div>Finish: <b style="color:#fff;">${state.finishType.toUpperCase()}</b></div>
              <div>Paint: <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${state.bodyColor};vertical-align:middle;"></span> <b>${state.bodyColor}</b></div>
              <div>Tank: <b>${state.parts.fuelTank ? state.parts.fuelTank.shape : 'Standard'}</b></div>
              <div>Exhaust: <b>${state.parts.silencer ? state.parts.silencer.style : 'Racing'}</b></div>
              <div>Wheels: <b>${state.parts.frontWheel ? state.parts.frontWheel.style : 'Forged Y'}</b></div>
            </div>
          `;
        }

        if (buildNameInput) {
          buildNameInput.value = `Apex ${state.currentModel.toUpperCase()} Custom #${Math.floor(Math.random() * 899 + 100)}`;
        }

        saveBuildModal.style.display = 'flex';
      };
    }

    if (saveBuildCloseBtn) saveBuildCloseBtn.onclick = () => { saveBuildModal.style.display = 'none'; };
    if (saveBuildCancelBtn) saveBuildCancelBtn.onclick = () => { saveBuildModal.style.display = 'none'; };

    if (saveBuildConfirmBtn) {
      saveBuildConfirmBtn.onclick = async () => {
        const buildName = buildNameInput.value.trim();
        if (!buildName) {
          window.showApexToast('Please enter a build name.', 'error');
          return;
        }

        const buildData = {
          name: buildName,
          model_slug: state.currentModel,
          color: state.bodyColor,
          finish: state.finishType,
          tank_shape: state.parts.fuelTank ? state.parts.fuelTank.shape : 'superbike',
          seat_style: state.parts.riderSeat ? state.parts.riderSeat.style : 'split_sport',
          front_mudguard: state.parts.frontMudguard ? state.parts.frontMudguard.style : 'sport',
          rear_mudguard: state.parts.rearMudguard ? state.parts.rearMudguard.style : 'hugger',
          tyre_profile: state.parts.frontTyre ? state.parts.frontTyre.profile : 'track',
          wheel_style: state.parts.frontWheel ? state.parts.frontWheel.style : 'forged_y',
          headlight_style: state.parts.headlights ? state.parts.headlights.style : 'twin_eye',
          exhaust_style: state.parts.silencer ? state.parts.silencer.style : 'akrapovic',
          parts: state.parts,
          specs: {
            mode: state.rideMode,
            abs: state.absMode,
            tcs: state.tcsLevel
          },
          notes: buildNotesInput.value.trim()
        };

        try {
          saveBuildConfirmBtn.disabled = true;
          saveBuildConfirmBtn.textContent = 'Saving...';
          const res = await ApexAPI.saveCustomization(buildData);
          saveBuildModal.style.display = 'none';
          window.showApexToast(res.message || 'Build saved to SQLite database!', 'success');
          updateGarageCount();
        } catch (err) {
          window.showApexToast(err.message, 'error');
        } finally {
          saveBuildConfirmBtn.disabled = false;
          saveBuildConfirmBtn.textContent = '💾 Confirm & Save Build';
        }
      };
    }

    // My Garage Modal Controls
    if (garageNavBtn) {
      garageNavBtn.onclick = () => {
        if (!ApexAPI.isAuthenticated()) {
          window.showApexToast('Sign in to view your saved garage builds.', 'info');
          openAuthModal(false);
          return;
        }
        openGarageModal();
      };
    }

    async function openGarageModal() {
      garageModal.style.display = 'flex';
      await loadGarageBuilds();
    }

    if (garageCloseBtn) garageCloseBtn.onclick = () => { garageModal.style.display = 'none'; };
    if (garageDoneBtn) garageDoneBtn.onclick = () => { garageModal.style.display = 'none'; };
    if (garageRefreshBtn) garageRefreshBtn.onclick = () => loadGarageBuilds();

    if (filterAllBtn) {
      filterAllBtn.onclick = () => {
        currentGarageFilter = 'all';
        filterAllBtn.classList.add('active');
        filterFavBtn.classList.remove('active');
        renderGarageCards();
      };
    }

    if (filterFavBtn) {
      filterFavBtn.onclick = () => {
        currentGarageFilter = 'favorites';
        filterFavBtn.classList.add('active');
        filterAllBtn.classList.remove('active');
        renderGarageCards();
      };
    }

    async function loadGarageBuilds() {
      if (!garageGrid) return;
      garageGrid.innerHTML = '<div class="garage-empty-notice">Loading saved motorcycles from cloud database...</div>';
      try {
        const res = await ApexAPI.getCustomizations();
        cachedBuilds = res.data || [];
        const favs = cachedBuilds.filter(b => b.is_favorite);

        if (countAllBuilds) countAllBuilds.textContent = cachedBuilds.length;
        if (countFavBuilds) countFavBuilds.textContent = favs.length;
        if (garageCountBadge) garageCountBadge.textContent = cachedBuilds.length;

        renderGarageCards();
      } catch (err) {
        garageGrid.innerHTML = `<div class="garage-empty-notice" style="color:var(--accent-red);">Failed to load garage: ${err.message}</div>`;
      }
    }

    function renderGarageCards() {
      if (!garageGrid) return;
      const list = currentGarageFilter === 'favorites'
        ? cachedBuilds.filter(b => b.is_favorite)
        : cachedBuilds;

      if (list.length === 0) {
        garageGrid.innerHTML = `
          <div class="garage-empty-notice">
            ${currentGarageFilter === 'favorites' ? 'No favorited builds yet. Click the heart on any build to favorite it!' : 'No saved motorcycles yet. Customise your bike in 3D and click "Save Build"!'}
          </div>
        `;
        return;
      }

      garageGrid.innerHTML = list.map(b => {
        const dateStr = new Date(b.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        return `
          <div class="garage-bike-card" data-id="${b.id}">
            <div class="garage-bike-header">
              <div class="garage-bike-title">
                <h4>${escapeHtml(b.name)}</h4>
                <span>${escapeHtml(b.model_name || b.model_slug)}</span>
              </div>
              <button class="fav-heart-btn ${b.is_favorite ? 'favorited' : ''}" data-id="${b.id}" title="${b.is_favorite ? 'Remove Favorite' : 'Mark as Favorite'}">
                ${b.is_favorite ? '❤️' : '🤍'}
              </button>
            </div>

            <div class="garage-bike-swatches">
              <span class="swatch-circle" style="background:${b.color};"></span>
              <span>${b.finish.toUpperCase()} &bull; ${escapeHtml(b.tank_shape)} tank</span>
            </div>

            <div class="garage-bike-specs-mini">
              <div><span>Wheels:</span> <b>${escapeHtml(b.wheel_style)}</b></div>
              <div><span>Tyres:</span> <b>${escapeHtml(b.tyre_profile)}</b></div>
              <div><span>Exhaust:</span> <b>${escapeHtml(b.exhaust_style)}</b></div>
              <div><span>Saved:</span> <b>${dateStr}</b></div>
            </div>

            <div class="garage-bike-actions">
              <button class="load-build-btn" data-id="${b.id}">🏎️ Load in 3D</button>
              <button class="garage-icon-action duplicate" data-id="${b.id}" title="Duplicate Build">📑 Clone</button>
              <button class="garage-icon-action delete" data-id="${b.id}" title="Delete Build">🗑️ Del</button>
            </div>
          </div>
        `;
      }).join('');

      // Wire Card Action Buttons
      garageGrid.querySelectorAll('.load-build-btn').forEach(btn => {
        btn.onclick = () => {
          const id = Number(btn.getAttribute('data-id'));
          const build = cachedBuilds.find(x => x.id === id);
          if (build) applyBuildTo3DAtelier(build);
        };
      });

      garageGrid.querySelectorAll('.fav-heart-btn').forEach(btn => {
        btn.onclick = async () => {
          const id = Number(btn.getAttribute('data-id'));
          const build = cachedBuilds.find(x => x.id === id);
          if (!build) return;
          try {
            if (build.is_favorite) {
              await ApexAPI.removeFavorite(id);
              build.is_favorite = false;
              window.showApexToast(`Removed '${build.name}' from favorites.`, 'info');
            } else {
              await ApexAPI.addFavorite(id);
              build.is_favorite = true;
              window.showApexToast(`Added '${build.name}' to favorites! ❤️`, 'success');
            }
            renderGarageCards();
          } catch (e) {
            window.showApexToast(e.message, 'error');
          }
        };
      });

      garageGrid.querySelectorAll('.duplicate').forEach(btn => {
        btn.onclick = async () => {
          const id = Number(btn.getAttribute('data-id'));
          try {
            btn.textContent = '...';
            const res = await ApexAPI.duplicateCustomization(id);
            window.showApexToast(res.message || 'Build duplicated successfully!', 'success');
            await loadGarageBuilds();
          } catch (e) {
            window.showApexToast(e.message, 'error');
            btn.textContent = '📑 Clone';
          }
        };
      });

      garageGrid.querySelectorAll('.delete').forEach(btn => {
        btn.onclick = async () => {
          const id = Number(btn.getAttribute('data-id'));
          const build = cachedBuilds.find(x => x.id === id);
          if (!confirm(`Are you sure you want to delete '${build ? build.name : 'this build'}' from your garage?`)) return;
          try {
            btn.textContent = '...';
            const res = await ApexAPI.deleteCustomization(id);
            window.showApexToast(res.message || 'Build deleted.', 'info');
            await loadGarageBuilds();
          } catch (e) {
            window.showApexToast(e.message, 'error');
            btn.textContent = '🗑️ Del';
          }
        };
      });
    }

    // Function to apply a saved build directly into Three.js 3D Viewport!
    function applyBuildTo3DAtelier(build) {
      if (!build) return;

      // 1. Set motorcycle model category
      if (build.model_slug && ['classic', 'racing', 'adventure', 'superbike'].includes(build.model_slug)) {
        state.currentModel = build.model_slug;
      }

      // 2. Set colors and finishes
      if (build.color) state.bodyColor = build.color;
      if (build.color) state.tankColor = build.color;
      if (build.finish) state.finishType = build.finish;

      // 3. Restore all 35 parts from saved parts JSON
      if (build.parts && typeof build.parts === 'object') {
        Object.keys(build.parts).forEach(partKey => {
          if (state.parts[partKey]) {
            state.parts[partKey] = { ...state.parts[partKey], ...build.parts[partKey] };
          } else {
            state.parts[partKey] = build.parts[partKey];
          }
        });
      }

      // 4. Trigger live 3D Rebuild and HUD Update
      rebuildMotorcycle();
      updateTelemetryHUD();

      // 5. Update UI Model Badges & Close Modal
      const badge = document.getElementById('current-model-badge');
      if (badge) badge.textContent = state.currentModel.toUpperCase();
      document.querySelectorAll('.model-cat-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-model') === state.currentModel);
      });

      garageModal.style.display = 'none';
      window.showApexToast(`Loaded '${build.name}' into 3D Atelier! 🏍️`, 'success');

      // Camera reset to three-quarter view
      setCameraView('threequarter');
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  }

  // --- INITIALIZATION ---
  window.addEventListener('DOMContentLoaded', () => {
    initThree();
    setupUI();
    setupBackendUI();
  });

})();
