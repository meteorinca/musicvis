/**
 * ParticleSystem.js
 * Cinematic, slow-motion physics simulation for the Event Horizon visualizer.
 * Particles float gracefully in a hypnotic accretion disk with line-of-sight Doppler color shifts.
 */

const TWO_PI = Math.PI * 2;

export class ParticleSystem {
  constructor(count = 3500) {
    this.count = count;

    this.px = new Float32Array(count);
    this.py = new Float32Array(count);
    this.pz = new Float32Array(count);
    this.vx = new Float32Array(count);
    this.vy = new Float32Array(count);
    this.vz = new Float32Array(count);
    this.life    = new Float32Array(count);
    this.maxLife = new Float32Array(count);
    this.size    = new Float32Array(count);
    this.hue     = new Float32Array(count);
    this.orbitR  = new Float32Array(count);
    this.layer   = new Uint8Array(count);
    this.doppler = new Float32Array(count);

    this._beatCooldown = 0;
    this._time = 0;

    this._attractorX = new Float32Array(8);
    this._attractorY = new Float32Array(8);
    this._attractorStr = new Float32Array(8);

    this._init();
  }

  _init() {
    for (let i = 0; i < this.count; i++) {
      this._spawn(i, true);
    }
  }

  _spawn(i, randomiseAge = false) {
    const layer = i < this.count * 0.25 ? 0 : i < this.count * 0.80 ? 1 : 2;
    this.layer[i] = layer;

    const baseR = layer === 0 ? rng(0.5, 1.2)
                : layer === 1 ? rng(1.2, 3.0)
                :               rng(3.0, 4.5);

    this.orbitR[i] = baseR;
    const theta = rng(0, TWO_PI);

    // Compressed Y dispersion for thin, elegant accretion plane
    const yDisp = layer === 0 ? rng(-0.04, 0.04)
                : layer === 1 ? rng(-0.10, 0.10)
                :               rng(-0.35, 0.35);

    this.px[i] = baseR * Math.cos(theta);
    this.py[i] = yDisp;
    this.pz[i] = baseR * Math.sin(theta);

    // Slow, majestic Keplerian velocity
    const keplerSpeed = 0.015 / Math.sqrt(Math.max(0.3, baseR));
    const tx = -Math.sin(theta);
    const tz =  Math.cos(theta);

    this.vx[i] = tx * keplerSpeed;
    this.vy[i] = rng(-0.0005, 0.0005);
    this.vz[i] = tz * keplerSpeed;

    this.maxLife[i] = rng(6.0, 16.0);
    this.life[i]    = randomiseAge ? Math.random() : 0;
    this.size[i]    = layer === 0 ? rng(1.8, 3.8)
                    : layer === 1 ? rng(1.0, 2.4)
                    :               rng(0.5, 1.4);
    this.hue[i] = rng(0, 360);
    this.doppler[i] = 0;
  }

  update(dt, moodState, bands, spectrum) {
    if (!moodState) return;

    this._time += dt;
    this._updateAttractors(bands, moodState);

    const beatScale = moodState.beatPulse > 0 && this._beatCooldown <= 0 ? 1 : 0;
    if (beatScale > 0) this._beatCooldown = 0.2;
    if (this._beatCooldown > 0) this._beatCooldown -= dt;

    // High viscous drag for fluid, non-chaotic movement
    const speedMod = 0.25 + moodState.speed * 0.45;
    const drag     = 0.992;

    for (let i = 0; i < this.count; i++) {
      this.life[i] += dt / this.maxLife[i];
      if (this.life[i] > 1) {
        this._spawn(i);
        continue;
      }

      const x = this.px[i];
      const y = this.py[i];
      const z = this.pz[i];

      const r2 = x * x + y * y + z * z;
      const dist = Math.sqrt(r2) || 1e-5;

      if (dist < 0.35) {
        this._spawn(i);
        continue;
      }

      const nx = x / dist, ny = y / dist, nz = z / dist;

      // 1. Gravitational pull to center
      const gravStr = 0.0015 / (dist + 0.2);
      let ax = -nx * gravStr * speedMod;
      let ay = -ny * gravStr * speedMod;
      let az = -nz * gravStr * speedMod;

      // 2. Accretion Plane Restoring Spring
      const targetR = this.orbitR[i] * (1 + moodState.energy * 0.15);
      const radialSpring = (targetR - dist) * 0.0015 * speedMod;
      ax += nx * radialSpring;
      az += nz * radialSpring;
      ay += -y * 0.01 * speedMod;

      // 3. Orbital Torque
      const tx = -nz;
      const tz =  nx;
      const keplerTorque = (0.003 / Math.sqrt(dist)) * speedMod;
      ax += tx * keplerTorque;
      az += tz * keplerTorque;

      // 4. Subtle Audio Beat Impulse
      if (beatScale > 0) {
        ax += nx * moodState.energy * 0.02;
        az += nz * moodState.energy * 0.02;
      }

      // Physics Integration
      this.vx[i] = (this.vx[i] + ax * dt * 60) * drag;
      this.vy[i] = (this.vy[i] + ay * dt * 60) * drag;
      this.vz[i] = (this.vz[i] + az * dt * 60) * drag;

      // Velocity Cap for complete smoothness
      const maxSpeed = 0.025 * (1 + moodState.energy * 0.5);
      const spd = Math.sqrt(this.vx[i]**2 + this.vy[i]**2 + this.vz[i]**2);
      if (spd > maxSpeed) {
        const s = maxSpeed / spd;
        this.vx[i] *= s; this.vy[i] *= s; this.vz[i] *= s;
      }

      this.px[i] += this.vx[i];
      this.py[i] += this.vy[i];
      this.pz[i] += this.vz[i];

      this.doppler[i] = clamp(this.vz[i] * 35.0, -1.0, 1.0);
      const targetHue = moodState._targetHue ?? 200;
      this.hue[i] = lerp(this.hue[i], targetHue + this.doppler[i] * 25.0, 0.02);
    }
  }

  _updateAttractors(bands, moodState) {
    for (let a = 0; a < 8; a++) {
      const angle = (a / 8) * TWO_PI + this._time * 0.05;
      const r = 1.4 + (bands[a] || 0) * 1.0;
      this._attractorX[a] = Math.cos(angle) * r;
      this._attractorY[a] = Math.sin(angle) * r;
      this._attractorStr[a] = (bands[a] || 0) * moodState.energy * 0.5;
    }
  }
}

function rng(lo, hi) { return lo + Math.random() * (hi - lo); }
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
